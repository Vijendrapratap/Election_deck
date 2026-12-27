import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { handleRouteError, requireRole, requireSession } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";

const hierarchyCreateSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("DISTRICT"),
    partyId: z.string().min(1),
    code: z.string().trim().min(2).max(20),
    name: z.string().trim().min(2).max(100),
    state: z.string().trim().min(2).max(80),
  }),
  z.object({
    kind: z.literal("VIDHAN_SABHA"),
    districtId: z.string().min(1),
    code: z.string().trim().min(2).max(20),
    name: z.string().trim().min(2).max(100),
    totalVoters: z.number().int().min(0).default(0),
  }),
  z.object({
    kind: z.literal("BLOCK"),
    vidhanSabhaId: z.string().min(1),
    code: z.string().trim().min(2).max(20),
    name: z.string().trim().min(2).max(100),
  }),
  z.object({
    kind: z.literal("GRAM_PANCHAYAT"),
    blockId: z.string().min(1),
    code: z.string().trim().min(2).max(20),
    name: z.string().trim().min(2).max(100),
    population: z.number().int().min(0).default(0),
    estimatedVoters: z.number().int().min(0).default(0),
  }),
]);

export async function GET() {
  try {
    const user = await requireSession();
    requireRole(user, ["ADMIN"]);

    const parties = await prisma.party.findMany({
      orderBy: { name: "asc" },
      include: {
        districts: {
          orderBy: { name: "asc" },
          include: {
            vidhanSabhas: {
              orderBy: { code: "asc" },
              include: {
                blocks: {
                  orderBy: { name: "asc" },
                  include: {
                    gramPanchayats: {
                      orderBy: { name: "asc" },
                      select: {
                        id: true,
                        code: true,
                        name: true,
                        estimatedVoters: true,
                        population: true,
                        _count: { select: { booths: true, issues: true } },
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

    return NextResponse.json({ parties });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSession();
    requireRole(actor, ["ADMIN"]);
    const body = hierarchyCreateSchema.parse(await req.json());

    if (body.kind === "DISTRICT") {
      const created = await prisma.district.create({
        data: { partyId: body.partyId, code: body.code, name: body.name, state: body.state },
      });
      await recordAuditLog({
        actor,
        action: "HIERARCHY_CREATE",
        entityType: "District",
        entityId: created.id,
        summary: `Added District ${created.name}`,
      });
      return NextResponse.json({ created }, { status: 201 });
    }

    if (body.kind === "VIDHAN_SABHA") {
      const dist = await prisma.district.findUniqueOrThrow({ where: { id: body.districtId } });
      const created = await prisma.vidhanSabha.create({
        data: {
          districtId: dist.id,
          code: body.code,
          name: body.name,
          district: dist.name,
          state: dist.state,
          totalVoters: body.totalVoters,
        },
      });
      await recordAuditLog({
        actor,
        action: "HIERARCHY_CREATE",
        entityType: "VidhanSabha",
        entityId: created.id,
        summary: `Added Vidhan Sabha ${created.code} (${created.name})`,
      });
      return NextResponse.json({ created }, { status: 201 });
    }

    if (body.kind === "BLOCK") {
      const created = await prisma.block.create({
        data: { vidhanSabhaId: body.vidhanSabhaId, code: body.code, name: body.name },
      });
      await recordAuditLog({
        actor,
        action: "HIERARCHY_CREATE",
        entityType: "Block",
        entityId: created.id,
        summary: `Added Block ${created.name}`,
      });
      return NextResponse.json({ created }, { status: 201 });
    }

    const created = await prisma.gramPanchayat.create({
      data: {
        blockId: body.blockId,
        code: body.code,
        name: body.name,
        population: body.population,
        estimatedVoters: body.estimatedVoters,
      },
    });
    await recordAuditLog({
      actor,
      action: "HIERARCHY_CREATE",
      entityType: "GramPanchayat",
      entityId: created.id,
      gramPanchayatId: created.id,
      summary: `Added Gram Panchayat ${created.name}`,
    });
    return NextResponse.json({ created }, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}
