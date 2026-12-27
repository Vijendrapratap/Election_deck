import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { handleRouteError, requireRole, requireSession } from "@/lib/rbac";

export async function GET() {
  try {
    const user = await requireSession();
    requireRole(user, ["ADMIN"]);

    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        actor: { select: { fullName: true, email: true, role: true } },
      },
    });

    return NextResponse.json({ logs });
  } catch (err) {
    return handleRouteError(err);
  }
}
