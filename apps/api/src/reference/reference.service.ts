import { Injectable } from '@nestjs/common';
import type { ReferenceSets } from '@aube/forms';
import { PrismaService } from '../core/prisma.service';

/** Reference lists (cached 5 min). Labels AR/FR come from the database. */
@Injectable()
export class ReferenceService {
  private cache: { at: number; data: Awaited<ReturnType<ReferenceService['load']>> } | null = null;
  constructor(private readonly prisma: PrismaService) {}

  private async load() {
    const [countries, wilayas, sectors, services, documentTypes] = await Promise.all([
      this.prisma.country.findMany({ orderBy: { nameFr: 'asc' } }),
      this.prisma.wilaya.findMany({ where: { active: true }, orderBy: { id: 'asc' } }),
      this.prisma.sector.findMany({ where: { active: true }, orderBy: { displayOrder: 'asc' } }),
      this.prisma.service.findMany({ where: { active: true }, orderBy: { displayOrder: 'asc' } }),
      this.prisma.documentTypeRef.findMany(),
    ]);
    return {
      countries: countries.map((c) => ({ code: c.code, nameAr: c.nameAr, nameFr: c.nameFr, dialCode: c.dialCode })),
      wilayas: wilayas.map((w) => ({ code: String(w.id), number: w.code, nameAr: w.nameAr, nameFr: w.nameFr })),
      sectors: sectors.map((s) => ({ code: s.code, nameAr: s.nameAr, nameFr: s.nameFr })),
      services: services.map((s) => ({
        code: s.code,
        nameAr: s.nameAr,
        nameFr: s.nameFr,
        descriptionAr: s.descriptionAr,
        descriptionFr: s.descriptionFr,
        icon: s.icon,
        priceDzd: s.priceDzd ? s.priceDzd.toString() : null,
      })),
      documentTypes: documentTypes.map((d) => ({ code: d.code, nameAr: d.nameAr, nameFr: d.nameFr })),
    };
  }

  async all() {
    if (!this.cache || Date.now() - this.cache.at > 300_000) this.cache = { at: Date.now(), data: await this.load() };
    return this.cache.data;
  }

  invalidate() {
    this.cache = null;
  }

  async sets(): Promise<ReferenceSets> {
    const d = await this.all();
    return {
      countries: new Set(d.countries.map((c) => c.code)),
      wilayas: new Set(d.wilayas.map((w) => w.code)),
      sectors: new Set(d.sectors.map((s) => s.code)),
      services: new Set(d.services.map((s) => s.code)),
    };
  }

  /** Label lookup for exports and detail rendering. */
  async labels() {
    const d = await this.all();
    const m = (arr: Array<{ code: string; nameAr: string; nameFr: string }>) => new Map(arr.map((x) => [x.code, x] as const));
    return { countries: m(d.countries), wilayas: m(d.wilayas), sectors: m(d.sectors), services: m(d.services) };
  }
}
