import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser, getScopedGpWhere } from "@/lib/rbac";
import { BlockHeadHomeClient } from "@/components/BlockHeadHomeClient";

export default async function UpdateHomePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role === "MINISTER") redirect("/report");

  const gps = await prisma.gramPanchayat.findMany({
    where: getScopedGpWhere(user),
    orderBy: [{ block: { name: "asc" } }, { name: "asc" }],
    select: {
      id: true,
      code: true,
      name: true,
      estimatedVoters: true,
      sentiment: true,
      rapportScore: true,
      lastUpdatedAt: true,
      block: { select: { name: true } },
      booths: { select: { id: true, headStatus: true } },
      issues: { select: { id: true, status: true } },
    },
  });

  return (
    <BlockHeadHomeClient
      userName={user.fullName}
      gps={gps.map((g) => ({
        id: g.id,
        name: g.name,
        blockName: g.block.name,
        estimatedVoters: g.estimatedVoters,
        sentiment: g.sentiment,
        rapportScore: g.rapportScore,
        totalBooths: g.booths.length,
        readyBooths: g.booths.filter((b) => b.headStatus === "ASSIGNED").length,
        openIssues: g.issues.filter((i) => i.status !== "RESOLVED").length,
        lastUpdatedAt: g.lastUpdatedAt.toISOString(),
      }))}
    />
  );
}
