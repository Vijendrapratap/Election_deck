import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { assertGpWriteAccess, handleRouteError, requireRole, requireSession } from "@/lib/rbac";
import { analyzeFieldDoc } from "@/lib/ai-analyzer";
import { recordAuditLog } from "@/lib/audit";

const analyzeSchema = z.object({
  gramPanchayatId: z.string().min(1),
  text: z.string().trim().min(10, "Please write at least a short sentence about what people said").max(15000),
  save: z.boolean().optional().default(false),
});

export async function POST(req: NextRequest) {
  try {
    const user = await requireSession();
    requireRole(user, ["ADMIN", "BLOCK_HEAD"]);
    const body = analyzeSchema.parse(await req.json());
    await assertGpWriteAccess(user, body.gramPanchayatId);

    const gp = await prisma.gramPanchayat.findUniqueOrThrow({
      where: { id: body.gramPanchayatId },
      select: {
        id: true,
        name: true,
        booths: { select: { headStatus: true } },
      },
    });
    const vacantBooths = gp.booths.filter((b) => b.headStatus !== "ASSIGNED").length;

    const analysis = await analyzeFieldDoc({
      text: body.text,
      gpName: gp.name,
      vacantBooths,
    });

    if (body.save) {
      await prisma.gramPanchayat.update({
        where: { id: gp.id },
        data: {
          rawFieldDoc: body.text,
          aiSummary: analysis.summary,
          otherLeadersJson: JSON.stringify(analysis.otherLeaders),
          aiGapsJson: JSON.stringify(analysis.gaps),
          sentiment: analysis.sentiment,
          sentimentScore: analysis.sentimentScore,
          rapportScore: analysis.rapportScore,
          publicOpinions: analysis.publicOpinions,
          ...(analysis.candidateProblems ? { candidateProblems: analysis.candidateProblems } : {}),
          lastFieldVisitAt: new Date(),
          lastUpdatedById: user.id,
        },
      });

      await prisma.gpSentimentSnapshot.create({
        data: {
          gramPanchayatId: gp.id,
          sentiment: analysis.sentiment,
          sentimentScore: analysis.sentimentScore,
          rapportScore: analysis.rapportScore,
          summaryNote: `AI analyzed field note (${analysis.provider})`,
          recordedById: user.id,
        },
      });

      for (const issue of analysis.issues) {
        const dup = await prisma.groundIssue.findFirst({
          where: { gramPanchayatId: gp.id, title: issue.title },
        });
        if (!dup) {
          await prisma.groundIssue.create({
            data: {
              gramPanchayatId: gp.id,
              category: issue.category,
              title: issue.title,
              severity: issue.severity,
              status: "OPEN",
              reportedById: user.id,
            },
          });
        }
      }

      await recordAuditLog({
        actor: user,
        action: "AI_DOC_SAVE",
        entityType: "GramPanchayat",
        entityId: gp.id,
        gramPanchayatId: gp.id,
        summary: `AI analyzed field note for ${gp.name}: mood ${analysis.sentimentScore}/100, ${analysis.otherLeaders.length} leader(s), ${analysis.gaps.length} gap(s)`,
      });
    }

    return NextResponse.json({ analysis, saved: body.save, gpName: gp.name });
  } catch (err) {
    return handleRouteError(err);
  }
}
