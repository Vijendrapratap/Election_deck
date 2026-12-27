import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { handleRouteError, requireRole, requireSession } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";

const importSchema = z.object({
  mode: z.enum(["GRAM_PANCHAYATS", "BOOTHS"]),
  csv: z.string().min(5).max(500_000),
});

function parseCsvLine(line: string): string[] {
  const cols: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cols.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cols.push(current.trim());
  return cols;
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSession();
    requireRole(actor, ["ADMIN"]);
    const body = importSchema.parse(await req.json());

    const rawLines = body.csv
      .replace(/\r\n/g, "\n")
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    if (rawLines.length < 2) {
      return NextResponse.json({ error: "CSV must include a header row and at least one data row" }, { status: 400 });
    }

    const headers = parseCsvLine(rawLines[0]).map((h) => h.toLowerCase());
    const rows = rawLines.slice(1).map(parseCsvLine);

    let created = 0;
    let updated = 0;
    const errors: string[] = [];

    if (body.mode === "GRAM_PANCHAYATS") {
      // Expected: vidhan_sabha_code,block_code,gp_code,gp_name,population,estimated_voters
      for (let idx = 0; idx < rows.length; idx++) {
        const r = rows[idx];
        const get = (k: string) => r[headers.indexOf(k)] ?? "";
        const vsCode = get("vidhan_sabha_code");
        const blockCode = get("block_code");
        const gpCode = get("gp_code");
        const gpName = get("gp_name");
        const population = Number(get("population") || 0);
        const voters = Number(get("estimated_voters") || 0);

        if (!vsCode || !blockCode || !gpCode || !gpName) {
          errors.push(`Row ${idx + 2}: missing required column`);
          continue;
        }

        const block = await prisma.block.findFirst({
          where: { code: blockCode, vidhanSabha: { code: vsCode } },
        });
        if (!block) {
          errors.push(`Row ${idx + 2}: block ${blockCode} in ${vsCode} not found`);
          continue;
        }

        const existing = await prisma.gramPanchayat.findUnique({
          where: { blockId_code: { blockId: block.id, code: gpCode } },
        });

        await prisma.gramPanchayat.upsert({
          where: { blockId_code: { blockId: block.id, code: gpCode } },
          update: {
            name: gpName,
            ...(Number.isFinite(population) ? { population } : {}),
            ...(Number.isFinite(voters) ? { estimatedVoters: voters } : {}),
          },
          create: {
            blockId: block.id,
            code: gpCode,
            name: gpName,
            population: Number.isFinite(population) ? population : 0,
            estimatedVoters: Number.isFinite(voters) ? voters : 0,
          },
        });
        if (existing) updated++;
        else created++;
      }
    } else {
      // BOOTHS expected: gp_code,booth_number,booth_name,total_voters,sensitivity
      for (let idx = 0; idx < rows.length; idx++) {
        const r = rows[idx];
        const get = (k: string) => r[headers.indexOf(k)] ?? "";
        const gpCode = get("gp_code");
        const boothNumber = Number(get("booth_number"));
        const boothName = get("booth_name");
        const totalVoters = Number(get("total_voters") || 0);
        const sensRaw = (get("sensitivity") || "NORMAL").toUpperCase();
        const sensitivity = sensRaw === "SENSITIVE" || sensRaw === "KEY" ? sensRaw : "NORMAL";

        if (!gpCode || !Number.isInteger(boothNumber) || boothNumber < 1 || !boothName) {
          errors.push(`Row ${idx + 2}: invalid gp_code, booth_number, or booth_name`);
          continue;
        }

        const gp = await prisma.gramPanchayat.findFirst({ where: { code: gpCode } });
        if (!gp) {
          errors.push(`Row ${idx + 2}: GP ${gpCode} not found`);
          continue;
        }

        const existing = await prisma.booth.findUnique({
          where: { gramPanchayatId_boothNumber: { gramPanchayatId: gp.id, boothNumber } },
        });

        await prisma.booth.upsert({
          where: { gramPanchayatId_boothNumber: { gramPanchayatId: gp.id, boothNumber } },
          update: {
            boothName,
            totalVoters: Number.isFinite(totalVoters) ? totalVoters : 0,
            sensitivity,
          },
          create: {
            gramPanchayatId: gp.id,
            boothNumber,
            boothName,
            totalVoters: Number.isFinite(totalVoters) ? totalVoters : 0,
            sensitivity,
            headStatus: "VACANT",
          },
        });
        if (existing) updated++;
        else created++;
      }
    }

    await recordAuditLog({
      actor,
      action: "CSV_IMPORT",
      entityType: body.mode,
      entityId: body.mode,
      summary: `Imported ${body.mode}: ${created} created, ${updated} updated, ${errors.length} skipped`,
    });

    return NextResponse.json({ created, updated, errors });
  } catch (err) {
    return handleRouteError(err);
  }
}
