import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { assertGpWriteAccess, handleRouteError, requireSession } from "@/lib/rbac";
import { issueUpdateSchema } from "@/lib/validation";
import { recordAuditLog } from "@/lib/audit";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession();
    const { id } = await params;
    const existing = await prisma.groundIssue.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "Issue not found" }, { status: 404 });

    await assertGpWriteAccess(user, existing.gramPanchayatId);
    const body = issueUpdateSchema.parse(await req.json());

    const issue = await prisma.groundIssue.update({ where: { id }, data: body });
    await recordAuditLog({
      actor: user,
      action: "ISSUE_UPDATE",
      entityType: "GroundIssue",
      entityId: id,
      gramPanchayatId: existing.gramPanchayatId,
      summary: `Updated issue "${issue.title}" (${issue.status})`,
    });

    return NextResponse.json({ issue });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession();
    const { id } = await params;
    const existing = await prisma.groundIssue.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "Issue not found" }, { status: 404 });

    await assertGpWriteAccess(user, existing.gramPanchayatId);
    await prisma.groundIssue.delete({ where: { id } });
    await recordAuditLog({
      actor: user,
      action: "ISSUE_DELETE",
      entityType: "GroundIssue",
      entityId: id,
      gramPanchayatId: existing.gramPanchayatId,
      summary: `Deleted issue "${existing.title}"`,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleRouteError(err);
  }
}
