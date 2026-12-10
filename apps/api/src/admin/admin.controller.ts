import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, Res, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import {
  adminUploadMetaSchema,
  anonymizePersonSchema,
  anonymizeSubmissionSchema,
  assignmentSchema,
  auditQuerySchema,
  contactDetailsSchema,
  exportSchema,
  followUpSchema,
  linkPersonSchema,
  noteCreateSchema,
  noteVersionSchema,
  notDuplicateSchema,
  submissionListQuerySchema,
  transitionSchema,
  unlinkPersonSchema,
} from '@aube/shared';
import { env } from '../core/config';
import type { Actor } from '../core/audit.service';
import { parse } from '../core/errors';
import { PrismaService } from '../core/prisma.service';
import { CurrentUser, ReqActor, RequirePermission, type AdminUser } from '../identity/auth';
import { DashboardService } from '../dashboard/dashboard.service';
import { DocumentsService } from '../documents/documents.service';
import { ExportsService } from '../exports/exports.service';
import { NotesService } from '../notes/notes.service';
import { PrivacyService } from '../privacy/privacy.service';
import { AdminSubmissionsService } from '../submissions/admin-submissions.service';

const uuid = new ParseUUIDPipe({ version: undefined });

@Controller('admin')
export class AdminController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly subs: AdminSubmissionsService,
    private readonly notes: NotesService,
    private readonly docs: DocumentsService,
    private readonly exportsSvc: ExportsService,
    private readonly dashboard: DashboardService,
    private readonly privacy: PrivacyService,
  ) {}

  // ---------------------------------------------------------------- read
  @Get('me')
  @RequirePermission('submissions.read')
  me(@CurrentUser() u: AdminUser) {
    return { id: u.id, sub: u.sub, username: u.username, displayName: u.displayName, firstName: u.firstName, lastName: u.lastName, email: u.email, roles: u.roles, permissions: u.permissions };
  }

  @Get('admins')
  @RequirePermission('submissions.read')
  admins() {
    return this.prisma.user.findMany({ where: { userType: 'STAFF', status: 'ACTIVE' }, select: { id: true, displayName: true, email: true }, orderBy: { displayName: 'asc' } });
  }

  @Get('dashboard')
  @RequirePermission('submissions.read')
  getDashboard(@Query('period') period?: string) {
    return this.dashboard.get(period === '30d' ? '30d' : 'all');
  }

  @Get('submissions')
  @RequirePermission('submissions.read')
  list(@Query() q: unknown) {
    return this.subs.list(parse(submissionListQuerySchema, q));
  }

  @Get('submissions/:id')
  @RequirePermission('submissions.read')
  get(@Param('id', uuid) id: string) {
    return this.subs.get(id);
  }

  @Get('submissions/:id/allowed-transitions')
  @RequirePermission('submissions.read')
  allowed(@Param('id', uuid) id: string) {
    return this.subs.allowedTransitions(id);
  }

  @Get('submissions/:id/history')
  @RequirePermission('submissions.read')
  history(@Param('id', uuid) id: string) {
    return this.subs.history(id);
  }

  @Get('submissions/:id/possible-duplicates')
  @RequirePermission('submissions.read')
  duplicates(@Param('id', uuid) id: string) {
    return this.subs.possibleDuplicates(id);
  }

  @Get('submissions/:id/notes')
  @RequirePermission('submissions.read')
  listNotes(@Param('id', uuid) id: string, @Query('kind') kind?: string) {
    return this.notes.list(id, kind === 'CONTACT' || kind === 'NOTE' ? kind : undefined);
  }

  // ---------------------------------------------------------------- update
  @Post('submissions/:id/transitions')
  @RequirePermission('submissions.decide')
  transition(@Param('id', uuid) id: string, @Body() body: unknown, @ReqActor() actor: Actor) {
    return this.subs.transition(id, parse(transitionSchema, body), actor);
  }

  @Patch('submissions/:id/assignment')
  @RequirePermission('submissions.update')
  assign(@Param('id', uuid) id: string, @Body() body: unknown, @ReqActor() actor: Actor) {
    const b = parse(assignmentSchema, body);
    return this.subs.setAssignment(id, b.assignedAdminId, b.rowVersion, actor);
  }

  @Patch('submissions/:id/follow-up')
  @RequirePermission('submissions.update')
  followUp(@Param('id', uuid) id: string, @Body() body: unknown, @ReqActor() actor: Actor) {
    const b = parse(followUpSchema, body);
    return this.subs.setFollowUp(id, b.followUpAt, b.rowVersion, actor);
  }

  @Patch('submissions/:id/contact-details')
  @RequirePermission('submissions.update')
  contact(@Param('id', uuid) id: string, @Body() body: unknown, @ReqActor() actor: Actor) {
    return this.subs.correctContactDetails(id, parse(contactDetailsSchema, body), actor);
  }

  @Post('submissions/:id/notes')
  @RequirePermission('submissions.update')
  addNote(@Param('id', uuid) id: string, @Body() body: unknown, @ReqActor() actor: Actor) {
    return this.notes.create(id, parse(noteCreateSchema, body), actor);
  }

  @Post('notes/:noteId/versions')
  @RequirePermission('submissions.update')
  editNote(@Param('noteId', uuid) noteId: string, @Body() body: unknown, @ReqActor() actor: Actor) {
    return this.notes.addVersion(noteId, parse(noteVersionSchema, body), actor);
  }

  @Post('people/:id/link')
  @RequirePermission('submissions.update')
  link(@Param('id', uuid) id: string, @Body() body: unknown, @ReqActor() actor: Actor) {
    const b = parse(linkPersonSchema, body);
    return this.subs.link(id, b.targetPersonId, b.reason, actor);
  }

  @Post('people/:id/unlink')
  @RequirePermission('submissions.update')
  unlink(@Param('id', uuid) id: string, @Body() body: unknown, @ReqActor() actor: Actor) {
    return this.subs.unlink(id, parse(unlinkPersonSchema, body).reason, actor);
  }

  @Post('people/not-duplicate')
  @RequirePermission('submissions.update')
  notDuplicate(@Body() body: unknown, @ReqActor() actor: Actor) {
    const b = parse(notDuplicateSchema, body);
    return this.subs.notDuplicate(b.personAId, b.personBId, b.reason, actor);
  }

  // ---------------------------------------------------------------- documents
  @Post('submissions/:id/documents')
  @RequirePermission('documents.upload')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: env.UPLOAD_MAX_FILE_MB * 1024 * 1024 + 1, files: 1 } }))
  upload(@Param('id', uuid) id: string, @UploadedFile() file: Express.Multer.File | undefined, @Body() body: unknown, @ReqActor() actor: Actor) {
    const m = parse(adminUploadMetaSchema, body);
    return this.docs.adminUpload(id, file, m.documentType, m.source, actor);
  }

  @Get('documents/:documentId/versions/:versionId/content')
  @RequirePermission('documents.read')
  async content(
    @Param('documentId', uuid) documentId: string,
    @Param('versionId', uuid) versionId: string,
    @Query('disposition') disposition: string | undefined,
    @ReqActor() actor: Actor,
    @Res() res: Response,
  ) {
    await this.docs.stream(documentId, versionId, disposition, actor, res);
  }

  @Post('documents/:documentId/versions/:versionId/rescan')
  @RequirePermission('documents.upload')
  rescan(@Param('documentId', uuid) documentId: string, @Param('versionId', uuid) versionId: string, @ReqActor() actor: Actor) {
    return this.docs.rescan(documentId, versionId, actor);
  }

  // ---------------------------------------------------------------- exports & audit
  @Post('exports/submissions')
  @RequirePermission('exports.create')
  async export(@Body() body: unknown, @ReqActor() actor: Actor, @CurrentUser() u: AdminUser, @Res() res: Response) {
    const b = parse(exportSchema, body);
    await this.exportsSvc.export(b.filter, b.columns, actor, res, u.displayName);
  }

  @Get('audit-events')
  @RequirePermission('audit.read')
  async auditEvents(@Query() q: unknown) {
    const f = parse(auditQuerySchema, q);
    const where = {
      ...(f.actorUserId ? { actorUserId: f.actorUserId } : {}),
      ...(f.action ? { action: { startsWith: f.action } } : {}),
      ...(f.entityType ? { entityType: f.entityType } : {}),
      ...(f.entityId ? { entityId: f.entityId } : {}),
      ...(f.from || f.to
        ? {
            occurredAt: {
              ...(f.from ? { gte: new Date(`${f.from}T00:00:00+01:00`) } : {}),
              ...(f.to ? { lt: new Date(new Date(`${f.to}T00:00:00+01:00`).getTime() + 86400_000) } : {}),
            },
          }
        : {}),
    };
    const [total, items] = await Promise.all([
      this.prisma.auditEvent.count({ where }),
      this.prisma.auditEvent.findMany({ where, orderBy: { id: 'desc' }, skip: (f.page - 1) * f.pageSize, take: f.pageSize, include: { actor: { select: { displayName: true } } } }),
    ]);
    return {
      total,
      page: f.page,
      pageSize: f.pageSize,
      items: items.map((e) => ({
        id: e.id.toString(),
        occurredAt: e.occurredAt,
        actorType: e.actorType,
        actor: e.actor?.displayName ?? null,
        action: e.action,
        entityType: e.entityType,
        entityId: e.entityId,
        before: e.before,
        after: e.after,
        requestId: e.requestId,
      })),
    };
  }

  // ---------------------------------------------------------------- privacy
  @Post('submissions/:id/anonymize')
  @HttpCode(200)
  @RequirePermission('privacy.anonymize')
  anonymizeSubmission(@Param('id', uuid) id: string, @Body() body: unknown, @ReqActor() actor: Actor) {
    return this.privacy.anonymizeSubmission(id, parse(anonymizeSubmissionSchema, body), actor);
  }

  @Post('people/:id/anonymize')
  @HttpCode(200)
  @RequirePermission('privacy.anonymize')
  anonymizePerson(@Param('id', uuid) id: string, @Body() body: unknown, @ReqActor() actor: Actor) {
    return this.privacy.anonymizePerson(id, parse(anonymizePersonSchema, body), actor);
  }
}
