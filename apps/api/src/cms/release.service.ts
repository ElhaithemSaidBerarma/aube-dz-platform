import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rename, rm, stat, symlink, unlink, writeFile, readlink, lstat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { SiteSettings } from '@aube/shared';
import { env, isFlagOn } from '../core/config';
import { AuditService, SYSTEM_ACTOR, type Actor } from '../core/audit.service';
import { Problem, problems } from '../core/errors';
import { logger } from '../core/logger';
import { PrismaService } from '../core/prisma.service';
import { JobsService, QUEUES } from '../infrastructure/jobs.service';
import { ReferenceService } from '../reference/reference.service';

type Lang = 'ar' | 'fr';
interface PageDoc {
  data: { content: unknown[]; root: { props?: { title?: string } } };
  seoTitle: string;
  seoDescription: string;
}
export interface RenderInput {
  kind: 'page' | 'apply' | '404' | 'maintenance' | 'preview';
  lang: Lang;
  path: string;
  page?: { slug: string; doc: PageDoc };
  category?: { code: string; nameAr: string; nameFr: string; descriptionAr: string; descriptionFr: string; icon: string };
  site: Record<string, unknown>;
  alternates: Partial<Record<Lang, string>>;
  publicUrl: string;
}
interface Renderer {
  renderDocument(input: RenderInput): string;
}
interface Manifest {
  releaseNo: number;
  createdAt: string;
  pages: Record<string, string>;
  siteSettingsVersionId: string | null;
  categories: string[];
  assetsHash: string;
  files: number;
}

const dynamicImport = new Function('p', 'return import(p)') as (p: string) => Promise<unknown>;

