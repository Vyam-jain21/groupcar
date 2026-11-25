import { prisma } from "./prisma";

export async function logAuditEvent({
  actorId,
  action,
  entityType,
  entityId,
  metadata,
}: {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, any>;
}) {
  try {
    return await prisma.auditLog.create({
      data: {
        actorId: actorId || null,
        action,
        entityType,
        entityId,
        metadata: metadata ? JSON.stringify(metadata) : null,
      },
    });
  } catch (error) {
    console.error("Audit log creation error:", error);
  }
}
