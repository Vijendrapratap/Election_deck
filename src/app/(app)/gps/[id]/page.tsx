import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { assertGpReadAccess, getCurrentUser, HttpAuthError } from "@/lib/rbac";
import { getBoothSelectForRole, serializeBooth } from "@/lib/projections";
import { GpDetailClient } from "@/components/GpDetailClient";

export default async function GpDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { id } = await params;
  const { tab } = await searchParams;

  try {
    await assertGpReadAccess(user, id);
  } catch (err) {
    if (err instanceof HttpAuthError && err.status === 404) notFound();
    return (
      <div className="card p-10 text-center">
        <h1 className="text-lg font-semibold text-ink">Access Restricted</h1>
        <p className="mt-1 text-sm text-ink-muted">
          This Gram Panchayat is outside your assigned Vidhan Sabha / Block scope.
        </p>
      </div>
    );
  }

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
          vidhanSabha: { select: { id: true, code: true, name: true, district: true } },
        },
      },
      casteEntries: {
        orderBy: { estimatedSharePct: "desc" },
        select: { id: true, communityName: true, estimatedSharePct: true, leaning: true, notes: true },
      },
      issues: {
        orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
        select: { id: true, category: true, title: true, description: true, photoUrl: true, severity: true, status: true, updatedAt: true },
      },
      booths: {
        orderBy: { boothNumber: "asc" },
        select: boothSelect,
      },
      sentimentSnapshots: {
        orderBy: { recordedAt: "asc" },
        take: 12,
        select: { id: true, sentimentScore: true, rapportScore: true, summaryNote: true, recordedAt: true },
      },
    },
  });

  if (!gp) notFound();

  const totalBooths = gp.booths.length;
  const assignedBooths = gp.booths.filter((b) => b.headStatus === "ASSIGNED").length;

  return (
    <GpDetailClient
      initialTab={tab}
      canEdit={user.role === "ADMIN" || user.role === "BLOCK_HEAD"}
      canSeeBoothHeadPii={user.canSeeBoothHeadPii}
      isAdmin={user.role === "ADMIN"}
      initialGp={{
        id: gp.id,
        code: gp.code,
        name: gp.name,
        population: gp.population,
        estimatedVoters: gp.estimatedVoters,
        rapportScore: gp.rapportScore,
        rapportNotes: gp.rapportNotes,
        candidateProblems: gp.candidateProblems,
        publicOpinions: gp.publicOpinions,
        sentiment: gp.sentiment,
        sentimentScore: gp.sentimentScore,
        lastUpdatedAt: gp.lastUpdatedAt.toISOString(),
        blockName: gp.block.name,
        vidhanSabhaCode: gp.block.vidhanSabha.code,
        vidhanSabhaName: gp.block.vidhanSabha.name,
        casteEntries: gp.casteEntries,
        issues: gp.issues.map((i) => ({ ...i, updatedAt: i.updatedAt.toISOString() })),
        // Serialized with strict role projection — Minister NEVER receives headFullName/headPhone/headEmail/headNotes
        booths: gp.booths.map((b) => serializeBooth(b, user.canSeeBoothHeadPii)),
        snapshots: gp.sentimentSnapshots.map((s) => ({
          id: s.id,
          sentimentScore: s.sentimentScore,
          rapportScore: s.rapportScore,
          summaryNote: s.summaryNote,
          dateLabel: s.recordedAt.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
        })),
        boothSummary: {
          totalBooths,
          assignedBooths,
          vacantBooths: totalBooths - assignedBooths,
          coveragePct: totalBooths ? Math.round((assignedBooths / totalBooths) * 100) : 0,
        },
      }}
    />
  );
}
