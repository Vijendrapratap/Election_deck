import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { handleRouteError, requireRole, requireSession } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";

const partySchema = z.object({
  name: z.string().trim().min(2).max(100),
  shortName: z.string().trim().min(1).max(10),
  slogan: z.string().trim().max(120).optional().default("Constituency Report"),
  accentPreset: z.enum(["saffron", "civic-blue", "emerald", "burgundy", "slate"]).optional().default("saffron"),
  accentHex: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().default("#B45309"),
  logoUrl: z.string().trim().max(400).nullable().optional(),
});

export async function GET() {
  try {
    const user = await requireSession();
    requireRole(user, ["ADMIN"]);
    const parties = await prisma.party.findMany({
      orderBy: { name: "asc" },
      include: {
        _count: { select: { districts: true, users: true } },
      },
    });
    return NextResponse.json({ parties });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSession();
    requireRole(actor, ["ADMIN"]);
    const body = partySchema.parse(await req.json());

    const party = await prisma.party.create({
      data: {
        name: body.name,
        shortName: body.shortName.toUpperCase(),
        slogan: body.slogan,
        accentPreset: body.accentPreset,
        accentHex: body.accentHex,
        logoUrl: body.logoUrl || null,
      },
    });

    await recordAuditLog({
      actor,
      action: "PARTY_CREATE",
      entityType: "Party",
      entityId: party.id,
      summary: `Created party client "${party.name}" (${party.shortName})`,
    });

    return NextResponse.json({ party }, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}