@Injectable()
export class ReleaseService {
  private renderer: Renderer | null = null;
  private rendererMtime = 0;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobsService,
    private readonly refs: ReferenceService,
    private readonly audit: AuditService,
  ) {}

  get root() {
    return env.PUBLIC_SITE_DIR;
  }
  get currentLink() {
    return join(this.root, 'current');
  }

  // ------------------------------------------------------------------ API side

  async requestSiteRelease(reason: string, userId: string | null, pageVersionId?: string) {
    for (let i = 0; i < 5; i++) {
      try {
        const last = await this.prisma.siteRelease.aggregate({ _max: { releaseNo: true } });
        const r = await this.prisma.siteRelease.create({ data: { releaseNo: (last._max.releaseNo ?? 0) + 1, reason, status: 'BUILDING', createdByUserId: userId } });
        await this.jobs.send(QUEUES.release, { releaseId: r.id, pageVersionId: pageVersionId ?? null });
        return r;
      } catch (e) {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') continue;
        throw e;
      }
    }
    throw new Problem(500, 'INTERNAL_ERROR');
  }

  async list() {
    const rows = await this.prisma.siteRelease.findMany({ orderBy: { releaseNo: 'desc' }, take: 20 });
    const onDisk = new Set(existsSync(join(this.root, 'releases')) ? await readdir(join(this.root, 'releases')) : []);
    return rows.map((r) => ({ ...r, onDisk: onDisk.has(String(r.releaseNo)) }));
  }

  async status() {
    const [active, latest] = await Promise.all([
      this.prisma.siteRelease.findFirst({ where: { status: 'ACTIVE' } }),
      this.prisma.siteRelease.findFirst({ orderBy: { releaseNo: 'desc' } }),
    ]);
    return { active, latest };
  }

  /** One-click rollback = switch the pointer to an older release still on disk. */
  async activate(releaseId: string, actor: Actor) {
    const r = await this.prisma.siteRelease.findUnique({ where: { id: releaseId } });
    if (!r) throw problems.notFound();
    const dir = join(this.root, 'releases', String(r.releaseNo));
    if (!existsSync(join(dir, 'manifest.json'))) throw problems.unprocessable('CONFLICT', 'release not on disk');
    await this.switchPointer(r.releaseNo);
    await this.reconcile(actor);
    return { active: r.releaseNo };
  }

  // ------------------------------------------------------------------ renderer

  private async loadRenderer(): Promise<Renderer> {
    const entry = join(env.RENDERER_DIR, 'server', 'entry-server.js');
    if (!existsSync(entry)) throw new Error(`renderer not built: ${entry} (run pnpm build:public)`);
    const m = (await stat(entry)).mtimeMs;
    if (!this.renderer || m !== this.rendererMtime) {
      const mod = (await dynamicImport(pathToFileURL(entry).href + `?t=${m}`)) as Renderer;
      this.renderer = mod;
      this.rendererMtime = m;
    }
    return this.renderer;
  }

  /** Data shared by every page of a release (also used by previews). */
  async siteData(settingsData: SiteSettings, lang: Lang) {
    const ref = await this.refs.all();
    const cats = await this.prisma.category.findMany({ where: { form: { status: 'PUBLISHED', visibleOnJoin: true } }, include: { form: true } });
    const categories = cats
      .filter((c) => isFlagOn(c.publicationFlag))
      .sort((a, b) => a.form!.joinOrder - b.form!.joinOrder)
      .map((c) => ({ code: c.code, nameAr: c.nameAr, nameFr: c.nameFr, descriptionAr: c.descriptionAr, descriptionFr: c.descriptionFr, icon: c.icon }));
    const mediaRows = await this.prisma.mediaAsset.findMany({ where: { deletedAt: null } });
    const media = Object.fromEntries(mediaRows.map((m) => [m.id, { url: `/media/${m.storageKey.replace(/^media\//, '')}`, width: m.width, height: m.height, altAr: m.altAr, altFr: m.altFr }]));
    const pages = await this.prisma.page.findMany({ where: { status: 'PUBLISHED' }, select: { slug: true } });
    const notice = await this.prisma.privacyNoticeVersion.findFirst({ orderBy: { version: 'desc' } });
    return {
      privacyNotice: notice ? { version: notice.version, content: lang === 'ar' ? notice.contentAr : notice.contentFr, publishedAt: notice.publishedAt.toISOString() } : null,
      lang,
      settings: settingsData,
      services: ref.services.map((s) => ({ ...s, priceDzd: env.FEATURE_SHOW_PRICES ? s.priceDzd : null })),
      categories,
      media,
      flags: { showPrices: env.FEATURE_SHOW_PRICES, investorForm: env.FEATURE_INVESTOR_FORM },
      pageSlugs: pages.map((p) => p.slug),
    };
  }

  async renderPreview(pageId: string, lang: Lang): Promise<string> {
    const page = await this.prisma.page.findUnique({ where: { id: pageId }, include: { drafts: true } });
    if (!page) throw problems.notFound();
    const draft = page.drafts.find((d) => d.language === lang.toUpperCase());
    if (!draft) throw problems.notFound();
    const settings = await this.prisma.siteSettingsVersion.findFirst({ orderBy: { versionNo: 'desc' } });
    const renderer = await this.loadRenderer();
    return renderer.renderDocument({
      kind: 'preview',
      lang,
      path: `/${lang}/${page.slug}/`,
      page: { slug: page.slug, doc: { data: draft.puckData as unknown as PageDoc['data'], seoTitle: draft.seoTitle, seoDescription: draft.seoDescription } },
      site: await this.siteData(settings!.data as unknown as SiteSettings, lang),
      alternates: {},
      publicUrl: env.PUBLIC_SITE_URL,
    });
  }

  // ------------------------------------------------------------------ worker side

  /** Build a complete release directory, verify it, then switch the pointer (D-43, D-54, D-61). */
  async build(releaseId: string, triggeringPageVersionId: string | null) {
    const release = await this.prisma.siteRelease.findUnique({ where: { id: releaseId } });
    if (!release || release.status !== 'BUILDING') return;
    const dir = join(this.root, 'releases', String(release.releaseNo));
    try {
      const renderer = await this.loadRenderer();
      await rm(dir, { recursive: true, force: true });
      await mkdir(dir, { recursive: true });

      // Intended state: every PUBLISHED page with its newest non-failed version (+ the triggering one).
      const pages = await this.prisma.page.findMany({ where: { status: 'PUBLISHED' }, include: { versions: { orderBy: { versionNo: 'desc' } } } });
      const chosen: Array<{ page: (typeof pages)[number]; versionId: string; data: Record<string, PageDoc> }> = [];
      for (const p of pages) {
        const v = p.versions.find((x) => x.id === triggeringPageVersionId) ?? p.versions.find((x) => x.renderStatus !== 'FAILED' && !x.unpublish);
        if (v) chosen.push({ page: p, versionId: v.id, data: v.data as unknown as Record<string, PageDoc> });
      }
      const settingsVersion = await this.prisma.siteSettingsVersion.findFirst({ orderBy: { versionNo: 'desc' } });
      const settings = settingsVersion!.data as unknown as SiteSettings;
      const site: Record<Lang, Record<string, unknown>> = { ar: await this.siteData(settings, 'ar'), fr: await this.siteData(settings, 'fr') };
      const allCats = await this.prisma.category.findMany({ where: { form: { status: 'PUBLISHED' } } });
      const applyCats = allCats.filter((c) => isFlagOn(c.publicationFlag));

      let files = 0;
      const write = async (rel: string, html: string) => {
        if (!html || html.length < 200 || !/<title>[^<]+<\/title>/.test(html)) throw new Error(`invalid render for ${rel}`);
        const full = join(dir, rel);
        await mkdir(join(full, '..'), { recursive: true });
        await writeFile(full, html, 'utf8');
        files++;
      };
      const pathFor = (lang: Lang, slug: string) => (slug === 'home' ? `/${lang}/` : `/${lang}/${slug}/`);
      const maintenance = settings.maintenanceMode;

      for (const { page, data } of chosen) {
        const langs: Lang[] = page.languages === 'AR_ONLY' ? ['ar'] : page.languages === 'FR_ONLY' ? ['fr'] : ['ar', 'fr'];
        for (const lang of langs) {
          const doc = data[lang.toUpperCase()];
          if (!doc) throw new Error(`page ${page.slug} missing ${lang}`);
          const alternates = Object.fromEntries(langs.map((l) => [l, env.PUBLIC_SITE_URL + pathFor(l, page.slug)])) as Partial<Record<Lang, string>>;
          const html = renderer.renderDocument({
            kind: maintenance ? 'maintenance' : 'page',
            lang,
            path: pathFor(lang, page.slug),
            page: { slug: page.slug, doc },
            site: site[lang],
            alternates,
            publicUrl: env.PUBLIC_SITE_URL,
          });
          await write(join(lang, page.slug === 'home' ? '' : page.slug, 'index.html'), html);
        }
      }
      for (const c of applyCats) {
        const slug = c.code.toLowerCase().replace(/_/g, '-');
        for (const lang of ['ar', 'fr'] as Lang[]) {
          const html = renderer.renderDocument({
            kind: maintenance ? 'maintenance' : 'apply',
            lang,
            path: `/${lang}/apply/${slug}/`,
            category: { code: c.code, nameAr: c.nameAr, nameFr: c.nameFr, descriptionAr: c.descriptionAr, descriptionFr: c.descriptionFr, icon: c.icon },
            site: site[lang],
            alternates: { ar: `${env.PUBLIC_SITE_URL}/ar/apply/${slug}/`, fr: `${env.PUBLIC_SITE_URL}/fr/apply/${slug}/` },
            publicUrl: env.PUBLIC_SITE_URL,
          });
          await write(join(lang, 'apply', slug, 'index.html'), html);
        }
      }
      for (const lang of ['ar', 'fr'] as Lang[]) {
        await write(join(lang, '404', 'index.html'), renderer.renderDocument({ kind: '404', lang, path: `/${lang}/404/`, site: site[lang], alternates: {}, publicUrl: env.PUBLIC_SITE_URL }));
        await write(join(lang, 'maintenance', 'index.html'), renderer.renderDocument({ kind: 'maintenance', lang, path: `/${lang}/maintenance/`, site: site[lang], alternates: {}, publicUrl: env.PUBLIC_SITE_URL }));
      }
      // client assets (island JS, CSS, fonts)
      const clientDir = join(env.RENDERER_DIR, 'client');
      await cp(join(clientDir, 'assets'), join(dir, 'assets'), { recursive: true });
      for (const f of ['favicon.svg', 'og-image.png']) if (existsSync(join(clientDir, f))) await cp(join(clientDir, f), join(dir, f));
      const assetsHash = createHash('sha256').update((await readdir(join(dir, 'assets'))).sort().join('|')).digest('hex').slice(0, 16);

      // sitemap + robots
      const urls = chosen.flatMap(({ page }) => (page.languages === 'AR_ONLY' ? ['ar'] : page.languages === 'FR_ONLY' ? ['fr'] : ['ar', 'fr']).map((l) => env.PUBLIC_SITE_URL + pathFor(l as Lang, page.slug)));
      await writeFile(
        join(dir, 'sitemap.xml'),
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`,
      );
      await writeFile(join(dir, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\nSitemap: ${env.PUBLIC_SITE_URL}/sitemap.xml\n`);

      const manifest: Manifest = {
        releaseNo: release.releaseNo,
        createdAt: new Date().toISOString(),
        pages: Object.fromEntries(chosen.map((c) => [c.page.id, c.versionId])),
        siteSettingsVersionId: settingsVersion?.id ?? null,
        categories: applyCats.map((c) => c.code),
        assetsHash,
        files,
      };
      await writeFile(join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2));
      await this.prisma.siteRelease.update({ where: { id: release.id }, data: { status: 'READY', manifest: manifest as unknown as Prisma.InputJsonValue } });

      // newer release already built? never go backwards
      const active = await this.prisma.siteRelease.findFirst({ where: { status: 'ACTIVE' } });
      if (active && active.releaseNo > release.releaseNo) {
        await this.prisma.siteRelease.update({ where: { id: release.id }, data: { status: 'SUPERSEDED' } });
        return;
      }
      await this.switchPointer(release.releaseNo); // the moment visitors see the change
      await this.reconcile(SYSTEM_ACTOR);
      await this.prune();
      logger.info({ releaseNo: release.releaseNo, files }, 'release active');
    } catch (e) {
      const msg = (e as Error).message.slice(0, 500);
      logger.error({ releaseNo: release.releaseNo, err: msg }, 'release failed');
      await this.prisma.siteRelease.update({ where: { id: release.id }, data: { status: 'FAILED', error: msg } });
      if (triggeringPageVersionId)
        await this.prisma.pageVersion.update({ where: { id: triggeringPageVersionId }, data: { renderStatus: 'FAILED', renderError: msg } }).catch(() => undefined);
      await rm(dir, { recursive: true, force: true }).catch(() => undefined);
    }
  }

  private async switchPointer(releaseNo: number) {
    const target = join(this.root, 'releases', String(releaseNo));
    const tmp = join(this.root, `current.tmp-${process.pid}-${Date.now()}`);
    const type = process.platform === 'win32' ? 'junction' : 'dir';
    await symlink(process.platform === 'win32' ? target : join('releases', String(releaseNo)), tmp, type);
    try {
      await rename(tmp, this.currentLink); // atomic on POSIX
    } catch {
      // Windows (development only): a junction cannot be replaced atomically
      if (existsSync(this.currentLink) || (await lstat(this.currentLink).catch(() => null))) await unlink(this.currentLink).catch(() => rm(this.currentLink, { recursive: true, force: true }));
      await rename(tmp, this.currentLink);
    }
  }

  async readActiveManifest(): Promise<Manifest | null> {
    try {
      return JSON.parse(await readFile(join(this.currentLink, 'manifest.json'), 'utf8')) as Manifest;
    } catch {
      return null;
    }
  }

  /** Make the database match current/manifest.json (every 5 min and after each switch). */
  async reconcile(actor: Actor) {
    const m = await this.readActiveManifest();
    if (!m) return { changed: false };
    const rel = await this.prisma.siteRelease.findUnique({ where: { releaseNo: m.releaseNo } });
    if (!rel) return { changed: false };
    let changed = false;
    await this.prisma.$transaction(async (tx) => {
      if (rel.status !== 'ACTIVE') {
        await tx.siteRelease.updateMany({ where: { status: 'ACTIVE', id: { not: rel.id } }, data: { status: 'SUPERSEDED' } });
        await tx.siteRelease.update({ where: { id: rel.id }, data: { status: 'ACTIVE', activatedAt: new Date(), manifest: (rel.manifest ?? m) as Prisma.InputJsonValue } });
        await this.audit.record(tx, actor, 'site.release_activated', 'site_release', rel.id, null, { releaseNo: m.releaseNo });
        changed = true;
      }
      for (const [pageId, versionId] of Object.entries(m.pages)) {
        const p = await tx.page.findUnique({ where: { id: pageId } });
        if (p && p.publishedVersionId !== versionId) {
          await tx.page.update({ where: { id: pageId }, data: { publishedVersionId: versionId } });
          changed = true;
        }
        await tx.pageVersion.updateMany({ where: { id: versionId, renderStatus: { not: 'RENDERED' } }, data: { renderStatus: 'RENDERED', activatedAt: new Date() } });
      }
      // pages no longer in the manifest are not live
      await tx.page.updateMany({ where: { id: { notIn: Object.keys(m.pages) }, publishedVersionId: { not: null }, status: 'UNPUBLISHED' }, data: { publishedVersionId: null } });
    });
    return { changed };
  }

  private async prune() {
    const dirs = (await readdir(join(this.root, 'releases'))).map(Number).filter(Number.isFinite).sort((a, b) => b - a);
    let currentNo: number | null = null;
    try {
      const l = await readlink(this.currentLink);
      currentNo = Number(l.split(/[\\/]/).filter(Boolean).pop());
    } catch {
      /* none */
    }
    for (const n of dirs.slice(env.RELEASES_TO_KEEP)) if (n !== currentNo) await rm(join(this.root, 'releases', String(n)), { recursive: true, force: true });
  }
}
