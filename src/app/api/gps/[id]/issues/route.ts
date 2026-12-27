import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { assertGpWriteAccess, handleRouteError, requireSession } from "@/lib/rbac";
import { issueCreateSchema } from "@/lib/validation";
import { recordAuditLog } from "@/lib/audit";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession();
    const { id } = await params;
    const gp = await assertGpWriteAccess(user, id);
    const body = issueCreateSchema.parse(await req.json());

    const issue = await prisma.groundIssue.create({
      data: {
        gramPanchayatId: id,
        category: body.category,
        title: body.title,
        description: body.description,
        photoUrl: body.photoUrl || null,
        severity: body.severity,
        status: body.status,
        reportedById: user.id,
      },
    });

    await recordAuditLog({
      actor: user,
      action: "ISSUE_CREATE",
      entityType: "GroundIssue",
      entityId: issue.id,
      gramPanchayatId: id,
      summary: `Logged ${issue.severity.toLowerCase()} issue "${issue.title}" in ${gp.name}`,
    });

    return NextResponse.json({ issue }, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}
