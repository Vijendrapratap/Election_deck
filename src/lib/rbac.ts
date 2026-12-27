import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { Prisma, Role } from "@prisma/client";
import { SESSION_COOKIE_NAME, getSessionFromCookieToken } from "./auth";
import { prisma } from "./db";

export interface AuthenticatedUser {
  id: string;
  partyId: string | null;
  fullName: string;
  email: string | null;
  phone: string | null;
  role: Role;
  isVerified: boolean;
  assignedVidhanSabhaIds: string[];
  assignedVidhanSabhas: { id: string; code: string; name: string }[];
  assignedGramPanchayatIds: string[];
  assignedGramPanchayats: {
    id: string;
    name: string;
    blockId: string;
    blockName: string;
    vidhanSabhaId: string;
    vidhanSabhaName: string;
    vidhanSabhaCode: string;
  }[];
  canSeeBoothHeadPii: boolean;
}

export class HttpAuthError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  const store = await cookies();
  const rawToken = store.get(SESSION_COOKIE_NAME)?.value;
  const session = await getSessionFromCookieToken(rawToken);
  if (!session) return null;

  const { user } = session;
  return {
    id: user.id,
    partyId: user.partyId,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    isVerified: user.isVerified,
    assignedVidhanSabhaIds: user.vidhanSabhaScopes.map((s) => s.vidhanSabhaId),
    assignedVidhanSabhas: user.vidhanSabhaScopes.map((s) => s.vidhanSabha),
    assignedGramPanchayatIds: user.gramPanchayatScopes.map((s) => s.gramPanchayatId),
    assignedGramPanchayats: user.gramPanchayatScopes.map((s) => ({
      id: s.gramPanchayat.id,
      name: s.gramPanchayat.name,
      blockId: s.gramPanchayat.block.id,
      blockName: s.gramPanchayat.block.name,
      vidhanSabhaId: s.gramPanchayat.block.vidhanSabha.id,
      vidhanSabhaName: s.gramPanchayat.block.vidhanSabha.name,
      vidhanSabhaCode: s.gramPanchayat.block.vidhanSabha.code,
    })),
    // Explicit single source of truth: Ministers / Vidhayaks NEVER see Booth Head PII
    canSeeBoothHeadPii: user.role === "ADMIN" || user.role === "BLOCK_HEAD",
  };
}

export async function requireSession(): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();
  if (!user) throw new HttpAuthError(401, "Authentication required");
  return user;
}

export function requireRole(user: AuthenticatedUser, allowed: Role[]) {
  if (!allowed.includes(user.role)) {
    throw new HttpAuthError(403, "You do not have permission for this action");
  }
}

export function getScopedGpWhere(user: AuthenticatedUser): Prisma.GramPanchayatWhereInput {
  if (user.role === "ADMIN") return {};
  if (user.role === "MINISTER") {
    return {
      block: {
        vidhanSabhaId: { in: user.assignedVidhanSabhaIds },
        ...(user.partyId ? { vidhanSabha: { districtRef: { partyId: user.partyId } } } : {}),
      },
    };
  }
  return {
    id: { in: user.assignedGramPanchayatIds },
  };
}

export async function assertGpReadAccess(user: AuthenticatedUser, gramPanchayatId: string) {
  const gp = await prisma.gramPanchayat.findUnique({
    where: { id: gramPanchayatId },
    select: {
      id: true,
      name: true,
      block: {
        select: {
          id: true,
          name: true,
          vidhanSabhaId: true,
          vidhanSabha: { select: { districtRef: { select: { partyId: true } } } },
        },
      },
    },
  });
  if (!gp) throw new HttpAuthError(404, "Gram Panchayat not found");

  if (user.role === "ADMIN") return gp;
  if (
    user.role === "MINISTER" &&
    user.assignedVidhanSabhaIds.includes(gp.block.vidhanSabhaId) &&
    (!user.partyId || user.partyId === gp.block.vidhanSabha.districtRef.partyId)
  ) {
    return gp;
  }
  if (user.role === "BLOCK_HEAD" && user.assignedGramPanchayatIds.includes(gp.id)) {
    return gp;
  }

  throw new HttpAuthError(403, "Access denied: outside your assigned scope");
}

export async function assertGpWriteAccess(user: AuthenticatedUser, gramPanchayatId: string) {
  if (user.role === "MINISTER") {
    throw new HttpAuthError(403, "Ministers have read-only access");
  }
  return assertGpReadAccess(user, gramPanchayatId);
}

export function handleRouteError(err: unknown) {
  if (err instanceof HttpAuthError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  if (err && typeof err === "object" && "name" in err && err.name === "ZodError") {
    return NextResponse.json({ error: "Invalid input data", details: err }, { status: 400 });
  }
  console.error("[API Error]", err);
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}
