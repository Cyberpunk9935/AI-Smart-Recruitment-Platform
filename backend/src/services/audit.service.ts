import { PrismaClient } from '@prisma/client';
import defaultPrisma from '@config/prisma';

export interface AuditEventInput {
  userId?: string | null;
  userEmail?: string | null;
  role?: string | null;
  event: string;
  endpoint: string;
  method: string;
  statusCode: number;
  reason?: string | null;
  ipAddress?: string | null;
}

export class AuditService {
  private prisma: PrismaClient;

  constructor(prismaClient?: PrismaClient) {
    this.prisma = prismaClient || defaultPrisma;
  }

  async log(input: AuditEventInput): Promise<void> {
    try {
      if (!(this.prisma as any).auditLog) return;
      await (this.prisma as any).auditLog.create({
        data: {
          userId: input.userId || null,
          userEmail: input.userEmail || null,
          role: input.role || null,
          event: input.event,
          endpoint: input.endpoint,
          method: input.method,
          statusCode: input.statusCode,
          reason: input.reason || null,
          ipAddress: input.ipAddress || null,
        },
      });
    } catch (err) {
      // Audit logging should never crash auth/business flows in mocked or degraded states
      console.warn('[AuditService] Failed to persist audit log:', (err as Error)?.message);
    }
  }
}

export default new AuditService(defaultPrisma);
