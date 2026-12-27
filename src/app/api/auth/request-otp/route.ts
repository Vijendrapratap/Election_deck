import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  checkOtpRateLimit,
  isDevOtpPreviewEnabled,
  issueOtpChallenge,
  maskIdentifier,
  normalizeIdentifier,
} from "@/lib/auth";
import { requestOtpSchema } from "@/lib/validation";
import { handleRouteError } from "@/lib/rbac";
import { dispatchOtp } from "@/lib/otp-providers";

export async function POST(req: NextRequest) {
  try {
    const body = requestOtpSchema.parse(await req.json());
    const parsed = normalizeIdentifier(body.identifier);
    if (!parsed) {
      return NextResponse.json(
        { error: "Enter a valid email address or 10-digit mobile number" },
        { status: 400 },
      );
    }

    const rate = checkOtpRateLimit(parsed.identifier);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many requests. Try again in ${rate.retryAfterSec}s.` },
        { status: 429 },
      );
    }

    const user = await prisma.user.findFirst({
      where:
        parsed.channel === "EMAIL"
          ? { email: parsed.identifier, isActive: true }
          : { phone: parsed.identifier, isActive: true },
      select: { id: true, role: true },
    });

    const maskedTarget = maskIdentifier(parsed.identifier, parsed.channel);
    const devPreview = isDevOtpPreviewEnabled();

    if (!user) {
      // Uniform response prevents account enumeration in production
      return NextResponse.json({
        sent: true,
        channel: parsed.channel,
        maskedTarget,
        expiresInSec: 300,
        ...(devPreview ? { notice: "If this contact is registered, an OTP has been dispatched." } : {}),
      });
    }

    const { code } = await issueOtpChallenge(parsed.identifier, parsed.channel);
    await dispatchOtp({
      identifier: parsed.identifier,
      channel: parsed.channel,
      code,
      expiresInMinutes: 5,
    });

    return NextResponse.json({
      sent: true,
      channel: parsed.channel,
      maskedTarget,
      expiresInSec: 300,
      ...(devPreview ? { devOtp: code } : {}),
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
