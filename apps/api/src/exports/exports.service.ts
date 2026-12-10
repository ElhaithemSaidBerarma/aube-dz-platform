import { Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';
import type { Response } from 'express';
import { STATUS_LABELS, type ExportColumn, type SubmissionStatus } from '@aube/shared';
import type { FormDefinition } from '@aube/forms';
import { AuditService, type Actor } from '../core/audit.service';
import { PrismaService } from '../core/prisma.service';
import { AdminSubmissionsService } from '../submissions/admin-submissions.service';

const HEADERS: Record<ExportColumn, string> = {
  reference: 'Référence / المرجع',
  category: 'Catégorie / الفئة',
  status: 'Statut / الحالة',
  submittedAt: 'Date / التاريخ',
  fullName: 'Nom / الاسم',
  email: 'E-mail',
  phone: 'Téléphone / الهاتف',
  country: 'Pays / البلد',
  wilaya: 'Wilaya / الولاية',
  city: 'Ville / المدينة',
  organizationName: 'Entreprise / المؤسسة',
  preferredLanguage: 'Langue / اللغة',
  preferredChannel: 'Canal / الوسيلة',
  assignedAdmin: 'Responsable / المسؤول',
  followUpAt: 'Suivi / المتابعة',
  services: 'Services / الخدمات',
  sector: 'Secteur / القطاع',
  projectName: 'Projet / المشروع',
  projectStage: 'Stade / المرحلة',
  customAnswers: 'Réponses / الإجابات',
};

const d = (x: Date | null | undefined) => (x ? new Intl.DateTimeFormat('fr-FR', { timeZone: 'Africa/Algiers' }).format(x) : '');

/** ADM-14: streamed .xlsx of the filtered list; allow-listed columns; logged with filter and row count. */
@Injectable()
export class ExportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly subs: AdminSubmissionsService,
    private readonly audit: AuditService,
  ) {}

  async export(filter: Record<string, unknown>, columns: ExportColumn[], actor: Actor, res: Response, adminName: string) {
    const where = this.subs.buildWhere(filter as never);
    const rows = await this.prisma.submission.findMany({
      where,
      orderBy: { submittedAt: 'desc' },
      take: 50_000,
      include: {
        category: true,
        person: { include: { country: true, wilaya: true } },
        organization: true,
        assignedAdmin: true,
        services: { include: { service: true } },
        sectors: { include: { sector: true } },
        projectHolder: { include: { sector: true } },
        customAnswers: true,
        formVersion: { select: { definition: true } },
      },
    });

    await this.prisma.$transaction(async (tx) => {
      await tx.export.create({ data: { requestedByUserId: actor.userId!, filter: filter as object, columns, rowCount: rows.length } });
      await this.audit.record(tx, actor, 'export.created', 'export', null, null, { filter, columns, rowCount: rows.length });
    });

    const stamp = new Date().toISOString().slice(0, 10);
    const safeAdmin = adminName.replace(/[^A-Za-z0-9]+/g, '-').slice(0, 30) || 'admin';
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="aube-export-${stamp}-${safeAdmin}.xlsx"`);
    res.setHeader('Cache-Control', 'no-store');
    const wb = new ExcelJS.stream.xlsx.WorkbookWriter({ stream: res, useStyles: true });
    wb.creator = 'AUBE DZ';
    const ws = wb.addWorksheet('Demandes', { views: [{ state: 'frozen', ySplit: 1 }] });
    ws.columns = columns.map((c) => ({ header: HEADERS[c], key: c, width: c === 'customAnswers' ? 80 : 22 }));
    ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2E2A7A' } };
    ws.getRow(1).commit();
    for (const s of rows) {
      const def = s.formVersion.definition as unknown as FormDefinition;
      const answers = (s.customAnswers?.answers ?? {}) as Record<string, unknown>;
      const row: Record<string, unknown> = {
        reference: s.reference,
        category: s.category.nameFr,
        status: STATUS_LABELS[s.status as SubmissionStatus]?.fr ?? s.status,
        submittedAt: d(s.submittedAt),
        fullName: s.person.fullName,
        email: s.person.emailNormalized ?? '',
        phone: s.person.phoneE164 ?? '',
        country: s.person.country.nameFr,
        wilaya: s.person.wilaya?.nameFr ?? '',
        city: s.person.city ?? '',
        organizationName: s.organization?.legalName ?? '',
        preferredLanguage: s.person.preferredLanguage ?? '',
        preferredChannel: s.person.preferredChannel ?? '',
        assignedAdmin: s.assignedAdmin?.displayName ?? '',
        followUpAt: d(s.followUpAt),
        services: s.services.map((x) => x.service.nameFr).join(', '),
        sector: s.projectHolder?.sector.nameFr ?? s.sectors.map((x) => x.sector.nameFr).join(', '),
        projectName: s.projectHolder?.projectName ?? '',
        projectStage: s.projectHolder?.projectStage ?? '',
        customAnswers: def.fields
          .filter((f) => f.role !== 'core' && answers[f.key] !== undefined)
          .map((f) => {
            const v = answers[f.key];
            const val = Array.isArray(v)
              ? v.map((c) => f.options?.find((o) => o.code === c)?.label.fr ?? c).join(', ')
              : typeof v === 'boolean'
                ? v
                  ? 'Oui'
                  : 'Non'
                : (f.options?.find((o) => o.code === v)?.label.fr ?? String(v));
            return `${f.label.fr}: ${val}`;
          })
          .join(' | '),
      };
      const out: Record<string, unknown> = {};
      for (const c of columns) out[c] = row[c];
      ws.addRow(out).commit();
    }
    ws.commit();
    await wb.commit();
  }
}
