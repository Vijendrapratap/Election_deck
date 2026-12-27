import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getScopedGpWhere, handleRouteError, requireSession } from "@/lib/rbac";

export async function GET() {
  try {
    const user = await requireSession();
    const gpWhere = getScopedGpWhere(user);

    const gps = await prisma.gramPanchayat.findMany({
      where: gpWhere,
      orderBy: [{ block: { name: "asc" } }, { name: "asc" }],
      select: {
        id: true,
        code: true,
        name: true,
        estimatedVoters: true,
        rapportScore: true,
        sentiment: true,
        sentimentScore: true,
        lastUpdatedAt: true,
        block: {
          select: {
            id: true,
            name: true,
            vidhanSabha: { select: { id: true, code: true, name: true } },
          },
        },
        casteEntries: {
          select: { communityName: true, estimatedSharePct: true, leaning: true },
        },
        issues: {
          select: { id: true, category: true, severity: true, status: true, title: true, updatedAt: true },
        },
        // Explicit aggregate-only booth selection: zero PII fetched!
        booths: {
          select: { id: true, totalVoters: true, headStatus: true, sensitivity: true },
        },
      },
    });

    const totalBooths = gps.reduce((s, g) => s + g.booths.length, 0);
    const assignedBooths = gps.reduce((s, g) => s + g.booths.filter((b) => b.headStatus === "ASSIGNED").length, 0);
    const vacantBooths = totalBooths - assignedBooths;
    const totalVoters = gps.reduce((s, g) => s + g.estimatedVoters, 0);
    const avgSentiment = gps.length ? Math.round(gps.reduce((s, g) => s + g.sentimentScore, 0) / gps.length) : 0;
    const avgRapport = gps.length ? Number((gps.reduce((s, g) => s + g.rapportScore, 0) / gps.length).toFixed(1)) : 0;

    const allIssues = gps.flatMap((g) => g.issues.map((i) => ({ ...i, gpId: g.id, gpName: g.name })));
    const openIssues = allIssues.filter((i) => i.status !== "RESOLVED");
    const criticalIssues = openIssues.filter((i) => i.severity === "CRITICAL" || i.severity === "HIGH");

    const sentimentDist = [
      { key: "POSITIVE", label: "Positive", count: gps.filter((g) => g.sentiment === "POSITIVE").length },
      { key: "LEANING_POSITIVE", label: "Leaning +", count: gps.filter((g) => g.sentiment === "LEANING_POSITIVE").length },
      { key: "NEUTRAL", label: "Neutral", count: gps.filter((g) => g.sentiment === "NEUTRAL").length },
      { key: "MIXED", label: "Mixed", count: gps.filter((g) => g.sentiment === "MIXED").length },
      { key: "NEGATIVE", label: "Negative", count: gps.filter((g) => g.sentiment === "NEGATIVE").length },
    ];

    const issueByCategoryMap = new Map<string, number>();
    for (const issue of openIssues) {
      issueByCategoryMap.set(issue.category, (issueByCategoryMap.get(issue.category) ?? 0) + 1);
    }
    const issuesByCategory = Array.from(issueByCategoryMap.entries())
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    const gpSummaries = gps.map((g) => ({
      id: g.id,
      code: g.code,
      name: g.name,
      blockName: g.block.name,
      vidhanSabhaCode: g.block.vidhanSabha.code,
      vidhanSabhaName: g.block.vidhanSabha.name,
      estimatedVoters: g.estimatedVoters,
      sentiment: g.sentiment,
      sentimentScore: g.sentimentScore,
      rapportScore: g.rapportScore,
      totalBooths: g.booths.length,
      assignedBooths: g.booths.filter((b) => b.headStatus === "ASSIGNED").length,
      openIssuesCount: g.issues.filter((i) => i.status !== "RESOLVED").length,
      criticalIssuesCount: g.issues.filter((i) => i.status !== "RESOLVED" && (i.severity === "CRITICAL" || i.severity === "HIGH")).length,
      lastUpdatedAt: g.lastUpdatedAt,
    }));

    return NextResponse.json({
      role: user.role,
      canSeeBoothHeadPii: user.canSeeBoothHeadPii,
      kpis: {
        gramPanchayatCount: gps.length,
        totalVoters,
        totalBooths,
        assignedBooths,
        vacantBooths,
        boothCoveragePct: totalBooths ? Math.round((assignedBooths / totalBooths) * 100) : 0,
        avgSentiment,
        avgRapport,
        openIssuesCount: openIssues.length,
        criticalIssuesCount: criticalIssues.length,
      },
      sentimentDist,
      issuesByCategory,
      urgentIssues: criticalIssues.slice(0, 6),
      gps: gpSummaries,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
