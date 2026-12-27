import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/rbac";
import { getBrandingSetting } from "@/lib/settings";
import { prisma } from "@/lib/db";
import { getAccentTokens } from "@/lib/constants";
import { AppShell } from "@/components/AppShell";

export default async function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  // If the user belongs to a specific party (Vidhayak / Block Head), apply that party's subtle theme!
  let branding = await getBrandingSetting();
  if (user.partyId) {
    const party = await prisma.party.findUnique({ where: { id: user.partyId } });
    if (party) {
      const tokens = getAccentTokens(party.accentPreset || party.accentHex);
      branding = {
        partyName: party.name,
        partyShortName: party.shortName,
        slogan: party.slogan,
        accentPreset: party.accentPreset,
        accentHex: party.accentHex || tokens.hex,
        accentSoft: tokens.soft,
        accentRing: tokens.ring,
        logoUrl: party.logoUrl,
      };
    }
  }

  let scopeSummary = "All Political Parties";
  if (user.role === "MINISTER") {
    scopeSummary = user.assignedVidhanSabhas.length
      ? user.assignedVidhanSabhas.map((v) => `${v.name} (${v.code})`).join(", ")
      : "No area assigned";
  } else if (user.role === "BLOCK_HEAD") {
    const blocks = Array.from(new Set(user.assignedGramPanchayats.map((g) => g.blockName)));
    scopeSummary = user.assignedGramPanchayats.length
      ? `${blocks.join(", ")} · ${user.assignedGramPanchayats.length} village${user.assignedGramPanchayats.length > 1 ? "s" : ""}`
      : "No villages assigned";
  }

  return (
    <div
      style={
        {
          "--accent": branding.accentHex,
          "--accent-soft": branding.accentSoft,
          "--accent-ring": branding.accentRing,
        } as React.CSSProperties
      }
    >
      <AppShell
        branding={branding}
        user={{
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          phone: user.phone,
          role: user.role,
          scopeSummary,
        }}
      >
        {children}
      </AppShell>
    </div>
  );
}
