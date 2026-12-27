import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { handleRouteError, requireRole, requireSession } from "@/lib/rbac";
import { updateUserSchema } from "@/lib/validation";
import { recordAuditLog } from "@/lib/audit";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireSession();
    requireRole(actor, ["ADMIN"]);
    const { id } = await params;
    const body = updateUserSchema.parse(await req.json());

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "User not found" }, { status: 404 });

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id },
        data: {
          ...(body.fullName !== undefined ? { fullName: body.fullName } : {}),
          ...(body.role !== undefined ? { role: body.role } : {}),
          ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
          ...(body.isVerified !== undefined ? { isVerified: body.isVerified } : {}),
        },
      });

      if (body.isActive === false) {
        await tx.session.deleteMany({ where: { userId: id } });
      }

      if (body.vidhanSabhaIds !== undefined) {
        await tx.userVidhanSabhaAssignment.deleteMany({ where: { userId: id } });
        if (body.vidhanSabhaIds.length) {
          await tx.userVidhanSabhaAssignment.createMany({
            data: body.vidhanSabhaIds.map((vidhanSabhaId) => ({ userId: id, vidhanSabhaId })),
          });
        }
      }

      if (body.gramPanchayatIds !== undefined) {
        await tx.userGramPanchayatAssignment.deleteMany({ where: { userId: id } });
        if (body.gramPanchayatIds.length) {
          await tx.userGramPanchayatAssignment.createMany({
            data: body.gramPanchayatIds.map((gramPanchayatId) => ({ userId: id, gramPanchayatId })),
          });
        }
      }
    });

    await recordAuditLog({
      actor,
      action: "USER_UPDATE",
      entityType: "User",
      entityId: id,
      summary: `Updated account & scope assignments for ${existing.fullName}`,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
