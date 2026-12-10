import { Body, Controller, Delete, Get, Headers, HttpCode, Param, Post, Res, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { env, FLAGS } from '../core/config';
import { problems } from '../core/errors';
import { PrismaService } from '../core/prisma.service';
import type { Actor } from '../core/audit.service';
import { Public, ReqActor } from '../identity/auth';
import { FormAccessService } from '../forms/form-access.service';
import { ReferenceService } from '../reference/reference.service';
import { PublicSubmissionService } from '../submissions/public-submission.service';
import { UploadsService } from '../uploads/uploads.service';
import { AntiSpamService } from './antispam.service';

@Public()
@Controller('public')
export class PublicController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly forms: FormAccessService,
    private readonly refs: ReferenceService,
    private readonly antispam: AntiSpamService,
    private readonly uploads: UploadsService,
    private readonly submissions: PublicSubmissionService,
  ) {}

  @Get('config')
  async config(@Res({ passthrough: true }) res: Response) {
    res.setHeader('Cache-Control', 'public, max-age=60');
    const notice = await this.prisma.privacyNoticeVersion.findFirst({ orderBy: { version: 'desc' }, select: { id: true, version: true } });
    return {
      categories: await this.forms.visibleCategories(),
      flags: { investorForm: FLAGS.FEATURE_INVESTOR_FORM, showPrices: FLAGS.FEATURE_SHOW_PRICES, emailEnabled: env.SMTP_ENABLED },
      privacyNotice: notice,
      uploads: { maxFileMb: env.UPLOAD_MAX_FILE_MB, maxFiles: env.UPLOAD_MAX_FILES, types: ['PDF', 'JPG', 'PNG'] },
      minFillSeconds: env.FORM_MIN_FILL_SECONDS,
    };
  }

  /** Live form definition for the form island (D-58), cached 60 s. */
  @Get('forms/:code')
  async form(@Param('code') code: string, @Res({ passthrough: true }) res: Response) {
    const { category, version, definition } = await this.forms.publishedByCode(code.toUpperCase().replace(/-/g, '_'));
    res.setHeader('Cache-Control', 'public, max-age=60');
    return {
      categoryCode: category.code,
      category: { nameAr: category.nameAr, nameFr: category.nameFr, icon: category.icon },
      formVersionId: version.id,
      definition,
      flags: { FEATURE_INVESTOR_FORM: FLAGS.FEATURE_INVESTOR_FORM },
    };
  }

  @Get('reference/:kind')
  async reference(@Param('kind') kind: string, @Res({ passthrough: true }) res: Response) {
    const all = await this.refs.all();
    const map: Record<string, unknown> = {
      countries: all.countries,
      wilayas: all.wilayas,
      sectors: all.sectors,
      services: all.services.map((s) => (FLAGS.FEATURE_SHOW_PRICES ? s : { ...s, priceDzd: null })),
      'document-types': all.documentTypes,
    };
    if (!(kind in map)) throw problems.notFound();
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return map[kind];
  }

  @Get('privacy-notice/current')
  async privacy() {
    const n = await this.prisma.privacyNoticeVersion.findFirst({ orderBy: { version: 'desc' } });
    if (!n) throw problems.notFound();
    return { id: n.id, version: n.version, publishedAt: n.publishedAt, contentAr: n.contentAr, contentFr: n.contentFr };
  }

  @Get('anti-spam/challenge')
  challenge(@Res({ passthrough: true }) res: Response) {
    res.setHeader('Cache-Control', 'no-store');
    return this.antispam.challenge();
  }

  @Post('uploads')
  @HttpCode(201)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: env.UPLOAD_MAX_FILE_MB * 1024 * 1024 + 1, files: 1, fields: 5 } }))
  upload(
    @Headers('x-form-session') session: string | undefined,
    @Body() body: { categoryCode?: string; uploadSlotKey?: string },
    @UploadedFile() file: Express.Multer.File | undefined,
    @ReqActor() actor: Actor,
  ) {
    return this.uploads.create({ session, categoryCode: String(body.categoryCode ?? ''), slotKey: String(body.uploadSlotKey ?? ''), file, ipHash: actor.ipHash ?? null });
  }

  @Delete('uploads/:token')
  @HttpCode(204)
  async removeUpload(@Headers('x-form-session') session: string | undefined, @Param('token') token: string) {
    await this.uploads.remove(session, token);
  }

  @Post('submissions')
  async submit(@Headers('idempotency-key') key: string | undefined, @Body() body: unknown, @ReqActor() actor: Actor, @Res({ passthrough: true }) res: Response) {
    const r = await this.submissions.submit(key, body, actor);
    res.status(r.status);
    return { reference: r.reference };
  }
}
