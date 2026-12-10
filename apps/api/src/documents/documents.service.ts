import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Response } from 'express';
import { env } from '../core/config';
import { AuditService, type Actor } from '../core/audit.service';
import { Problem, problems } from '../core/errors';
import { PrismaService } from '../core/prisma.service';
import { sha256 } from '../core/util';
import { JobsService, QUEUES } from '../infrastructure/jobs.service';
import { StorageService } from '../infrastructure/storage.service';
import { displayFilename, inspectDocument } from '../uploads/file-check';

const INLINE_OK = ['application/pdf', 'image/jpeg', 'image/png'];

@Injectable()
export class DocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly audit: AuditService,
    private readonly jobs: JobsService,
  ) {}

  /** Admin upload on behalf of the applicant (ADM-10): always a new document, never a replacement. */
  async adminUpload(submissionId: string, file: Express.Multer.File | undefined, documentType: string, source: string, actor: Actor) {
    const s = await this.prisma.submission.findUnique({ where: { id: submissionId } });
    if (!s) throw problems.notFound();
    if (!file || file.size === 0 || file.size > env.UPLOAD_MAX_FILE_MB * 1024 * 1024) throw new Problem(400, 'UPLOAD_REJECTED');
    const checked = await inspectDocument(file.buffer);
    if (!checked) throw new Problem(400, 'UPLOAD_REJECTED');
    const storageKey = `documents/${randomUUID()}`;
    await this.storage.put(this.storage.privateBucket, storageKey, checked.data, checked.mime);
    const versionId = await this.prisma.$transaction(async (tx) => {
      const doc = await tx.document.create({ data: { documentTypeCode: documentType } });
      const v = await tx.documentVersion.create({
        data: {
          documentId: doc.id,
          versionNo: 1,
          storageKey,
          originalFilename: displayFilename(Buffer.from(file.originalname, 'latin1').toString('utf8')),
          mimeDetected: checked.mime,
          sizeBytes: checked.data.length,
          sha256: sha256(checked.data),
          source,
          uploadedByUserId: actor.userId,
        },
      });
      await tx.document.update({ where: { id: doc.id }, data: { currentVersionId: v.id } });
      await tx.submissionDocument.create({ data: { submissionId, documentId: doc.id } });
      await tx.submission.update({ where: { id: submissionId }, data: { lastActivityAt: new Date() } });
      await this.audit.record(tx, actor, 'document.uploaded', 'document', doc.id, null, { submissionId, documentType, source, versionId: v.id });
      return v.id;
    });
    await this.jobs.send(QUEUES.scan, { documentVersionId: versionId });
    return { documentVersionId: versionId, scanStatus: 'PENDING_SCAN' };
  }

  /** Streams the file after authorization and scan check; every access is logged (ADM-11). */
  async stream(documentId: string, versionId: string, disposition: string | undefined, actor: Actor, res: Response) {
    const v = await this.prisma.documentVersion.findFirst({
      where: { id: versionId, documentId },
      include: { document: { include: { submissions: { select: { submissionId: true } } } } },
    });
    if (!v) throw problems.notFound();
    if (v.scanStatus !== 'CLEAN' || v.objectDeletedAt) throw new Problem(423, 'DOCUMENT_NOT_AVAILABLE');
    const inline = disposition === 'inline' && INLINE_OK.includes(v.mimeDetected);
    await this.prisma.$transaction(async (tx) => {
      await tx.documentAccessLog.create({ data: { documentVersionId: v.id, userId: actor.userId!, action: inline ? 'VIEW' : 'DOWNLOAD', requestId: actor.requestId } });
      await this.audit.record(tx, actor, inline ? 'document.viewed' : 'document.downloaded', 'document', documentId, null, {
        versionId: v.id,
        submissionId: v.document.submissions[0]?.submissionId ?? null,
      });
    });
    const { stream, length } = await this.storage.getStream(this.storage.privateBucket, v.storageKey);
    const ascii = v.originalFilename.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '');
    res.setHeader('Content-Type', v.mimeDetected);
    if (length) res.setHeader('Content-Length', String(length));
    res.setHeader('Content-Disposition', `${inline ? 'inline' : 'attachment'}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(v.originalFilename)}`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self' blob: data:; style-src 'unsafe-inline'; sandbox");
    stream.pipe(res);
  }

  async rescan(documentId: string, versionId: string, actor: Actor) {
    const v = await this.prisma.documentVersion.findFirst({ where: { id: versionId, documentId } });
    if (!v) throw problems.notFound();
    if (v.scanStatus !== 'SCAN_ERROR') throw problems.unprocessable('CONFLICT', 'rescan only from SCAN_ERROR');
    await this.prisma.$transaction(async (tx) => {
      await tx.documentVersion.update({ where: { id: v.id }, data: { scanStatus: 'PENDING_SCAN', scanAttempts: 0, scanLastError: null } });
      await this.audit.record(tx, actor, 'document.rescan_requested', 'document', documentId, { scanStatus: 'SCAN_ERROR' }, { scanStatus: 'PENDING_SCAN', versionId });
    });
    await this.jobs.send(QUEUES.scan, { documentVersionId: v.id });
    return { scanStatus: 'PENDING_SCAN' };
  }
}
