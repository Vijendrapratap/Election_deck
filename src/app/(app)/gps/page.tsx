import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser, getScopedGpWhere } from "@/lib/rbac";
import { GpsListClient } from "@/components/GpsListClient";

export default async function GpsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const gps = await prisma.gramPanchayat.findMany({
    where: getScopedGpWhere(user),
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
      lastUpdatedAt: true,
      block: {
        select: {
          id: true,
          name: true,
          vidhanSabha: { select: { code: true, name: true } },
        },
      },
      booths: { select: { id: true, headStatus: true } },
      issues: { select: { id: true, status: true, severity: true } },
      casteEntries: { select: { id: true } },
    },
  });

  const blocks = Array.from(new Map(gps.map((g) => [g.block.id, g.block.name])).entries()).map(
    ([id, name]) => ({ id, name }),
  );

  return (
    <GpsListClient
      role={user.role}
      blocks={blocks}
      gps={gps.map((g) => ({
        id: g.id,
        code: g.code,
        name: g.name,
        blockId: g.block.id,
        blockName: g.block.name,
        vidhanSabhaCode: g.block.vidhanSabha.code,
        vidhanSabhaName: g.block.vidhanSabha.name,
        estimatedVoters: g.estimatedVoters,
        rapportScore: g.rapportScore,
        sentiment: g.sentiment,
        sentimentScore: g.sentimentScore,
        totalBooths: g.booths.length,
        assignedBooths: g.booths.filter((b) => b.headStatus === "ASSIGNED").length,
        openIssuesCount: g.issues.filter((i) => i.status !== "RESOLVED").length,
        criticalIssuesCount: g.issues.filter((i) => i.status !== "RESOLVED" && i.severity === "CRITICAL").length,
        casteEntriesCount: g.casteEntries.length,
        lastUpdatedAt: g.lastUpdatedAt.toISOString(),
      }))}
    />
  );
}
