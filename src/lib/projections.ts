import type { BoothHeadStatus, BoothSensitivity } from "@prisma/client";
import type { AuthenticatedUser } from "./rbac";

export interface BoothProjectionPublic {
  id: string;
  boothNumber: number;
  boothName: string;
  totalVoters: number;
  sensitivity: BoothSensitivity;
  headStatus: BoothHeadStatus;
  isHeadAssigned: boolean;
}

export interface BoothProjectionFull extends BoothProjectionPublic {
  headFullName: string | null;
  headPhone: string | null;
  headEmail: string | null;
  headNotes: string | null;
  headAssignedAt: string | null;
}

/**
 * Prisma `select` clause that guarantees Booth Head PII columns are
 * never even queried from SQLite/PostgreSQL for MINISTER sessions.
 */
export const BOOTH_SELECT_MINISTER = {
  id: true,
  boothNumber: true,
  boothName: true,
  totalVoters: true,
  sensitivity: true,
  headStatus: true,
} as const;

export const BOOTH_SELECT_FULL = {
  id: true,
  boothNumber: true,
  boothName: true,
  totalVoters: true,
  sensitivity: true,
  headStatus: true,
  headFullName: true,
  headPhone: true,
  headEmail: true,
  headNotes: true,
  headAssignedAt: true,
} as const;

export function getBoothSelectForRole(user: Pick<AuthenticatedUser, "canSeeBoothHeadPii">) {
  return user.canSeeBoothHeadPii ? BOOTH_SELECT_FULL : BOOTH_SELECT_MINISTER;
}

export function serializeBooth(
  booth: {
    id: string;
    boothNumber: number;
    boothName: string;
    totalVoters: number;
    sensitivity: BoothSensitivity;
    headStatus: BoothHeadStatus;
    headFullName?: string | null;
    headPhone?: string | null;
    headEmail?: string | null;
    headNotes?: string | null;
    headAssignedAt?: Date | null;
  },
  canSeeBoothHeadPii: boolean,
): BoothProjectionPublic | BoothProjectionFull {
  const base: BoothProjectionPublic = {
    id: booth.id,
    boothNumber: booth.boothNumber,
    boothName: booth.boothName,
    totalVoters: booth.totalVoters,
    sensitivity: booth.sensitivity,
    headStatus: booth.headStatus,
    isHeadAssigned: booth.headStatus === "ASSIGNED",
  };

  if (!canSeeBoothHeadPii) return base;

  return {
    ...base,
    headFullName: booth.headFullName ?? null,
    headPhone: booth.headPhone ?? null,
    headEmail: booth.headEmail ?? null,
    headNotes: booth.headNotes ?? null,
    headAssignedAt: booth.headAssignedAt ? booth.headAssignedAt.toISOString() : null,
  };
}
