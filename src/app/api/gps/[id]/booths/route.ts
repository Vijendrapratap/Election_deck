import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { assertGpWriteAccess, handleRouteError, requireRole, requireSession } from "@/lib/rbac";
import { boothCreateSchema } from "@/lib/validation";
import { serializeBooth } from "@/lib/projections";
import { recordAuditLog } from "@/lib/audit";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession();
    requireRole(user, ["ADMIN", "BLOCK_HEAD"]);
    const { id } = await params;
    const gp = await assertGpWriteAccess(user, id);
    const body = boothCreateSchema.parse(await req.json());

    const booth = await prisma.booth.create({
      data: {
        gramPanchayatId: id,
        boothNumber: body.boothNumber,
        boothName: body.boothName,
        totalVoters: body.totalVoters,
        sensitivity: body.sensitivity,
        headStatus: "VACANT",
      },
    });

    await recordAuditLog({
      actor: user,
      action: "BOOTH_CREATE",
      entityType: "Booth",
      entityId: booth.id,
      gramPanchayatId: id,
      summary: `Added Booth #${booth.boothNumber} (${booth.boothName}) in ${gp.name}`,
    });

    return NextResponse.json({ booth: serializeBooth(booth, true) }, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}
