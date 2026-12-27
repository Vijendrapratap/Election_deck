import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { handleRouteError, requireRole, requireSession } from "@/lib/rbac";
import { settingsSchema } from "@/lib/validation";
import { recordAuditLog } from "@/lib/audit";

export async function GET() {
  const setting = await prisma.appSetting.upsert({
    where: { id: "default" },
    update: {},
    create: { id: "default" },
  });
  return NextResponse.json({ setting });
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireSession();
    requireRole(user, ["ADMIN"]);
    const body = settingsSchema.parse(await req.json());

    const setting = await prisma.appSetting.upsert({
      where: { id: "default" },
      update: {
        partyName: body.partyName,
        partyShortName: body.partyShortName,
        slogan: body.slogan,
        accentPreset: body.accentPreset,
        accentHex: body.accentHex,
        logoUrl: body.logoUrl || null,
      },
      create: {
        id: "default",
        partyName: body.partyName,
        partyShortName: body.partyShortName,
        slogan: body.slogan,
        accentPreset: body.accentPreset,
        accentHex: body.accentHex,
        logoUrl: body.logoUrl || null,
      },
    });

    await recordAuditLog({
      actor: user,
      action: "SETTINGS_UPDATE",
      entityType: "AppSetting",
      entityId: "default",
      summary: `Updated party branding to ${setting.partyName} (${setting.accentPreset})`,
    });

    return NextResponse.json({ setting });
  } catch (err) {
    return handleRouteError(err);
  }
}
