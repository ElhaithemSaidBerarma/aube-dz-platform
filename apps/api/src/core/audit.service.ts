import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { Tx } from './prisma.service';

export interface Actor {
  type: 'USER' | 'PUBLIC' | 'SYSTEM';
  userId?: string | null;
  requestId?: string;
  ipHash?: string | null;
}

export const SYSTEM_ACTOR: Actor = { type: 'SYSTEM' };

/**
 * Append-only audit (docs/06 §6.7). Always called with the transaction client of the state change.
 * before/after must contain only IDs, codes, statuses and field keys — never names, contacts or free text.
 */
@Injectable()
export class AuditService {
  async record(
    tx: Tx,
    actor: Actor,
    action: string,
    entityType: string | null,
    entityId: string | null,
    before?: Record<string, unknown> | null,
    after?: Record<string, unknown> | null,
  ) {
    await tx.auditEvent.create({
      data: {
        actorType: actor.type,
        actorUserId: actor.userId ?? null,
        action,
        entityType,
        entityId,
        before: (before ?? undefined) as Prisma.InputJsonValue | undefined,
        after: (after ?? undefined) as Prisma.InputJsonValue | undefined,
        requestId: actor.requestId ?? null,
        ipHash: actor.ipHash ?? null,
      },
    });
  }
}
