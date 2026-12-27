import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  assertGpReadAccess,
  assertGpWriteAccess,
  handleRouteError,
  requireSession,
} from "@/lib/rbac";
import { getBoothSelectForRole, serializeBooth } from "@/lib/projections";
import { updateGpIntelligenceSchema } from "@/lib/validation";
import { recordAuditLog } from "@/lib/audit";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession();
    const { id } = await params;
    await assertGpReadAccess(user, id);

    const boothSelect = getBoothSelectForRole(user);

    const gp = await prisma.gramPanchayat.findUnique({
      where: { id },
      select: {
        id: true,
        code: true,
        name: true,
        population: true,
        estimatedVoters: true,
        rapportScore: true,
        rapportNotes: true,
        candidateProblems: true,
        publicOpinions: true,
        sentiment: true,
        sentimentScore: true,
        lastFieldVisitAt: true,
        lastUpdatedAt: true,
        block: {
          select: {
            id: true,
            name: true,
            vidhanSabha: { select: { id: true, code: true, name: true, district: true, state: true } },
          },
        },
        casteEntries: {
          orderBy: { estimatedSharePct: "desc" },
          select: {
            id: true,
            communityName: true,
            estimatedSharePct: true,
            leaning: true,
            notes: true,
            updatedAt: true,
          },
        },
        issues: {
          orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
          select: {
            id: true,
            category: true,
            title: true,
            description: true,
            photoUrl: true,
            severity: true,
            status: true,
            createdAt: true,
            updatedAt: true,
          },
        },
        booths: {
          orderBy: { boothNumber: "asc" },
          select: boothSelect,
        },
        sentimentSnapshots: {
          orderBy: { recordedAt: "asc" },
          take: 12,
          select: {
            id: true,
            sentiment: true,
            sentimentScore: true,
            rapportScore: true,
            summaryNote: true,
            recordedAt: true,
          },
        },
      },
    });

    if (!gp) {
      return NextResponse.json({ error: "Gram Panchayat not found" }, { status: 404 });
    }

    const totalBooths = gp.booths.length;
    const assignedBooths = gp.booths.filter((b) => b.headStatus === "ASSIGNED").length;

    return NextResponse.json({
      canEdit: user.role === "ADMIN" || user.role === "BLOCK_HEAD",
      canSeeBoothHeadPii: user.canSeeBoothHeadPii,
      gp: {
        ...gp,
        booths: gp.booths.map((b) => serializeBooth(b, user.canSeeBoothHeadPii)),
        boothSummary: {
          totalBooths,
          assignedBooths,
          vacantBooths: totalBooths - assignedBooths,
          coveragePct: totalBooths ? Math.round((assignedBooths / totalBooths) * 100) : 0,
          totalBoothVoters: gp.booths.reduce((sum, b) => sum + b.totalVoters, 0),
        },
      },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession();
    const { id } = await params;
    await assertGpWriteAccess(user, id);

    const body = updateGpIntelligenceSchema.parse(await req.json());
    const { summaryNote, lastFieldVisitAt, ...fields } = body;

    const updated = await prisma.gramPanchayat.update({
      where: { id },
      data: {
        ...fields,
        ...(lastFieldVisitAt !== undefined
          ? { lastFieldVisitAt: lastFieldVisitAt ? new Date(lastFieldVisitAt) : null }
          : {}),
        lastUpdatedById: user.id,
      },
      select: {
        id: true,
        name: true,
        rapportScore: true,
        rapportNotes: true,
        candidateProblems: true,
        publicOpinions: true,
        sentiment: true,
        sentimentScore: true,
        lastFieldVisitAt: true,
        lastUpdatedAt: true,
      },
    });

    if (
      body.sentiment !== undefined ||
      body.sentimentScore !== undefined ||
      body.rapportScore !== undefined
    ) {
      await prisma.gpSentimentSnapshot.create({
        data: {
          gramPanchayatId: id,
          sentiment: updated.sentiment,
          sentimentScore: updated.sentimentScore,
          rapportScore: updated.rapportScore,
          summaryNote: summaryNote?.trim() || "Field update recorded",
          recordedById: user.id,
        },
      });
    }

    await recordAuditLog({
      actor: user,
      action: "GP_UPDATE",
      entityType: "GramPanchayat",
      entityId: id,
      gramPanchayatId: id,
      summary: `Updated intelligence for ${updated.name} (sentiment ${updated.sentimentScore}, rapport ${updated.rapportScore}/5)`,
    });

    return NextResponse.json({ gp: updated });
  } catch (err) {
    return handleRouteError(err);
  }
}
