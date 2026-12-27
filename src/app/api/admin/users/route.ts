import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { handleRouteError, requireRole, requireSession } from "@/lib/rbac";
import { createUserSchema } from "@/lib/validation";
import { normalizeIdentifier } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export async function GET() {
  try {
    const user = await requireSession();
    requireRole(user, ["ADMIN"]);

    const users = await prisma.user.findMany({
      orderBy: [{ role: "asc" }, { fullName: "asc" }],
      include: {
        vidhanSabhaScopes: { include: { vidhanSabha: { select: { id: true, code: true, name: true } } } },
        gramPanchayatScopes: {
          include: {
            gramPanchayat: { select: { id: true, code: true, name: true, block: { select: { name: true } } } },
          },
        },
      },
    });

    return NextResponse.json({
      users: users.map((u) => ({
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        phone: u.phone,
        role: u.role,
        isVerified: u.isVerified,
        isActive: u.isActive,
        lastLoginAt: u.lastLoginAt,
        createdAt: u.createdAt,
        vidhanSabhas: u.vidhanSabhaScopes.map((s) => s.vidhanSabha),
        gramPanchayats: u.gramPanchayatScopes.map((s) => ({
          id: s.gramPanchayat.id,
          code: s.gramPanchayat.code,
          name: s.gramPanchayat.name,
          blockName: s.gramPanchayat.block.name,
        })),
      })),
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSession();
    requireRole(actor, ["ADMIN"]);
    const body = createUserSchema.parse(await req.json());

    const email = body.email ? body.email.toLowerCase() : null;
    const phone = body.phone ? normalizeIdentifier(body.phone)?.identifier ?? null : null;

    if (!email && !phone) {
      return NextResponse.json({ error: "Provide at least an email or mobile number" }, { status: 400 });
    }

    const created = await prisma.user.create({
      data: {
        fullName: body.fullName,
        email,
        phone,
        role: body.role,
        isVerified: body.isVerified,
        isActive: true,
        vidhanSabhaScopes:
          body.role === "MINISTER" && body.vidhanSabhaIds.length
            ? { create: body.vidhanSabhaIds.map((vidhanSabhaId) => ({ vidhanSabhaId })) }
            : undefined,
        gramPanchayatScopes:
          body.role === "BLOCK_HEAD" && body.gramPanchayatIds.length
            ? { create: body.gramPanchayatIds.map((gramPanchayatId) => ({ gramPanchayatId })) }
            : undefined,
      },
    });

    await recordAuditLog({
      actor,
      action: "USER_CREATE",
      entityType: "User",
      entityId: created.id,
      summary: `Provisioned ${created.role} account for ${created.fullName}`,
    });

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}
