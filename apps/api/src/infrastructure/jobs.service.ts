import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import PgBoss from 'pg-boss';
import { env } from '../core/config';
import { logger } from '../core/logger';

export const QUEUES = {
  scan: 'scan-document',
  email: 'send-email',
  release: 'build-release',
  reconcile: 'reconcile-release',
  anonymize: 'anonymize',
  cleanup: 'cleanup',
  retention: 'retention',
  auditCheckpoint: 'audit-checkpoint',
  kcEvents: 'keycloak-events',
  ledger: 'privacy-ledger',
} as const;
export type QueueName = (typeof QUEUES)[keyof typeof QUEUES];

/** technical/01 §1.6. Scan and email use the exact back-off table, rescheduled by their handlers. */
const POLICY: Record<QueueName, { retryLimit: number; retryDelay?: number; retryBackoff?: boolean; expireInSeconds: number }> = {
  [QUEUES.scan]: { retryLimit: 0, expireInSeconds: 120 },
  [QUEUES.email]: { retryLimit: 0, expireInSeconds: 30 },
  [QUEUES.release]: { retryLimit: 2, retryDelay: 60, retryBackoff: true, expireInSeconds: 600 },
  [QUEUES.reconcile]: { retryLimit: 0, expireInSeconds: 60 },
  [QUEUES.anonymize]: { retryLimit: 2, retryDelay: 300, expireInSeconds: 300 },
  [QUEUES.cleanup]: { retryLimit: 2, retryDelay: 600, expireInSeconds: 600 },
  [QUEUES.retention]: { retryLimit: 2, retryDelay: 600, expireInSeconds: 600 },
  [QUEUES.auditCheckpoint]: { retryLimit: 2, retryDelay: 600, expireInSeconds: 600 },
  [QUEUES.kcEvents]: { retryLimit: 2, retryDelay: 60, expireInSeconds: 600 },
  [QUEUES.ledger]: { retryLimit: 2, retryDelay: 60, expireInSeconds: 120 },
};

/** Minutes between scan/email attempts: 1, 5, 15, 60, 240. */
export const BACKOFF_MINUTES = [1, 5, 15, 60, 240];

@Injectable()
export class JobsService implements OnModuleInit, OnModuleDestroy {
  readonly boss = new PgBoss({
    connectionString: env.DATABASE_URL,
    schema: 'pgboss',
    supervise: env.APP_MODE === 'worker',
    schedule: env.APP_MODE === 'worker',
    migrate: true,
    archiveFailedAfterSeconds: 30 * 86400,
    deleteAfterDays: 30,
  } as PgBoss.ConstructorOptions);
  private started = false;

  async onModuleInit() {
    this.boss.on('error', (e) => logger.error({ err: e.message }, 'pg-boss error'));
    await this.boss.start();
    for (const q of Object.values(QUEUES)) {
      const p = POLICY[q];
      try {
        await this.boss.createQueue(q, { name: q, ...p, retentionDays: 30 } as PgBoss.Queue);
      } catch {
        await this.boss.updateQueue(q, { ...p, retentionDays: 30 } as never).catch(() => undefined);
      }
    }
    this.started = true;
  }

  async onModuleDestroy() {
    if (this.started) await this.boss.stop({ graceful: true, timeout: 30_000 });
  }

  send(queue: QueueName, data: object, opts: PgBoss.SendOptions = {}) {
    return this.boss.send(queue, data, opts);
  }

  sendAfter(queue: QueueName, data: object, minutes: number, opts: PgBoss.SendOptions = {}) {
    return this.boss.send(queue, data, { ...opts, startAfter: minutes * 60 });
  }
}
