import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser, getScopedGpWhere } from "@/lib/rbac";
import { DashboardClient } from "@/components/DashboardClient";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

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
          name: true,
          vidhanSabha: { select: { code: true, name: true } },
        },
      },
      issues: {
        select: { id: true, category: true, severity: true, status: true, title: true, updatedAt: true },
      },
      // Strict aggregate-only selection: ZERO Booth Head PII ever queried for dashboard
      booths: {
        select: { id: true, headStatus: true },
      },
    },
  });

  const totalBooths = gps.reduce((s, g) => s + g.booths.length, 0);
  const assignedBooths = gps.reduce((s, g) => s + g.booths.filter((b) => b.headStatus === "ASSIGNED").length, 0);
  const totalVoters = gps.reduce((s, g) => s + g.estimatedVoters, 0);
  const avgSentiment = gps.length ? Math.round(gps.reduce((s, g) => s + g.sentimentScore, 0) / gps.length) : 0;
  const avgRapport = gps.length ? Number((gps.reduce((s, g) => s + g.rapportScore, 0) / gps.length).toFixed(1)) : 0;

  const openIssues = gps.flatMap((g) =>
    g.issues
      .filter((i) => i.status !== "RESOLVED")
      .map((i) => ({ ...i, gpId: g.id, gpName: g.name, updatedAt: i.updatedAt.toISOString() })),
  );
  const urgentIssues = openIssues
    .filter((i) => i.severity === "CRITICAL" || i.severity === "HIGH")
    .sort((a, b) => (a.severity === "CRITICAL" ? -1 : b.severity === "CRITICAL" ? 1 : 0))
    .slice(0, 6);

  const sentimentDist = [
    { key: "POSITIVE", label: "Positive", count: gps.filter((g) => g.sentiment === "POSITIVE").length, color: "#15803D" },
    { key: "LEANING_POSITIVE", label: "Leaning +", count: gps.filter((g) => g.sentiment === "LEANING_POSITIVE").length, color: "#2F855A" },
    { key: "NEUTRAL", label: "Neutral", count: gps.filter((g) => g.sentiment === "NEUTRAL").length, color: "#64748B" },
    { key: "MIXED", label: "Mixed", count: gps.filter((g) => g.sentiment === "MIXED").length, color: "#B45309" },
    { key: "NEGATIVE", label: "Negative", count: gps.filter((g) => g.sentiment === "NEGATIVE").length, color: "#B91C1C" },
  ];

  const catMap = new Map<string, number>();
  for (const issue of openIssues) {
    catMap.set(issue.category, (catMap.get(issue.category) ?? 0) + 1);
  }
  const issuesByCategory = Array.from(catMap.entries())
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return (
    <DashboardClient
      role={user.role}
      userName={user.fullName}
      kpis={{
        gramPanchayatCount: gps.length,
        totalVoters,
        totalBooths,
        assignedBooths,
        vacantBooths: totalBooths - assignedBooths,
        boothCoveragePct: totalBooths ? Math.round((assignedBooths / totalBooths) * 100) : 0,
        avgSentiment,
        avgRapport,
        openIssuesCount: openIssues.length,
        criticalIssuesCount: openIssues.filter((i) => i.severity === "CRITICAL").length,
      }}
      sentimentDist={sentimentDist}
      issuesByCategory={issuesByCategory}
      urgentIssues={urgentIssues}
      gps={gps.map((g) => ({
        id: g.id,
        code: g.code,
        name: g.name,
        blockName: g.block.name,
        vidhanSabhaCode: g.block.vidhanSabha.code,
        estimatedVoters: g.estimatedVoters,
        sentiment: g.sentiment,
        sentimentScore: g.sentimentScore,
        rapportScore: g.rapportScore,
        totalBooths: g.booths.length,
        assignedBooths: g.booths.filter((b) => b.headStatus === "ASSIGNED").length,
        openIssuesCount: g.issues.filter((i) => i.status !== "RESOLVED").length,
        lastUpdatedAt: g.lastUpdatedAt.toISOString(),
      }))}
    />
  );
}
