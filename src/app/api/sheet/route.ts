import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getScopedGpWhere, handleRouteError, requireRole, requireSession } from "@/lib/rbac";
import { buildTemplateWorkbook, parseUploadedSheet } from "@/lib/sheet-parser";
import { recordAuditLog } from "@/lib/audit";

const MAX_SHEET_BYTES = 5 * 1024 * 1024;

export async function GET() {
  try {
    const user = await requireSession();
    const gps = await prisma.gramPanchayat.findMany({
      where: getScopedGpWhere(user),
      orderBy: { name: "asc" },
      select: { code: true, name: true },
      take: 25,
    });

    const buf = buildTemplateWorkbook(gps);
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="village-report-template.xlsx"',
      },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireSession();
    requireRole(user, ["ADMIN", "BLOCK_HEAD"]);

    const formData = await req.formData();
    const file = formData.get("file");
    const action = String(formData.get("action") || "preview");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Please select an Excel (.xlsx) or CSV file." }, { status: 400 });
    }
    if (file.size === 0 || file.size > MAX_SHEET_BYTES) {
      return NextResponse.json({ error: "File must be under 5 MB." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const parsed = parseUploadedSheet(buffer);

    if (parsed.rows.length === 0) {
      return NextResponse.json(
        { error: "Could not find any village rows. Make sure there is a 'Village' or 'GP' column." },
        { status: 400 },
      );
    }

    // Load only GPs this user is AUTHORIZED to modify (strict scope guard!)
    const authorizedGps = await prisma.gramPanchayat.findMany({
      where: getScopedGpWhere(user),
      select: { id: true, code: true, name: true },
    });

    const byKey = new Map<string, { id: string; code: string; name: string }>();
    for (const gp of authorizedGps) {
      byKey.set(gp.code.toLowerCase(), gp);
      byKey.set(gp.name.toLowerCase(), gp);
    }

    const matched: { row: (typeof parsed.rows)[number]; gp: { id: string; code: string; name: string } }[] = [];
    const skipped: string[] = [];

    for (const row of parsed.rows) {
      const gp = byKey.get(row.gpIdentifier.toLowerCase());
      if (!gp) {
        skipped.push(`Row ${row.rowNum}: "${row.gpIdentifier}" is not in your assigned villages`);
        continue;
      }
      matched.push({ row, gp });
    }

    if (action === "preview") {
      return NextResponse.json({
        mode: "preview",
        fileName: file.name,
        sheetName: parsed.sheetName,
        matchedColumns: parsed.matchedColumns,
        totalRows: parsed.rows.length,
        matchedCount: matched.length,
        skipped,
        previewRows: matched.slice(0, 12).map(({ row, gp }) => ({
          rowNum: row.rowNum,
          gpName: gp.name,
          mood: row.sentiment ?? null,
          relation: row.rapportScore ?? null,
          community: row.communityName ? `${row.communityName}${row.communitySharePct !== undefined ? ` (${row.communitySharePct}%)` : ""}` : null,
          problem: row.issueTitle ?? null,
          booth: row.boothNumber ? `#${row.boothNumber}${row.boothHeadName ? ` — ${row.boothHeadName}` : ""}` : null,
        })),
      });
    }

    // Commit changes cleanly inside Prisma
    let gpsUpdated = 0;
    let issuesAdded = 0;
    let castesUpdated = 0;
    let boothsUpdated = 0;
    const touchedGpIds = new Set<string>();

    for (const { row, gp } of matched) {
      const hasGpUpdate =
        row.sentiment !== undefined ||
        row.sentimentScore !== undefined ||
        row.rapportScore !== undefined ||
        row.rapportNotes !== undefined ||
        row.candidateProblems !== undefined ||
        row.publicOpinions !== undefined;

      if (hasGpUpdate) {
        const updatedGp = await prisma.gramPanchayat.update({
          where: { id: gp.id },
          data: {
            ...(row.sentiment !== undefined ? { sentiment: row.sentiment } : {}),
            ...(row.sentimentScore !== undefined ? { sentimentScore: row.sentimentScore } : {}),
            ...(row.rapportScore !== undefined ? { rapportScore: row.rapportScore } : {}),
            ...(row.rapportNotes !== undefined ? { rapportNotes: row.rapportNotes } : {}),
            ...(row.candidateProblems !== undefined ? { candidateProblems: row.candidateProblems } : {}),
            ...(row.publicOpinions !== undefined ? { publicOpinions: row.publicOpinions } : {}),
            lastUpdatedById: user.id,
          },
          select: { sentiment: true, sentimentScore: true, rapportScore: true },
        });
        await prisma.gpSentimentSnapshot.create({
          data: {
            gramPanchayatId: gp.id,
            sentiment: updatedGp.sentiment,
            sentimentScore: updatedGp.sentimentScore,
            rapportScore: updatedGp.rapportScore,
            summaryNote: `Uploaded via ${file.name}`,
            recordedById: user.id,
          },
        });
        touchedGpIds.add(gp.id);
      }

      if (row.communityName) {
        const existingCaste = await prisma.casteEntry.findFirst({
          where: { gramPanchayatId: gp.id, communityName: row.communityName },
        });
        if (existingCaste) {
          await prisma.casteEntry.update({
            where: { id: existingCaste.id },
            data: {
              ...(row.communitySharePct !== undefined ? { estimatedSharePct: row.communitySharePct } : {}),
              ...(row.communityLeaning !== undefined ? { leaning: row.communityLeaning } : {}),
            },
          });
        } else {
          await prisma.casteEntry.create({
            data: {
              gramPanchayatId: gp.id,
              communityName: row.communityName,
              estimatedSharePct: row.communitySharePct ?? 0,
              leaning: row.communityLeaning ?? "NEUTRAL",
            },
          });
        }
        castesUpdated++;
      }

      if (row.issueTitle) {
        const dup = await prisma.groundIssue.findFirst({
          where: { gramPanchayatId: gp.id, title: row.issueTitle },
        });
        if (!dup) {
          await prisma.groundIssue.create({
            data: {
              gramPanchayatId: gp.id,
              title: row.issueTitle,
              category: row.issueCategory ?? "Other",
              severity: row.issueSeverity ?? "MEDIUM",
              status: row.issueStatus ?? "OPEN",
              reportedById: user.id,
            },
          });
          issuesAdded++;
        }
      }

      if (row.boothNumber) {
        const existingBooth = await prisma.booth.findUnique({
          where: { gramPanchayatId_boothNumber: { gramPanchayatId: gp.id, boothNumber: row.boothNumber } },
        });
        const headStatus = row.boothHeadName ? "ASSIGNED" : existingBooth?.headStatus ?? "VACANT";
        await prisma.booth.upsert({
          where: { gramPanchayatId_boothNumber: { gramPanchayatId: gp.id, boothNumber: row.boothNumber } },
          update: {
            ...(row.boothName ? { boothName: row.boothName } : {}),
            ...(row.boothVoters !== undefined ? { totalVoters: row.boothVoters } : {}),
            ...(row.boothHeadName ? { headFullName: row.boothHeadName, headStatus: "ASSIGNED", headAssignedAt: new Date() } : {}),
            ...(row.boothHeadPhone ? { headPhone: row.boothHeadPhone } : {}),
          },
          create: {
            gramPanchayatId: gp.id,
            boothNumber: row.boothNumber,
            boothName: row.boothName ?? `Booth #${row.boothNumber}`,
            totalVoters: row.boothVoters ?? 0,
            headFullName: row.boothHeadName ?? null,
            headPhone: row.boothHeadPhone ?? null,
            headStatus,
            headAssignedAt: row.boothHeadName ? new Date() : null,
          },
        });
        boothsUpdated++;
      }
    }

    gpsUpdated = touchedGpIds.size;
    const summary = `Saved ${gpsUpdated} village(s), ${issuesAdded} problem(s), ${castesUpdated} community note(s), ${boothsUpdated} booth(s) from ${file.name}`;

    await prisma.sheetImport.create({
      data: {
        uploadedById: user.id,
        fileName: file.name,
        rowsParsed: matched.length,
        gpsUpdated,
        issuesAdded,
        castesUpdated,
        boothsUpdated,
        summary,
      },
    });

    await recordAuditLog({
      actor: user,
      action: "SHEET_UPLOAD",
      entityType: "SheetImport",
      entityId: file.name,
      summary,
    });

    return NextResponse.json({
      mode: "saved",
      gpsUpdated,
      issuesAdded,
      castesUpdated,
      boothsUpdated,
      skipped,
      summary,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
