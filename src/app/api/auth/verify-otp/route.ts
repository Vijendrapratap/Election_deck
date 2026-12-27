import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  createSession,
  normalizeIdentifier,
  setSessionCookie,
  verifyOtpChallenge,
} from "@/lib/auth";
import { verifyOtpSchema } from "@/lib/validation";
import { handleRouteError } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    const body = verifyOtpSchema.parse(await req.json());
    const parsed = normalizeIdentifier(body.identifier);
    if (!parsed) {
      return NextResponse.json({ error: "Invalid mobile number or email" }, { status: 400 });
    }

    const valid = await verifyOtpChallenge(parsed.identifier, body.code);
    if (!valid) {
      return NextResponse.json(
        { error: "Invalid, expired, or exhausted verification code" },
        { status: 401 },
      );
    }

    const user = await prisma.user.findFirst({
      where:
        parsed.channel === "EMAIL"
          ? { email: parsed.identifier, isActive: true }
          : { phone: parsed.identifier, isActive: true },
      select: { id: true, fullName: true, email: true, phone: true, role: true },
    });

    if (!user) {
      return NextResponse.json({ error: "Account not authorized" }, { status: 401 });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { isVerified: true, lastLoginAt: new Date() },
    });

    const ipAddress = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
    const userAgent = req.headers.get("user-agent") ?? null;
    const { rawToken, expiresAt } = await createSession(user.id, { ipAddress, userAgent });
    await setSessionCookie(rawToken, expiresAt);

    await recordAuditLog({
      actor: { id: user.id, role: user.role },
      action: "AUTH_LOGIN",
      entityType: "User",
      entityId: user.id,
      summary: `${user.fullName} signed in via ${parsed.channel.toLowerCase()} OTP`,
    });

    return NextResponse.json({ user });
  } catch (err) {
    return handleRouteError(err);
  }
}
