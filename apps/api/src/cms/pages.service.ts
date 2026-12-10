import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import sharp from 'sharp';
import { fromBuffer } from 'file-type';
import { siteSettingsSchema, type SiteSettings } from '@aube/shared';
import { env } from '../core/config';
import { AuditService, type Actor } from '../core/audit.service';
import { Problem, parse, problems } from '../core/errors';
import { PrismaService } from '../core/prisma.service';
import { sha256 } from '../core/util';
import { StorageService } from '../infrastructure/storage.service';
import { ReferenceService } from '../reference/reference.service';
import { ReleaseService } from './release.service';
import { priceWarnings, sanitizePuckData, type SanitizeContext } from './sanitize';
import { displayFilename } from '../uploads/file-check';

const LOCK_IDLE_MS = 30 * 60_000;
const SYSTEM_SLUGS = ['home', 'about', 'services', 'how-it-works', 'join', 'faq', 'contact', 'privacy', 'legal'];

@Injectable()
export class PagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly releases: ReleaseService,
    private readonly storage: StorageService,
    private readonly refs: ReferenceService,
  ) {}

  private async ctx(): Promise<SanitizeContext> {
    const [media, cats, pages, ref] = await Promise.all([
      this.prisma.mediaAsset.findMany({ where: { deletedAt: null }, select: { id: true } }),
      this.prisma.category.findMany({ select: { code: true } }),
      this.prisma.page.findMany({ select: { slug: true } }),
      this.refs.all(),
    ]);
    return {
      mediaIds: new Set(media.map((m) => m.id)),
      categoryCodes: new Set(cats.map((c) => c.code)),
      pageSlugs: new Set(pages.map((p) => p.slug)),
      serviceCodes: new Set(ref.services.map((s) => s.code)),
    };
  }

  async list() {
    const pages = await this.prisma.page.findMany({
      orderBy: [{ pageKind: 'desc' }, { slug: 'asc' }],
      include: { drafts: { select: { language: true, updatedAt: true, seoTitle: true } }, versions: { orderBy: { versionNo: 'desc' }, take: 1, select: { versionNo: true, createdAt: true, renderStatus: true } } },
    });
    const users = new Map((await this.prisma.user.findMany({ select: { id: true, displayName: true } })).map((u) => [u.id, u.displayName] as const));
    return pages.map((p) => ({
      id: p.id,
      slug: p.slug,
      pageKind: p.pageKind,
      languages: p.languages,
      status: p.status,
      rowVersion: p.rowVersion,
      titleAr: p.drafts.find((d) => d.language === 'AR')?.seoTitle ?? '',
      titleFr: p.drafts.find((d) => d.language === 'FR')?.seoTitle ?? '',
      updatedAt: p.updatedAt,
      lastVersion: p.versions[0] ?? null,
      lock: p.lockedByUserId ? { by: users.get(p.lockedByUserId) ?? '?', userId: p.lockedByUserId, at: p.lockedAt } : null,
    }));
  }

  async get(id: string) {
    const p = await this.prisma.page.findUnique({
      where: { id },
      include: { drafts: true, versions: { orderBy: { versionNo: 'desc' }, take: 30, select: { id: true, versionNo: true, createdAt: true, renderStatus: true, renderError: true, activatedAt: true, createdByUserId: true, unpublish: true } } },
    });
    if (!p) throw problems.notFound();
    const users = new Map((await this.prisma.user.findMany({ select: { id: true, displayName: true } })).map((u) => [u.id, u.displayName] as const));
    return {
      ...p,
      lock: p.lockedByUserId ? { by: users.get(p.lockedByUserId) ?? '?', userId: p.lockedByUserId, at: p.lockedAt } : null,
      versions: p.versions.map((v) => ({ ...v, createdBy: v.createdByUserId ? users.get(v.createdByUserId) ?? null : null })),
    };
  }

  async create(b: { slug: string; languages: string; titleAr: string; titleFr: string }, actor: Actor) {
    if (SYSTEM_SLUGS.includes(b.slug) || ['apply', 'assets', 'media', 'admin', 'api', '404', 'maintenance', 'preview'].includes(b.slug))
      throw problems.validation([{ key: 'slug', message: 'reserved' }]);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const p = await tx.page.create({ data: { slug: b.slug, pageKind: 'CUSTOM', languages: b.languages, status: 'DRAFT' } });
        for (const lang of ['AR', 'FR'] as const) {
          const title = lang === 'AR' ? b.titleAr : b.titleFr;
          await tx.pageDraft.create({
            data: {
              pageId: p.id,
              language: lang,
              puckData: { content: [{ type: 'Hero', props: { id: `Hero-${randomUUID().slice(0, 8)}`, eyebrow: '', title: title || b.slug, subtitle: '', primary: { kind: 'none', value: '', label: '' }, secondary: { kind: 'none', value: '', label: '' }, imageId: '', showPhoneMockup: false, background: 'mist' } }], root: { props: { title } } },
              seoTitle: title,
              updatedByUserId: actor.userId,
            },
          });
        }
        await this.audit.record(tx, actor, 'page.created', 'page', p.id, null, { slug: b.slug });
        return { id: p.id };
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw new Problem(409, 'CONFLICT', 'slug exists');
      throw e;
    }
  }

  private assertLock(p: { lockedByUserId: string | null; lockedAt: Date | null }, actor: Actor) {
    if (p.lockedByUserId && p.lockedByUserId !== actor.userId && p.lockedAt && Date.now() - p.lockedAt.getTime() < LOCK_IDLE_MS) throw new Problem(423, 'PAGE_LOCKED');
  }

  async lock(id: string, force: boolean, actor: Actor) {
    const p = await this.prisma.page.findUnique({ where: { id } });
    if (!p) throw problems.notFound();
    if (p.lockedByUserId && p.lockedByUserId !== actor.userId) {
      const idle = !p.lockedAt || Date.now() - p.lockedAt.getTime() >= LOCK_IDLE_MS;
      if (!(force && idle)) throw new Problem(423, 'PAGE_LOCKED');
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.page.update({ where: { id }, data: { lockedByUserId: actor.userId, lockedAt: new Date() } });
      if (p.lockedByUserId && p.lockedByUserId !== actor.userId) await this.audit.record(tx, actor, 'page.lock_taken_over', 'page', id, { lockedBy: p.lockedByUserId }, { lockedBy: actor.userId });
    });
    return { lockedAt: new Date() };
  }

  async unlock(id: string, actor: Actor) {
    await this.prisma.page.updateMany({ where: { id, lockedByUserId: actor.userId }, data: { lockedByUserId: null, lockedAt: null } });
    return { ok: true };
  }

  async saveDraft(id: string, lang: 'AR' | 'FR', b: { puckData: { content: unknown[]; root: unknown }; seoTitle: string; seoDescription: string; rowVersion: number }, actor: Actor) {
    const p = await this.prisma.page.findUnique({ where: { id } });
    if (!p) throw problems.notFound();
    this.assertLock(p, actor);
    const clean = sanitizePuckData(b.puckData, await this.ctx());
    const seoTitle = b.seoTitle.replace(/<[^>]*>/g, '').slice(0, 120);
    const seoDescription = b.seoDescription.replace(/<[^>]*>/g, '').slice(0, 300);
    await this.prisma.$transaction(async (tx) => {
      const r = await tx.page.updateMany({ where: { id, rowVersion: b.rowVersion }, data: { rowVersion: { increment: 1 }, lockedByUserId: actor.userId, lockedAt: new Date() } });
      if (r.count !== 1) throw problems.conflict();
      await tx.pageDraft.upsert({
        where: { pageId_language: { pageId: id, language: lang } },
        update: { puckData: clean as unknown as Prisma.InputJsonValue, seoTitle, seoDescription, updatedByUserId: actor.userId },
        create: { pageId: id, language: lang, puckData: clean as unknown as Prisma.InputJsonValue, seoTitle, seoDescription, updatedByUserId: actor.userId },
      });
      await this.audit.record(tx, actor, 'page.draft_saved', 'page', id, null, { language: lang, blocks: clean.content.length });
    });
    return { rowVersion: p.rowVersion + 1, data: clean, priceWarning: !env.FEATURE_SHOW_PRICES && priceWarnings(clean) };
  }

  previewToken(id: string) {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const payload = `${id}.${exp}`;
    const sig = createHmac('sha256', env.PREVIEW_TOKEN_SECRET).update(payload).digest('base64url');
    return { token: `${Buffer.from(payload).toString('base64url')}.${sig}`, expiresAt: new Date(exp * 1000) };
  }

  verifyPreviewToken(token: string): string {
    const [p64, sig] = token.split('.');
    if (!p64 || !sig) throw problems.notFound();
    const payload = Buffer.from(p64, 'base64url').toString();
    const expected = createHmac('sha256', env.PREVIEW_TOKEN_SECRET).update(payload).digest('base64url');
    if (expected.length !== sig.length || !timingSafeEqual(Buffer.from(expected), Buffer.from(sig))) throw problems.notFound();
    const [id, exp] = payload.split('.');
    if (Number(exp) * 1000 < Date.now()) throw problems.notFound();
    return id;
  }

  /** Publish = immutable version + site release; the live page changes only after a successful render (D-43). */
  async publish(id: string, actor: Actor) {
    const p = await this.prisma.page.findUnique({ where: { id }, include: { drafts: true } });
    if (!p) throw problems.notFound();
    this.assertLock(p, actor);
    const need = p.languages === 'AR_ONLY' ? ['AR'] : p.languages === 'FR_ONLY' ? ['FR'] : ['AR', 'FR'];
    const data: Record<string, unknown> = {};
    for (const l of need) {
      const d = p.drafts.find((x) => x.language === l);
      const content = (d?.puckData as { content?: unknown[] } | undefined)?.content ?? [];
      if (!d || content.length === 0 || !d.seoTitle.trim()) throw problems.unprocessable('VALIDATION_FAILED', `${l} document incomplete (content and SEO title required)`);
      data[l] = { data: d.puckData, seoTitle: d.seoTitle, seoDescription: d.seoDescription };
    }
    const version = await this.prisma.$transaction(async (tx) => {
      const last = await tx.pageVersion.aggregate({ where: { pageId: id }, _max: { versionNo: true } });
      const v = await tx.pageVersion.create({ data: { pageId: id, versionNo: (last._max.versionNo ?? 0) + 1, data: data as Prisma.InputJsonValue, createdByUserId: actor.userId } });
      await tx.page.update({ where: { id }, data: { status: 'PUBLISHED', rowVersion: { increment: 1 } } });
      await this.audit.record(tx, actor, 'page.published', 'page', id, { versionId: p.publishedVersionId }, { versionId: v.id, versionNo: v.versionNo });
      return v;
    });
    const release = await this.releases.requestSiteRelease(`page.published:${p.slug}`, actor.userId ?? null, version.id);
    return { versionId: version.id, versionNo: version.versionNo, releaseId: release.id };
  }

  async retryRender(id: string, versionId: string, actor: Actor) {
    const v = await this.prisma.pageVersion.findFirst({ where: { id: versionId, pageId: id } });
    if (!v || v.renderStatus !== 'FAILED') throw problems.notFound();
    await this.prisma.$transaction(async (tx) => {
      await tx.pageVersion.update({ where: { id: versionId }, data: { renderStatus: 'PENDING', renderError: null } });
      await this.audit.record(tx, actor, 'page.render_retried', 'page', id, null, { versionId });
    });
    return this.releases.requestSiteRelease('page.retry', actor.userId ?? null, versionId);
  }

  async unpublish(id: string, actor: Actor) {
    const p = await this.prisma.page.findUnique({ where: { id } });
    if (!p) throw problems.notFound();
    if (p.pageKind === 'SYSTEM') throw problems.unprocessable('CONFLICT', 'system pages cannot be unpublished');
    await this.prisma.$transaction(async (tx) => {
      await tx.page.update({ where: { id }, data: { status: 'UNPUBLISHED', rowVersion: { increment: 1 } } });
      await this.audit.record(tx, actor, 'page.unpublished', 'page', id, { status: p.status }, { status: 'UNPUBLISHED' });
    });
    return this.releases.requestSiteRelease(`page.unpublished:${p.slug}`, actor.userId ?? null);
  }

  async restore(id: string, versionId: string, actor: Actor) {
    const v = await this.prisma.pageVersion.findFirst({ where: { id: versionId, pageId: id } });
    if (!v) throw problems.notFound();
    const p = await this.prisma.page.findUniqueOrThrow({ where: { id } });
    this.assertLock(p, actor);
    const data = v.data as Record<string, { data: unknown; seoTitle: string; seoDescription: string }>;
    await this.prisma.$transaction(async (tx) => {
      for (const [lang, d] of Object.entries(data)) {
        await tx.pageDraft.upsert({
          where: { pageId_language: { pageId: id, language: lang } },
          update: { puckData: d.data as Prisma.InputJsonValue, seoTitle: d.seoTitle, seoDescription: d.seoDescription, updatedByUserId: actor.userId },
          create: { pageId: id, language: lang, puckData: d.data as Prisma.InputJsonValue, seoTitle: d.seoTitle, seoDescription: d.seoDescription, updatedByUserId: actor.userId },
        });
      }
      await tx.page.update({ where: { id }, data: { rowVersion: { increment: 1 } } });
      await this.audit.record(tx, actor, 'page.version_restored', 'page', id, null, { versionId, versionNo: v.versionNo });
    });
    return { ok: true };
  }

  async remove(id: string, actor: Actor) {
    const p = await this.prisma.page.findUnique({ where: { id }, include: { versions: { select: { id: true }, take: 1 } } });
    if (!p) throw problems.notFound();
    if (p.pageKind !== 'CUSTOM' || p.status === 'PUBLISHED' || p.publishedVersionId || p.versions.length)
      throw problems.unprocessable('CONFLICT', 'only never-published custom pages can be deleted (unpublish it instead)');
    await this.prisma.$transaction(async (tx) => {
      await tx.pageDraft.deleteMany({ where: { pageId: id } });
      await tx.page.delete({ where: { id } });
      await this.audit.record(tx, actor, 'page.deleted', 'page', id, { slug: p.slug }, null);
    });
    return { ok: true };
  }

  // ---------------------------------------------------------------- media library (CMS-05)

  async listMedia() {
    const rows = await this.prisma.mediaAsset.findMany({ where: { deletedAt: null }, orderBy: { createdAt: 'desc' } });
    const usage = await this.mediaUsage();
    return rows.map((m) => ({ ...m, url: `/media/${m.storageKey.replace(/^media\//, '')}`, usedIn: usage.get(m.id) ?? [] }));
  }

  private async mediaUsage(): Promise<Map<string, string[]>> {
    const out = new Map<string, string[]>();
    const pages = await this.prisma.page.findMany({ include: { publishedVersion: { select: { data: true } }, drafts: { select: { puckData: true } } } });
    const settings = await this.prisma.siteSettingsVersion.findFirst({ orderBy: { versionNo: 'desc' } });
    for (const p of pages) {
      const json = JSON.stringify([p.publishedVersion?.data ?? null, ...p.drafts.map((d) => d.puckData)]);
      for (const m of json.matchAll(/"(?:imageId|seoImageMediaId)":"([0-9a-f-]{36})"/g)) out.set(m[1], [...new Set([...(out.get(m[1]) ?? []), p.slug])]);
    }
    const sid = (settings?.data as { seoImageMediaId?: string } | undefined)?.seoImageMediaId;
    if (sid) out.set(sid, [...(out.get(sid) ?? []), 'site-settings']);
    return out;
  }

  async uploadMedia(file: Express.Multer.File | undefined, altAr: string, altFr: string, actor: Actor) {
    if (!altAr?.trim() || !altFr?.trim()) throw problems.validation([{ key: 'alt', message: 'required' }]);
    if (!file || file.size > env.MEDIA_MAX_FILE_MB * 1024 * 1024) throw new Problem(400, 'UPLOAD_REJECTED');
    const ft = await fromBuffer(file.buffer);
    if (!ft || !['image/jpeg', 'image/png', 'image/webp'].includes(ft.mime)) throw new Problem(400, 'UPLOAD_REJECTED');
    let out: { data: Buffer; info: sharp.OutputInfo };
    try {
      // re-encode to WebP, strip metadata, standard max width
      out = await sharp(file.buffer, { failOn: 'error' }).rotate().resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
    } catch {
      throw new Problem(400, 'UPLOAD_REJECTED');
    }
    const name = `${randomUUID()}.webp`;
    await this.storage.put(this.storage.mediaBucket, `media/${name}`, out.data, 'image/webp');
    return this.prisma.$transaction(async (tx) => {
      const m = await tx.mediaAsset.create({
        data: {
          storageKey: `media/${name}`,
          originalFilename: displayFilename(Buffer.from(file.originalname, 'latin1').toString('utf8')),
          mime: 'image/webp',
          width: out.info.width,
          height: out.info.height,
          sizeBytes: out.data.length,
          altAr: altAr.trim().slice(0, 200),
          altFr: altFr.trim().slice(0, 200),
          uploadedByUserId: actor.userId,
        },
      });
      await this.audit.record(tx, actor, 'media.uploaded', 'media', m.id, null, { sha256: sha256(out.data) });
      return { ...m, url: `/media/${name}` };
    });
  }

  async updateMedia(id: string, altAr: string, altFr: string, actor: Actor) {
    if (!altAr?.trim() || !altFr?.trim()) throw problems.validation([{ key: 'alt', message: 'required' }]);
    await this.prisma.$transaction(async (tx) => {
      await tx.mediaAsset.update({ where: { id }, data: { altAr: altAr.trim().slice(0, 200), altFr: altFr.trim().slice(0, 200) } });
      await this.audit.record(tx, actor, 'media.updated', 'media', id, null, { fields: ['alt'] });
    });
    return { ok: true };
  }

  async deleteMedia(id: string, actor: Actor) {
    const usage = (await this.mediaUsage()).get(id) ?? [];
    if (usage.length) throw problems.unprocessable('CONFLICT', `used by: ${usage.join(', ')}`);
    await this.prisma.$transaction(async (tx) => {
      await tx.mediaAsset.update({ where: { id }, data: { deletedAt: new Date() } });
      await this.audit.record(tx, actor, 'media.deleted', 'media', id, null, null);
    });
    return { ok: true };
  }

  // ---------------------------------------------------------------- site settings (CMS-06, D-61)

  async getSettings() {
    const [latest, manifest] = await Promise.all([this.prisma.siteSettingsVersion.findFirst({ orderBy: { versionNo: 'desc' } }), this.releases.readActiveManifest()]);
    const active = manifest?.siteSettingsVersionId ? await this.prisma.siteSettingsVersion.findUnique({ where: { id: manifest.siteSettingsVersionId } }) : null;
    return {
      active: active ? { id: active.id, versionNo: active.versionNo, data: active.data, publishedAt: active.publishedAt } : null,
      latest: latest ? { id: latest.id, versionNo: latest.versionNo, data: latest.data, publishedAt: latest.publishedAt } : null,
      newerThanActive: !!latest && (!active || latest.versionNo > active.versionNo),
    };
  }

  async saveSettings(raw: unknown, actor: Actor) {
    const data: SiteSettings = parse(siteSettingsSchema, raw);
    const strip = (s: string) => s.replace(/<[^>]*>/g, '');
    data.contacts.addressAr = strip(data.contacts.addressAr);
    data.contacts.addressFr = strip(data.contacts.addressFr);
    const v = await this.prisma.$transaction(async (tx) => {
      const last = await tx.siteSettingsVersion.aggregate({ _max: { versionNo: true } });
      const v = await tx.siteSettingsVersion.create({ data: { versionNo: (last._max.versionNo ?? 0) + 1, data: data as unknown as Prisma.InputJsonValue, publishedByUserId: actor.userId } });
      await this.audit.record(tx, actor, 'site_settings.published', 'site_settings', v.id, null, { versionNo: v.versionNo, maintenanceMode: data.maintenanceMode });
      return v;
    });
    const release = await this.releases.requestSiteRelease('site_settings', actor.userId ?? null);
    return { versionId: v.id, versionNo: v.versionNo, releaseId: release.id };
  }

  async publishPrivacyNotice(contentAr: string, contentFr: string, actor: Actor) {
    if (!contentAr?.trim() || !contentFr?.trim()) throw problems.validation([{ key: 'content', message: 'required' }]);
    const strip = (s: string) => s.replace(/<[^>]*>/g, '').slice(0, 50_000);
    const v = await this.prisma.$transaction(async (tx) => {
      const last = await tx.privacyNoticeVersion.aggregate({ _max: { version: true } });
      const ar = strip(contentAr);
      const fr = strip(contentFr);
      const v = await tx.privacyNoticeVersion.create({ data: { version: (last._max.version ?? 0) + 1, contentAr: ar, contentFr: fr, sha256: sha256(ar + '\n' + fr) } });
      await this.audit.record(tx, actor, 'privacy_notice.published', 'privacy_notice', v.id, null, { version: v.version });
      return v;
    });
    await this.releases.requestSiteRelease('privacy_notice', actor.userId ?? null);
    return { id: v.id, version: v.version };
  }
}
