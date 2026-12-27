import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { assertGpWriteAccess, handleRouteError, requireSession } from "@/lib/rbac";
import { boothUpdateSchema } from "@/lib/validation";
import { serializeBooth } from "@/lib/projections";
import { recordAuditLog } from "@/lib/audit";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession();
    const { id } = await params;

    const existing = await prisma.booth.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "Booth not found" }, { status: 404 });

    // Ministers are strictly blocked here (403)
    await assertGpWriteAccess(user, existing.gramPanchayatId);

    const body = boothUpdateSchema.parse(await req.json());

    const headName = body.headFullName !== undefined ? body.headFullName || null : existing.headFullName;
    const headStatus =
      body.headStatus ?? (headName ? "ASSIGNED" : "VACANT");

    const updated = await prisma.booth.update({
      where: { id },
      data: {
        ...(body.boothName !== undefined ? { boothName: body.boothName } : {}),
        ...(body.totalVoters !== undefined ? { totalVoters: body.totalVoters } : {}),
        ...(body.sensitivity !== undefined ? { sensitivity: body.sensitivity } : {}),
        headFullName: headStatus === "VACANT" ? null : headName,
        headPhone: headStatus === "VACANT" ? null : body.headPhone !== undefined ? body.headPhone || null : existing.headPhone,
        headEmail: headStatus === "VACANT" ? null : body.headEmail !== undefined ? body.headEmail || null : existing.headEmail,
        headNotes: body.headNotes !== undefined ? body.headNotes || null : existing.headNotes,
        headStatus,
        headAssignedAt: headStatus === "ASSIGNED" ? existing.headAssignedAt ?? new Date() : null,
      },
    });

    await recordAuditLog({
      actor: user,
      action: "BOOTH_HEAD_UPDATE",
      entityType: "Booth",
      entityId: id,
      gramPanchayatId: existing.gramPanchayatId,
      summary:
        headStatus === "ASSIGNED"
          ? `Assigned booth head for Booth #${updated.boothNumber}`
          : `Marked Booth #${updated.boothNumber} as ${headStatus.toLowerCase()}`,
    });

    return NextResponse.json({ booth: serializeBooth(updated, true) });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession();
    const { id } = await params;
    const existing = await prisma.booth.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "Booth not found" }, { status: 404 });
    if (user.role !== "ADMIN") {
      return NextResponse.json({ error: "Only Admins can delete booths" }, { status: 403 });
    }
    await prisma.booth.delete({ where: { id } });
    await recordAuditLog({
      actor: user,
      action: "BOOTH_DELETE",
      entityType: "Booth",
      entityId: id,
      gramPanchayatId: existing.gramPanchayatId,
      summary: `Deleted Booth #${existing.boothNumber}`,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
