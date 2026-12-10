import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { CommonModule } from './common.module';
import { HealthController } from './core/health.controller';
import { AuthGuard } from './identity/auth';
import { PublicController } from './public/public.controller';
import { AntiSpamService } from './public/antispam.service';
import { UploadsService } from './uploads/uploads.service';
import { PublicSubmissionService } from './submissions/public-submission.service';
import { AdminSubmissionsService } from './submissions/admin-submissions.service';
import { NotesService } from './notes/notes.service';
import { DocumentsService } from './documents/documents.service';
import { DashboardService } from './dashboard/dashboard.service';
import { ExportsService } from './exports/exports.service';
import { AdminController } from './admin/admin.controller';
import { CmsController, PreviewController } from './cms/cms.controller';
import { MediaPublicController } from './cms/media-public.controller';
import { PagesService } from './cms/pages.service';
import { FormBuilderService } from './forms/form-builder.service';
import { AccountsController } from './accounts/accounts.controller';
import { AccountsService } from './accounts/accounts.service';

@Module({
  imports: [CommonModule],
  controllers: [HealthController, PublicController, AdminController, CmsController, PreviewController, MediaPublicController, AccountsController],
  providers: [
    { provide: APP_GUARD, useClass: AuthGuard },
    AntiSpamService,
    UploadsService,
    PublicSubmissionService,
    AdminSubmissionsService,
    NotesService,
    DocumentsService,
    DashboardService,
    ExportsService,
    PagesService,
    FormBuilderService,
    AccountsService,
  ],
})
export class AppModule {}
