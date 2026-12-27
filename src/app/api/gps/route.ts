import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getScopedGpWhere, handleRouteError, requireSession } from "@/lib/rbac";

export async function GET(req: NextRequest) {
  try {
    const user = await requireSession();
    const { searchParams } = new URL(req.url);
    const sentiment = searchParams.get("sentiment") || undefined;
    const blockId = searchParams.get("blockId") || undefined;
    const q = searchParams.get("q")?.trim().toLowerCase() || undefined;

    const baseWhere = getScopedGpWhere(user);

    const gps = await prisma.gramPanchayat.findMany({
      where: {
        ...baseWhere,
        ...(blockId ? { blockId } : {}),
        ...(sentiment ? { sentiment: sentiment as never } : {}),
      },
      orderBy: [{ block: { name: "asc" } }, { name: "asc" }],
      select: {
        id: true,
        code: true,
        name: true,
        population: true,
        estimatedVoters: true,
        rapportScore: true,
        sentiment: true,
        sentimentScore: true,
        lastFieldVisitAt: true,
        lastUpdatedAt: true,
        block: {
          select: {
            id: true,
            name: true,
            vidhanSabha: { select: { id: true, code: true, name: true } },
          },
        },
        // Never query Booth Head PII in list view
        booths: {
          select: { id: true, headStatus: true },
        },
        issues: {
          select: { id: true, status: true, severity: true },
        },
        casteEntries: {
          select: { id: true },
        },
      },
    });

    const filtered = q
      ? gps.filter(
          (g) =>
            g.name.toLowerCase().includes(q) ||
            g.code.toLowerCase().includes(q) ||
            g.block.name.toLowerCase().includes(q),
        )
      : gps;

    return NextResponse.json({
      gps: filtered.map((g) => ({
        id: g.id,
        code: g.code,
        name: g.name,
        population: g.population,
        estimatedVoters: g.estimatedVoters,
        blockId: g.block.id,
        blockName: g.block.name,
        vidhanSabhaId: g.block.vidhanSabha.id,
        vidhanSabhaCode: g.block.vidhanSabha.code,
        vidhanSabhaName: g.block.vidhanSabha.name,
        rapportScore: g.rapportScore,
        sentiment: g.sentiment,
        sentimentScore: g.sentimentScore,
        totalBooths: g.booths.length,
        assignedBooths: g.booths.filter((b) => b.headStatus === "ASSIGNED").length,
        openIssuesCount: g.issues.filter((i) => i.status !== "RESOLVED").length,
        criticalIssuesCount: g.issues.filter((i) => i.status !== "RESOLVED" && i.severity === "CRITICAL").length,
        casteEntriesCount: g.casteEntries.length,
        lastFieldVisitAt: g.lastFieldVisitAt,
        lastUpdatedAt: g.lastUpdatedAt,
      })),
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
