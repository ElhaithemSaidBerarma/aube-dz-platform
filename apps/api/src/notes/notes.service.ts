import { Injectable } from '@nestjs/common';
import { AuditService, type Actor } from '../core/audit.service';
import { problems } from '../core/errors';
import { PrismaService } from '../core/prisma.service';

type NoteInput = { body: string; contactChannel?: string; contactDirection?: string; occurredAt?: string };

/** Internal notes and contact notes; edits append a version (note_versions is append-only). */
@Injectable()
export class NotesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(submissionId: string, kind?: string) {
    const notes = await this.prisma.note.findMany({
      where: { submissionId, ...(kind ? { kind } : {}) },
      orderBy: { createdAt: 'desc' },
      include: {
        createdBy: { select: { displayName: true } },
        versions: { orderBy: { versionNo: 'desc' }, include: { author: { select: { displayName: true } } } },
      },
    });
    return notes.map((n) => ({
      id: n.id,
      kind: n.kind,
      rowVersion: n.rowVersion,
      createdAt: n.createdAt,
      createdBy: n.createdBy.displayName,
      current: n.versions.find((v) => v.versionNo === n.currentVersionNo) ?? n.versions[0],
      versions: n.versions.map((v) => ({
        versionNo: v.versionNo,
        body: v.body,
        contactChannel: v.contactChannel,
        contactDirection: v.contactDirection,
        occurredAt: v.occurredAt,
        author: v.author.displayName,
        createdAt: v.createdAt,
      })),
    }));
  }

  async create(submissionId: string, b: NoteInput & { kind: 'NOTE' | 'CONTACT' }, actor: Actor) {
    return this.prisma.$transaction(async (tx) => {
      const s = await tx.submission.findUnique({ where: { id: submissionId } });
      if (!s) throw problems.notFound();
      const note = await tx.note.create({ data: { submissionId, kind: b.kind, createdByUserId: actor.userId!, currentVersionNo: 1 } });
      await tx.noteVersion.create({
        data: {
          noteId: note.id,
          versionNo: 1,
          body: b.body,
          contactChannel: b.kind === 'CONTACT' ? b.contactChannel : null,
          contactDirection: b.kind === 'CONTACT' ? b.contactDirection : null,
          occurredAt: b.kind === 'CONTACT' && b.occurredAt ? new Date(b.occurredAt) : null,
          authorUserId: actor.userId!,
        },
      });
      await tx.submission.update({ where: { id: submissionId }, data: { lastActivityAt: new Date() } });
      await this.audit.record(tx, actor, b.kind === 'CONTACT' ? 'note.contact_added' : 'note.added', 'note', note.id, null, {
        submissionId,
        kind: b.kind,
        channel: b.kind === 'CONTACT' ? b.contactChannel : null,
      });
      return { id: note.id };
    });
  }

  async addVersion(noteId: string, b: NoteInput & { rowVersion: number }, actor: Actor) {
    return this.prisma.$transaction(async (tx) => {
      const note = await tx.note.findUnique({ where: { id: noteId }, include: { versions: { orderBy: { versionNo: 'desc' }, take: 1 } } });
      if (!note) throw problems.notFound();
      const prev = note.versions[0];
      const next = note.currentVersionNo + 1;
      const r = await tx.note.updateMany({ where: { id: noteId, rowVersion: b.rowVersion }, data: { currentVersionNo: next, rowVersion: { increment: 1 } } });
      if (r.count !== 1) throw problems.conflict();
      const isContact = note.kind === 'CONTACT';
      await tx.noteVersion.create({
        data: {
          noteId,
          versionNo: next,
          body: b.body,
          contactChannel: isContact ? (b.contactChannel ?? prev.contactChannel) : null,
          contactDirection: isContact ? (b.contactDirection ?? prev.contactDirection) : null,
          occurredAt: isContact ? (b.occurredAt ? new Date(b.occurredAt) : prev.occurredAt) : null,
          authorUserId: actor.userId!,
        },
      });
      await this.audit.record(tx, actor, 'note.edited', 'note', noteId, { versionNo: note.currentVersionNo }, { versionNo: next, submissionId: note.submissionId });
      return { versionNo: next, rowVersion: note.rowVersion + 1 };
    });
  }
}
