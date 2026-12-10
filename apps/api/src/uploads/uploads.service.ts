import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { env } from '../core/config';
import { Problem, problems } from '../core/errors';
import { PrismaService } from '../core/prisma.service';
import { rateLimit } from '../core/rate-limit';
import { randomToken, sha256 } from '../core/util';
import { FormAccessService } from '../forms/form-access.service';
import { StorageService } from '../infrastructure/storage.service';
import { displayFilename, inspectDocument } from './file-check';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Temporary upload tokens bound to form session, category, form version and slot (D-47, D-62). */
@Injectable()
export class UploadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly forms: FormAccessService,
    private readonly storage: StorageService,
  ) {}

  async create(input: { session: string | undefined; categoryCode: string; slotKey: string; file?: Express.Multer.File; ipHash: string | null }) {
    if (!input.session || !UUID.test(input.session)) throw problems.validation([{ key: 'X-Form-Session', message: 'required' }]);
    rateLimit(`upload:${input.ipHash}`, env.RATE_LIMIT_UPLOADS_PER_HOUR, 3600_000);
    const { category, version, definition } = await this.forms.publishedByCode(input.categoryCode);
    const slot = definition.fields.find((f) => f.key === input.slotKey && f.type === 'file_upload' && !f.retired);
    if (!slot) throw problems.validation([{ key: 'uploadSlotKey', message: 'invalid_slot' }]);
    const f = input.file;
    if (!f || f.size === 0 || f.size > env.UPLOAD_MAX_FILE_MB * 1024 * 1024) throw new Problem(400, 'UPLOAD_REJECTED');
    const checked = await inspectDocument(f.buffer);
    if (!checked) throw new Problem(400, 'UPLOAD_REJECTED');

    const sessionHash = sha256(input.session.toLowerCase());
    const active = await this.prisma.uploadToken.count({ where: { formSessionHash: sessionHash, consumedAt: null, expiresAt: { gt: new Date() } } });
    if (active >= env.UPLOAD_MAX_FILES + 3) throw new Problem(400, 'UPLOAD_REJECTED', 'too many files');

    const storageKey = `documents/${randomUUID()}`;
    await this.storage.put(this.storage.privateBucket, storageKey, checked.data, checked.mime);
    const token = randomToken();
    const filename = displayFilename(Buffer.from(f.originalname, 'latin1').toString('utf8'));
    await this.prisma.uploadToken.create({
      data: {
        tokenHash: sha256(token),
        formSessionHash: sessionHash,
        categoryId: category.id,
        formVersionId: version.id,
        uploadSlotKey: slot.key,
        storageKey,
        originalFilename: filename,
        mimeDetected: checked.mime,
        sizeBytes: checked.data.length,
        sha256: sha256(checked.data),
        createdIpHash: input.ipHash,
        expiresAt: new Date(Date.now() + env.UPLOAD_TOKEN_TTL_HOURS * 3600_000),
      },
    });
    return { uploadToken: token, filename, size: checked.data.length, scanStatus: 'PENDING_SCAN' as const };
  }

  async remove(session: string | undefined, token: string) {
    if (!session || !UUID.test(session)) throw problems.validation([{ key: 'X-Form-Session', message: 'required' }]);
    const row = await this.prisma.uploadToken.findUnique({ where: { tokenHash: sha256(token) } });
    if (!row || row.formSessionHash !== sha256(session.toLowerCase()) || row.consumedAt) throw new Problem(400, 'UPLOAD_TOKEN_INVALID');
    await this.prisma.uploadToken.delete({ where: { id: row.id } });
    await this.storage.delete(this.storage.privateBucket, row.storageKey).catch(() => undefined);
  }
}
