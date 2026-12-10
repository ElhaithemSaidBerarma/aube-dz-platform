import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Put, Query, Res, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { z } from 'zod';
import { categoryCreateSchema, categoryUpdateSchema, pageCreateSchema, pageDraftSchema } from '@aube/shared';
import { env } from '../core/config';
import type { Actor } from '../core/audit.service';
import { parse, problems } from '../core/errors';
import { PrismaService } from '../core/prisma.service';
import { Public, ReqActor, RequirePermission } from '../identity/auth';
import { FormBuilderService } from '../forms/form-builder.service';
import { JobsService } from '../infrastructure/jobs.service';
import { PagesService } from './pages.service';
import { ReleaseService } from './release.service';

const uuid = new ParseUUIDPipe();

@Controller('admin')
export class CmsController {
  constructor(
    private readonly pages: PagesService,
    private readonly releases: ReleaseService,
    private readonly forms: FormBuilderService,
    private readonly jobs: JobsService,
    private readonly prisma: PrismaService,
  ) {}

  // ---------------------------------------------------------------- pages
  @Get('pages')
  @RequirePermission('cms.edit')
  listPages() {
    return this.pages.list();
  }

  @Post('pages')
  @RequirePermission('cms.edit')
  createPage(@Body() b: unknown, @ReqActor() a: Actor) {
    return this.pages.create(parse(pageCreateSchema, b), a);
  }

  @Get('pages/:id')
  @RequirePermission('cms.edit')
  getPage(@Param('id', uuid) id: string) {
    return this.pages.get(id);
  }

  @Post('pages/:id/lock')
  @RequirePermission('cms.edit')
  lock(@Param('id', uuid) id: string, @Query('force') force: string | undefined, @ReqActor() a: Actor) {
    return this.pages.lock(id, force === 'true', a);
  }

  @Delete('pages/:id/lock')
  @RequirePermission('cms.edit')
  unlock(@Param('id', uuid) id: string, @ReqActor() a: Actor) {
    return this.pages.unlock(id, a);
  }

  @Put('pages/:id/drafts/:lang')
  @RequirePermission('cms.edit')
  saveDraft(@Param('id', uuid) id: string, @Param('lang') lang: string, @Body() b: unknown, @ReqActor() a: Actor) {
    const L = lang.toUpperCase();
    if (L !== 'AR' && L !== 'FR') throw problems.notFound();
    return this.pages.saveDraft(id, L, parse(pageDraftSchema, b) as never, a);
  }

  @Post('pages/:id/preview-token')
  @RequirePermission('cms.edit')
  preview(@Param('id', uuid) id: string) {
    return this.pages.previewToken(id);
  }

  @Post('pages/:id/publish')
  @RequirePermission('cms.publish')
  publish(@Param('id', uuid) id: string, @ReqActor() a: Actor) {
    return this.pages.publish(id, a);
  }

  @Post('pages/:id/unpublish')
  @RequirePermission('cms.publish')
  unpublish(@Param('id', uuid) id: string, @ReqActor() a: Actor) {
    return this.pages.unpublish(id, a);
  }

  @Post('pages/:id/versions/:versionId/restore')
  @RequirePermission('cms.publish')
  restore(@Param('id', uuid) id: string, @Param('versionId', uuid) v: string, @ReqActor() a: Actor) {
    return this.pages.restore(id, v, a);
  }

  @Post('pages/:id/versions/:versionId/retry-render')
  @RequirePermission('cms.publish')
  retry(@Param('id', uuid) id: string, @Param('versionId', uuid) v: string, @ReqActor() a: Actor) {
    return this.pages.retryRender(id, v, a);
  }

  @Delete('pages/:id')
  @RequirePermission('cms.publish')
  removePage(@Param('id', uuid) id: string, @ReqActor() a: Actor) {
    return this.pages.remove(id, a);
  }

  // ---------------------------------------------------------------- releases (site publish status, rollback)
  @Get('releases')
  @RequirePermission('cms.edit')
  listReleases() {
    return this.releases.list();
  }

