import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser, getScopedGpWhere } from "@/lib/rbac";
import { ReportClient } from "@/components/ReportClient";
import type { GapInsight, OtherLeaderInsight } from "@/lib/ai-analyzer";

function safeParseArray<T>(raw: string | null | undefined): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export default async function ReportPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const gps = await prisma.gramPanchayat.findMany({
    where: getScopedGpWhere(user),
    orderBy: [{ block: { vidhanSabha: { code: "asc" } } }, { block: { name: "asc" } }, { name: "asc" }],
    select: {
      id: true,
      code: true,
      name: true,
      estimatedVoters: true,
      rapportScore: true,
      rapportNotes: true,
      candidateProblems: true,
      publicOpinions: true,
      aiSummary: true,
      otherLeadersJson: true,
      aiGapsJson: true,
      sentiment: true,
      sentimentScore: true,
      lastUpdatedAt: true,
      block: {
        select: {
          id: true,
          name: true,
          vidhanSabha: {
            select: {
              id: true,
              code: true,
              name: true,
              districtRef: {
                select: {
                  id: true,
                  name: true,
                  party: { select: { id: true, name: true, shortName: true } },
                },
              },
            },
          },
        },
      },
      casteEntries: {
        orderBy: { estimatedSharePct: "desc" },
        select: { id: true, communityName: true, estimatedSharePct: true, leaning: true, notes: true },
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
        },
      },
      // Strict privacy wall: ZERO Booth Head PII queried for /report
      booths: {
        orderBy: { boothNumber: "asc" },
        select: {
          id: true,
          boothNumber: true,
          boothName: true,
          totalVoters: true,
          sensitivity: true,
          headStatus: true,
        },
      },
    },
  });

  return (
    <ReportClient
      role={user.role}
      gps={gps.map((g) => ({
        id: g.id,
        code: g.code,
        name: g.name,
        estimatedVoters: g.estimatedVoters,
        rapportScore: g.rapportScore,
        rapportNotes: g.rapportNotes,
        candidateProblems: g.candidateProblems,
        publicOpinions: g.publicOpinions,
        aiSummary: g.aiSummary,
        otherLeaders: safeParseArray<OtherLeaderInsight>(g.otherLeadersJson),
        aiGaps: safeParseArray<GapInsight>(g.aiGapsJson),
        sentiment: g.sentiment,
        sentimentScore: g.sentimentScore,
        lastUpdatedAt: g.lastUpdatedAt.toISOString(),
        blockId: g.block.id,
        blockName: g.block.name,
        vidhanSabhaId: g.block.vidhanSabha.id,
        vidhanSabhaCode: g.block.vidhanSabha.code,
        vidhanSabhaName: g.block.vidhanSabha.name,
        districtId: g.block.vidhanSabha.districtRef.id,
        districtName: g.block.vidhanSabha.districtRef.name,
        partyId: g.block.vidhanSabha.districtRef.party.id,
        partyName: g.block.vidhanSabha.districtRef.party.name,
        casteEntries: g.casteEntries,
        issues: g.issues,
        booths: g.booths,
      }))}
    />
  );
}
