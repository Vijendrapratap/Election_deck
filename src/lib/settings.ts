import { prisma } from "@/lib/db";
import { getAccentTokens } from "./constants";

export interface BrandingSetting {
  partyName: string;
  partyShortName: string;
  slogan: string;
  accentPreset: string;
  accentHex: string;
  accentSoft: string;
  accentRing: string;
  logoUrl: string | null;
}

export async function getBrandingSetting(): Promise<BrandingSetting> {
  const row = await prisma.appSetting.findUnique({ where: { id: "default" } }).catch(() => null);
  const tokens = getAccentTokens(row?.accentPreset ?? row?.accentHex);
  return {
    partyName: row?.partyName ?? "Civic Mandate Alliance",
    partyShortName: row?.partyShortName ?? "CMA",
    slogan: row?.slogan ?? "Constituency Field Intelligence",
    accentPreset: row?.accentPreset ?? tokens.key,
    accentHex: row?.accentHex ?? tokens.hex,
    accentSoft: tokens.soft,
    accentRing: tokens.ring,
    logoUrl: row?.logoUrl ?? null,
  };
}