  @Get('releases/status')
  @RequirePermission('cms.edit')
  releaseStatus() {
    return this.releases.status();
  }

  @Post('releases/:id/activate')
  @RequirePermission('cms.publish')
  activate(@Param('id', uuid) id: string, @ReqActor() a: Actor) {
    return this.releases.activate(id, a);
  }

  @Post('releases/rebuild')
  @RequirePermission('cms.publish')
  rebuild(@ReqActor() a: Actor) {
    return this.releases.requestSiteRelease('manual.rebuild', a.userId ?? null);
  }

  // ---------------------------------------------------------------- media
  @Get('media')
  @RequirePermission('cms.edit')
  listMedia() {
    return this.pages.listMedia();
  }

  @Post('media')
  @RequirePermission('cms.edit')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: env.MEDIA_MAX_FILE_MB * 1024 * 1024 + 1, files: 1 } }))
  uploadMedia(@UploadedFile() f: Express.Multer.File | undefined, @Body() b: { altAr?: string; altFr?: string }, @ReqActor() a: Actor) {
    return this.pages.uploadMedia(f, String(b.altAr ?? ''), String(b.altFr ?? ''), a);
  }

  @Patch('media/:id')
  @RequirePermission('cms.edit')
  updateMedia(@Param('id', uuid) id: string, @Body() b: { altAr?: string; altFr?: string }, @ReqActor() a: Actor) {
    return this.pages.updateMedia(id, String(b.altAr ?? ''), String(b.altFr ?? ''), a);
  }

  @Delete('media/:id')
  @RequirePermission('cms.publish')
  deleteMedia(@Param('id', uuid) id: string, @ReqActor() a: Actor) {
    return this.pages.deleteMedia(id, a);
  }

  // ---------------------------------------------------------------- site settings & privacy notice
  @Get('site-settings')
  @RequirePermission('settings.manage')
  getSettings() {
    return this.pages.getSettings();
  }

  @Put('site-settings')
  @RequirePermission('settings.manage')
  saveSettings(@Body() b: unknown, @ReqActor() a: Actor) {
    return this.pages.saveSettings(b, a);
  }

  @Put('privacy-notice')
  @RequirePermission('settings.manage')
  privacy(@Body() b: unknown, @ReqActor() a: Actor) {
    const v = parse(z.object({ contentAr: z.string().max(50000), contentFr: z.string().max(50000) }).strict(), b);
    return this.pages.publishPrivacyNotice(v.contentAr, v.contentFr, a);
  }

  // ---------------------------------------------------------------- categories & forms
  @Get('categories')
  @RequirePermission('categories.manage')
  categories() {
    return this.forms.listCategories();
  }

  @Post('categories')
  @RequirePermission('categories.manage')
  createCategory(@Body() b: unknown, @ReqActor() a: Actor) {
    return this.forms.createCategory(parse(categoryCreateSchema, b), a);
  }

  @Patch('categories/:id')
  @RequirePermission('categories.manage')
  updateCategory(@Param('id', uuid) id: string, @Body() b: unknown, @ReqActor() a: Actor) {
    return this.forms.updateCategory(id, parse(categoryUpdateSchema, b), a);
  }

  @Delete('categories/:id')
  @RequirePermission('categories.manage')
  deleteCategory(@Param('id', uuid) id: string, @ReqActor() a: Actor) {
    return this.forms.deleteCategory(id, a);
  }

  @Get('forms')
  @RequirePermission('forms.edit')
  listForms() {
    return this.forms.listForms();
  }

  @Get('forms/:id')
  @RequirePermission('forms.edit')
  getForm(@Param('id', uuid) id: string) {
    return this.forms.getForm(id);
  }

  @Get('forms/:id/versions')
  @RequirePermission('forms.edit')
  formVersions(@Param('id', uuid) id: string) {
    return this.forms.versions(id);
  }

  @Put('forms/:id/draft')
  @RequirePermission('forms.edit')
  saveFormDraft(@Param('id', uuid) id: string, @Body() b: unknown, @ReqActor() a: Actor) {
    const v = parse(z.object({ definition: z.unknown(), visibleOnJoin: z.boolean().optional(), joinOrder: z.number().int().min(0).max(999).optional(), rowVersion: z.number().int() }).strict(), b);
    return this.forms.saveDraft(id, v as never, a);
  }

  @Post('forms/:id/validate')
  @RequirePermission('forms.edit')
  validate(@Param('id', uuid) id: string) {
    return this.forms.validate(id);
  }

  @Post('forms/:id/publish')
  @RequirePermission('forms.publish')
  publishForm(@Param('id', uuid) id: string, @ReqActor() a: Actor) {
    return this.forms.publish(id, a);
  }

  @Post('forms/:id/disable')
  @RequirePermission('forms.publish')
  disable(@Param('id', uuid) id: string, @ReqActor() a: Actor) {
    return this.forms.lifecycle(id, 'disable', a);
  }

  @Post('forms/:id/enable')
  @RequirePermission('forms.publish')
  enable(@Param('id', uuid) id: string, @ReqActor() a: Actor) {
    return this.forms.lifecycle(id, 'enable', a);
  }

  @Post('forms/:id/archive')
  @RequirePermission('forms.publish')
  archive(@Param('id', uuid) id: string, @ReqActor() a: Actor) {
    return this.forms.lifecycle(id, 'archive', a);
  }

  @Post('forms/:id/restore')
  @RequirePermission('forms.publish')
  restoreForm(@Param('id', uuid) id: string, @ReqActor() a: Actor) {
    return this.forms.lifecycle(id, 'restore', a);
  }

  // ---------------------------------------------------------------- failed jobs (technical/01 §1.6)
  @Get('jobs/failed')
  @RequirePermission('audit.read')
  async failedJobs() {
    const rows = await this.prisma.$queryRawUnsafe<Array<{ id: string; name: string; data: unknown; output: unknown; retry_count: number; completed_on: Date | null; created_on: Date }>>(
      `SELECT id, name, data, output, retry_count, completed_on, created_on FROM pgboss.job WHERE state = 'failed'
       UNION ALL SELECT id, name, data, output, retry_count, completed_on, created_on FROM pgboss.archive WHERE state = 'failed'
       ORDER BY created_on DESC LIMIT 100`,
    );
    return rows.map((r) => ({ id: r.id, queue: r.name, data: r.data, error: (r.output as { message?: string } | null)?.message ?? null, attempts: r.retry_count + 1, failedAt: r.completed_on, createdAt: r.created_on }));
  }

  @Post('jobs/:jobId/retry')
  @RequirePermission('settings.manage')
  async retryJob(@Param('jobId', uuid) jobId: string) {
    const rows = await this.prisma.$queryRawUnsafe<Array<{ name: string; data: object }>>(
      `SELECT name, data FROM pgboss.job WHERE id = $1::uuid UNION ALL SELECT name, data FROM pgboss.archive WHERE id = $1::uuid LIMIT 1`,
      jobId,
    );
    if (!rows.length) throw problems.notFound();
    const id = await this.jobs.boss.send(rows[0].name, rows[0].data);
    return { newJobId: id };
  }
}

/** Private preview of a page draft (token valid 1 hour). */
@Public()
@Controller('preview')
export class PreviewController {
  constructor(
    private readonly pages: PagesService,
    private readonly releases: ReleaseService,
  ) {}

  @Get(':token')
  async preview(@Param('token') token: string, @Query('lang') lang: string | undefined, @Res() res: Response) {
    const id = this.pages.verifyPreviewToken(token);
    const html = await this.releases.renderPreview(id, lang === 'fr' ? 'fr' : 'ar');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; frame-ancestors 'self' " + env.ADMIN_SITE_URL + "; base-uri 'self'");
    res.send(html);
  }
}
