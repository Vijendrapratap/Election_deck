import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { assertGpWriteAccess, handleRouteError, requireSession } from "@/lib/rbac";
import { casteEntrySchema } from "@/lib/validation";
import { recordAuditLog } from "@/lib/audit";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession();
    const { id } = await params;
    const existing = await prisma.casteEntry.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "Entry not found" }, { status: 404 });

    await assertGpWriteAccess(user, existing.gramPanchayatId);
    const body = casteEntrySchema.partial().parse(await req.json());

    const entry = await prisma.casteEntry.update({ where: { id }, data: body });
    await recordAuditLog({
      actor: user,
      action: "CASTE_UPDATE",
      entityType: "CasteEntry",
      entityId: id,
      gramPanchayatId: existing.gramPanchayatId,
      summary: `Updated caste profile "${entry.communityName}"`,
    });

    return NextResponse.json({ entry });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession();
    const { id } = await params;
    const existing = await prisma.casteEntry.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "Entry not found" }, { status: 404 });

    await assertGpWriteAccess(user, existing.gramPanchayatId);
    await prisma.casteEntry.delete({ where: { id } });
    await recordAuditLog({
      actor: user,
      action: "CASTE_DELETE",
      entityType: "CasteEntry",
      entityId: id,
      gramPanchayatId: existing.gramPanchayatId,
      summary: `Removed caste profile "${existing.communityName}"`,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
