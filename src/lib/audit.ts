import { prisma } from "./db";
import type { AuthenticatedUser } from "./rbac";

export async function recordAuditLog(params: {
  actor: Pick<AuthenticatedUser, "id" | "role">;
  action: string;
  entityType: string;
  entityId: string;
  gramPanchayatId?: string | null;
  summary: string;
}) {
  await prisma.auditLog.create({
    data: {
      actorId: params.actor.id,
      actorRole: params.actor.role,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      gramPanchayatId: params.gramPanchayatId ?? null,
      summary: params.summary,
    },
  });
}
