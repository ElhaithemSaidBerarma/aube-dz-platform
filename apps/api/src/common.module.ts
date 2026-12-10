import { Global, Module } from '@nestjs/common';
import { AuditService } from './core/audit.service';
import { PrismaModule } from './core/prisma.service';
import { AntivirusService } from './infrastructure/antivirus.service';
import { JobsService } from './infrastructure/jobs.service';
import { MailService } from './infrastructure/mail.service';
import { StorageService } from './infrastructure/storage.service';
import { ReferenceService } from './reference/reference.service';
import { FormAccessService } from './forms/form-access.service';
import { ReleaseService } from './cms/release.service';
import { PrivacyService } from './privacy/privacy.service';

const providers = [AuditService, AntivirusService, JobsService, MailService, StorageService, ReferenceService, FormAccessService, ReleaseService, PrivacyService];

@Global()
@Module({ imports: [PrismaModule], providers, exports: [PrismaModule, ...providers] })
export class CommonModule {}
