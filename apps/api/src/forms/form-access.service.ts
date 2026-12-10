import { Injectable } from '@nestjs/common';
import type { FormDefinition } from '@aube/forms';
import { isFlagOn } from '../core/config';
import { problems } from '../core/errors';
import { PrismaService } from '../core/prisma.service';

/** Which categories accept submissions (D-42): form PUBLISHED and publication flag on. */
@Injectable()
export class FormAccessService {
  constructor(private readonly prisma: PrismaService) {}

  async publishedByCode(code: string) {
    const category = await this.prisma.category.findUnique({
      where: { code },
      include: { form: { include: { publishedVersion: true } } },
    });
    const form = category?.form;
    if (!category || !form || form.status !== 'PUBLISHED' || !form.publishedVersion || !isFlagOn(category.publicationFlag)) {
      throw problems.notFound('FORM_NOT_AVAILABLE');
    }
    return { category, form, version: form.publishedVersion, definition: form.publishedVersion.definition as unknown as FormDefinition };
  }

  /** Published categories visible on the Join page, in order. */
  async visibleCategories() {
    const rows = await this.prisma.category.findMany({
      where: { form: { status: 'PUBLISHED', visibleOnJoin: true, publishedVersionId: { not: null } } },
      include: { form: true },
    });
    return rows
      .filter((c) => isFlagOn(c.publicationFlag))
      .sort((a, b) => (a.form!.joinOrder ?? 0) - (b.form!.joinOrder ?? 0))
      .map((c) => ({
        code: c.code,
        nameAr: c.nameAr,
        nameFr: c.nameFr,
        descriptionAr: c.descriptionAr,
        descriptionFr: c.descriptionFr,
        icon: c.icon,
        formVersionId: c.form!.publishedVersionId!,
      }));
  }
}
