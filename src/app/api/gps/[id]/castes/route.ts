import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { assertGpWriteAccess, handleRouteError, requireSession } from "@/lib/rbac";
import { casteEntrySchema } from "@/lib/validation";
import { recordAuditLog } from "@/lib/audit";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession();
    const { id } = await params;
    const gp = await assertGpWriteAccess(user, id);
    const body = casteEntrySchema.parse(await req.json());

    const entry = await prisma.casteEntry.create({
      data: {
        gramPanchayatId: id,
        communityName: body.communityName,
        estimatedSharePct: body.estimatedSharePct,
        leaning: body.leaning,
        notes: body.notes,
      },
    });

    await recordAuditLog({
      actor: user,
      action: "CASTE_CREATE",
      entityType: "CasteEntry",
      entityId: entry.id,
      gramPanchayatId: id,
      summary: `Added caste profile "${entry.communityName}" (${entry.estimatedSharePct}%) in ${gp.name}`,
    });

    return NextResponse.json({ entry }, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}
