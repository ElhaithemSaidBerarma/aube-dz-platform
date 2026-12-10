import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../core/prisma.service';
import { todayAlgiers } from '../core/util';

/** ADM-02 KPIs, all computed from the database. */
@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async get(period: 'all' | '30d') {
    const since = period === '30d' ? new Date(Date.now() - 30 * 86400_000) : undefined;
    const base: Prisma.SubmissionWhereInput = since ? { submittedAt: { gte: since } } : {};
    const grouped = await this.prisma.submission.groupBy({ by: ['status'], where: base, _count: { _all: true } });
    const c = (s: string) => grouped.find((g) => g.status === s)?._count._all ?? 0;
    const total = grouped.reduce((a, g) => a + g._count._all, 0);
    const today = new Date(`${todayAlgiers()}T00:00:00.000Z`);
    const followUps = await this.prisma.submission.count({
      where: { ...base, followUpAt: { lte: today }, status: { in: ['NEW', 'UNDER_REVIEW', 'CONTACTED', 'ACCEPTED'] } },
    });
    const openByCat = await this.prisma.submission.groupBy({
      by: ['categoryId'],
      where: { ...base, status: { in: ['NEW', 'UNDER_REVIEW', 'CONTACTED', 'ACCEPTED'] } },
      _count: { _all: true },
    });
    const cats = await this.prisma.category.findMany({ select: { id: true, code: true, nameAr: true, nameFr: true } });
    const recent = await this.prisma.submission.findMany({
      orderBy: { submittedAt: 'desc' },
      take: 10,
      include: {
        category: { select: { code: true, nameAr: true, nameFr: true } },
        person: { select: { fullName: true } },
        assignedAdmin: { select: { displayName: true } },
      },
    });
    const activities = await this.prisma.auditEvent.findMany({
      where: { actorType: { in: ['USER', 'PUBLIC'] }, action: { notIn: ['document.viewed', 'document.downloaded'] } },
      orderBy: { id: 'desc' },
      take: 10,
      include: { actor: { select: { displayName: true } } },
    });
    const refIds = activities.filter((a) => a.entityType === 'submission' && a.entityId).map((a) => a.entityId!);
    const refs = new Map((await this.prisma.submission.findMany({ where: { id: { in: refIds } }, select: { id: true, reference: true } })).map((s) => [s.id, s.reference] as const));
    const stale = await this.prisma.submission.count({
      where: { status: { in: ['NEW', 'UNDER_REVIEW', 'CONTACTED'] }, lastActivityAt: { lt: new Date(Date.now() - 365 * 86400_000) } },
    });
    return {
      period,
      kpis: {
        total,
        new: c('NEW'),
        underReview: c('UNDER_REVIEW'),
        contacted: c('CONTACTED'),
        accepted: c('ACCEPTED'),
        rejected: c('REJECTED'),
        completed: c('COMPLETED'),
        withdrawn: c('WITHDRAWN'),
        followUpsDue: followUps,
        staleOpen: stale,
      },
      openByCategory: openByCat
        .map((g) => ({ ...cats.find((x) => x.id === g.categoryId)!, count: g._count._all }))
        .sort((a, b) => b.count - a.count),
      recent: recent.map((s) => ({
        id: s.id,
        reference: s.reference,
        fullName: s.person.fullName,
        category: s.category,
        status: s.status,
        assignedAdmin: s.assignedAdmin?.displayName ?? null,
        submittedAt: s.submittedAt,
      })),
      activities: activities.map((a) => ({
        id: a.id.toString(),
        action: a.action,
        by: a.actor?.displayName ?? (a.actorType === 'PUBLIC' ? null : 'SYSTEM'),
        at: a.occurredAt,
        entityType: a.entityType,
        entityId: a.entityId,
        reference: a.entityId ? refs.get(a.entityId) ?? null : null,
        after: a.after,
      })),
    };
  }
}
