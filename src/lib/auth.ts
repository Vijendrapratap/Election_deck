import crypto from "crypto";
import { cookies } from "next/headers";
import { prisma } from "./db";
import type { OtpChannel } from "@prisma/client";

export const SESSION_COOKIE_NAME = "ed_session";
const SESSION_TTL_DAYS = 7;
const OTP_TTL_MINUTES = 5;
const MAX_OTP_ATTEMPTS = 5;
const OTP_RATE_LIMIT_MAX = 5;
const OTP_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

const devRateBucket = new Map<string, number[]>();

function getSecret(): string {
  return process.env.AUTH_SECRET || "election-deck-dev-fallback-secret-change-me";
}

export function hashSecret(value: string): string {
  return crypto.createHmac("sha256", getSecret()).update(value).digest("hex");
}

export function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function normalizeIdentifier(raw: string): { identifier: string; channel: OtpChannel } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.includes("@")) {
    const email = trimmed.toLowerCase();
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    return validEmail ? { identifier: email, channel: "EMAIL" } : null;
  }

  const digits = trimmed.replace(/[^\d+]/g, "");
  let normalized = digits;
  if (/^[6-9]\d{9}$/.test(digits)) {
    normalized = `+91${digits}`;
  } else if (/^91[6-9]\d{9}$/.test(digits)) {
    normalized = `+${digits}`;
  }
  const validPhone = /^\+\d{10,15}$/.test(normalized);
  return validPhone ? { identifier: normalized, channel: "PHONE" } : null;
}

export function maskIdentifier(identifier: string, channel: OtpChannel): string {
  if (channel === "EMAIL") {
    const [local, domain] = identifier.split("@");
    const visible = local.slice(0, Math.min(2, local.length));
    return `${visible}${"•".repeat(Math.max(2, local.length - 2))}@${domain}`;
  }
  return `${identifier.slice(0, 3)}••••${identifier.slice(-3)}`;
}

export function checkOtpRateLimit(identifier: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const recent = (devRateBucket.get(identifier) ?? []).filter((ts) => now - ts < OTP_RATE_LIMIT_WINDOW_MS);
  if (recent.length >= OTP_RATE_LIMIT_MAX) {
    const retryAfterSec = Math.ceil((OTP_RATE_LIMIT_WINDOW_MS - (now - recent[0])) / 1000);
    return { allowed: false, retryAfterSec };
  }
  recent.push(now);
  devRateBucket.set(identifier, recent);
  return { allowed: true };
}

export async function issueOtpChallenge(identifier: string, channel: OtpChannel): Promise<{ code: string; challengeId: string; expiresAt: Date }> {
  const code = crypto.randomInt(100000, 1000000).toString();
  const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

  // Invalidate prior unconsumed challenges for this identifier
  await prisma.otpChallenge.updateMany({
    where: { identifier, consumedAt: null },
    data: { consumedAt: new Date() },
  });

  const challenge = await prisma.otpChallenge.create({
    data: {
      identifier,
      channel,
      codeHash: hashSecret(`${identifier}:${code}`),
      expiresAt,
    },
  });

  return { code, challengeId: challenge.id, expiresAt };
}

export function isDevOtpPreviewEnabled(): boolean {
  return process.env.OTP_PROVIDER === "dev" || process.env.NODE_ENV !== "production";
}

export async function verifyOtpChallenge(identifier: string, code: string): Promise<boolean> {
  const challenge = await prisma.otpChallenge.findFirst({
    where: {
      identifier,
      consumedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
  });

  if (!challenge) return false;
  if (challenge.attempts >= MAX_OTP_ATTEMPTS) return false;

  const expectedHash = hashSecret(`${identifier}:${code.trim()}`);
  const isValid = safeEqualHex(challenge.codeHash, expectedHash);

  if (!isValid) {
    await prisma.otpChallenge.update({
      where: { id: challenge.id },
      data: { attempts: { increment: 1 } },
    });
    return false;
  }

  await prisma.otpChallenge.update({
    where: { id: challenge.id },
    data: { consumedAt: new Date() },
  });
  return true;
}

export async function createSession(userId: string, meta?: { ipAddress?: string | null; userAgent?: string | null }): Promise<{ rawToken: string; expiresAt: Date }> {
  const rawToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashSecret(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  await prisma.session.create({
    data: {
      tokenHash,
      userId,
      expiresAt,
      ipAddress: meta?.ipAddress ?? null,
      userAgent: meta?.userAgent?.slice(0, 250) ?? null,
    },
  });

  return { rawToken, expiresAt };
}

export async function setSessionCookie(rawToken: string, expiresAt: Date) {
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  const rawToken = store.get(SESSION_COOKIE_NAME)?.value;
  if (rawToken) {
    await prisma.session.deleteMany({
      where: { tokenHash: hashSecret(rawToken) },
    });
  }
  store.delete(SESSION_COOKIE_NAME);
}

export async function getSessionFromCookieToken(rawToken: string | undefined) {
  if (!rawToken) return null;
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashSecret(rawToken) },
    include: {
      user: {
        include: {
          vidhanSabhaScopes: {
            include: { vidhanSabha: { select: { id: true, code: true, name: true } } },
          },
          gramPanchayatScopes: {
            include: {
              gramPanchayat: {
                select: {
                  id: true,
                  name: true,
                  block: {
                    select: {
                      id: true,
                      name: true,
                      vidhanSabha: { select: { id: true, code: true, name: true } },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!session) return null;
  if (session.expiresAt < new Date() || !session.user.isActive) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }
  return session;
}
