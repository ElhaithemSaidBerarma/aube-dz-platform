/* Reference data + built-in categories/forms + privacy notice + site settings + pages.
 * Idempotent (upserts). Synthetic data only. Run: pnpm db:seed [--demo] */
import { createHash } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { getCountries, getCountryCallingCode } from 'libphonenumber-js/min';
import { SEED_FORM_DEFINITIONS, canonicalJson } from '@aube/forms';
import { DOCUMENT_TYPE_LABELS } from '@aube/shared';
import { SECTORS, SERVICES, SERVICE_MODELS, WILAYAS } from './seed-data/wilayas';
import { SEED_PAGES, DEFAULT_SITE_SETTINGS, PRIVACY_NOTICE_V1 } from './seed-data/content';
import { seedDemoSubmissions } from './seed-data/demo';

const prisma = new PrismaClient({ datasourceUrl: process.env.DATABASE_MIGRATION_URL });

async function countries() {
  const ar = new Intl.DisplayNames(['ar'], { type: 'region' });
  const fr = new Intl.DisplayNames(['fr'], { type: 'region' });
  const rows = getCountries()
    .filter((c) => c !== 'IL' && /^[A-Z]{2}$/.test(c))
    .map((c) => ({ code: c, nameAr: ar.of(c) ?? c, nameFr: fr.of(c) ?? c, dialCode: '+' + getCountryCallingCode(c) }));
  for (const r of rows) await prisma.country.upsert({ where: { code: r.code }, update: r, create: r });
  return rows.length;
}

async function main() {
  const n = await countries();
  for (const [id, ar, fr] of WILAYAS)
    await prisma.wilaya.upsert({ where: { id }, update: { nameAr: ar, nameFr: fr }, create: { id, code: String(id).padStart(2, '0'), nameAr: ar, nameFr: fr } });
  for (const [i, [code, ar, fr]] of SECTORS.entries())
    await prisma.sector.upsert({ where: { code }, update: { nameAr: ar, nameFr: fr, displayOrder: i }, create: { code, nameAr: ar, nameFr: fr, displayOrder: i } });
  for (const [i, s] of SERVICES.entries()) {
    const data = { nameAr: s.ar, nameFr: s.fr, descriptionAr: s.dar, descriptionFr: s.dfr, icon: s.icon, displayOrder: i };
    await prisma.service.upsert({ where: { code: s.code }, update: data, create: { code: s.code, ...data } });
  }
  for (const [code, ar, fr] of SERVICE_MODELS)
    await prisma.serviceModel.upsert({ where: { code }, update: {}, create: { code, nameAr: ar, nameFr: fr, active: false } });
  for (const [code, l] of Object.entries(DOCUMENT_TYPE_LABELS))
    await prisma.documentTypeRef.upsert({ where: { code }, update: { nameAr: l.ar, nameFr: l.fr }, create: { code, nameAr: l.ar, nameFr: l.fr } });

  // privacy notice v1
  if (!(await prisma.privacyNoticeVersion.findUnique({ where: { version: 1 } }))) {
    const sha = createHash('sha256').update(PRIVACY_NOTICE_V1.ar + '\n' + PRIVACY_NOTICE_V1.fr).digest('hex');
    await prisma.privacyNoticeVersion.create({ data: { version: 1, contentAr: PRIVACY_NOTICE_V1.ar, contentFr: PRIVACY_NOTICE_V1.fr, sha256: sha } });
  }

  // built-in categories + published form v1
  const cats: Array<{ code: string; ar: string; fr: string; dar: string; dfr: string; icon: string; order: number; flag?: string }> = [
    { code: 'SERVICE_REQUEST', ar: 'طلب خدمة', fr: 'Demande de service', dar: 'اطلب إحدى خدماتنا الحالية.', dfr: 'Demandez un de nos services actuels.', icon: 'briefcase', order: 1 },
    { code: 'PROJECT_HOLDER', ar: 'حامل مشروع', fr: 'Porteur de projet', dar: 'قدّم مشروعك للمرافقة أو الاحتضان.', dfr: 'Soumettez votre projet pour être accompagné.', icon: 'lightbulb', order: 2 },
    { code: 'EXPERT', ar: 'خبير', fr: 'Expert', dar: 'انضم إلى شبكة خبرائنا.', dfr: "Rejoignez notre réseau d'experts.", icon: 'user-star', order: 3 },
    { code: 'TRAINER', ar: 'مكوّن', fr: 'Formateur', dar: 'شارك في تكوين رواد الأعمال.', dfr: 'Formez les entrepreneurs.', icon: 'presentation', order: 4 },
    { code: 'INVESTOR', ar: 'مستثمر', fr: 'Investisseur', dar: 'مخفي — في انتظار المصادقة القانونية.', dfr: 'Masqué — validation juridique en attente.', icon: 'handshake', order: 5, flag: 'FEATURE_INVESTOR_FORM' },
  ];
  const docTypesFor: Record<string, string[]> = {
    SERVICE_REQUEST: ['COMPANY_DOCUMENT', 'OTHER', 'SIGNED_CONTRACT'],
    PROJECT_HOLDER: ['BUSINESS_PLAN', 'FEASIBILITY_STUDY', 'PORTFOLIO', 'OTHER', 'SIGNED_CONTRACT'],
    EXPERT: ['CV', 'PORTFOLIO', 'OTHER', 'SIGNED_CONTRACT'],
    TRAINER: ['CV', 'TRAINING_PROGRAM', 'OTHER', 'SIGNED_CONTRACT'],
    INVESTOR: ['COMPANY_DOCUMENT', 'OTHER', 'SIGNED_CONTRACT'],
  };
  for (const c of cats) {
    const category = await prisma.category.upsert({
      where: { code: c.code },
      update: {},
      create: {
        code: c.code,
        kind: 'BUILTIN',
        nameAr: c.ar,
        nameFr: c.fr,
        descriptionAr: c.dar,
        descriptionFr: c.dfr,
        icon: c.icon,
        publicationFlag: c.flag ?? null,
        interviewRequired: c.code === 'EXPERT' || c.code === 'INVESTOR',
      },
    });
    for (const dt of docTypesFor[c.code])
      await prisma.documentTypeCategory.upsert({
        where: { documentTypeCode_categoryId: { documentTypeCode: dt, categoryId: category.id } },
        update: {},
        create: { documentTypeCode: dt, categoryId: category.id },
      });
    const existing = await prisma.form.findUnique({ where: { categoryId: category.id } });
    if (!existing) {
      const def = SEED_FORM_DEFINITIONS[c.code];
      const sha = createHash('sha256').update(canonicalJson(def)).digest('hex');
      const form = await prisma.form.create({
        data: { categoryId: category.id, currentDraft: def as object, status: 'DRAFT', visibleOnJoin: c.code !== 'INVESTOR', joinOrder: c.order },
      });
      const v = await prisma.formVersion.create({ data: { formId: form.id, versionNo: 1, definition: def as object, schemaSha256: sha } });
      await prisma.form.update({ where: { id: form.id }, data: { publishedVersionId: v.id, status: 'PUBLISHED' } });
    }
  }

  // site settings v1
  if (!(await prisma.siteSettingsVersion.findUnique({ where: { versionNo: 1 } })))
    await prisma.siteSettingsVersion.create({ data: { versionNo: 1, data: DEFAULT_SITE_SETTINGS as object } });

  // pages: drafts + version 1 (rendered by the worker's first site release)
  for (const p of SEED_PAGES) {
    let page = await prisma.page.findUnique({ where: { slug: p.slug } });
    if (!page) {
      page = await prisma.page.create({ data: { slug: p.slug, pageKind: 'SYSTEM', languages: 'AR_FR', status: 'PUBLISHED' } });
      for (const lang of ['AR', 'FR'] as const) {
        const d = p[lang];
        await prisma.pageDraft.create({ data: { pageId: page.id, language: lang, puckData: d.data as object, seoTitle: d.seoTitle, seoDescription: d.seoDescription } });
      }
      const v = await prisma.pageVersion.create({
        data: {
          pageId: page.id,
          versionNo: 1,
          data: { AR: p.AR, FR: p.FR } as object,
          renderStatus: 'PENDING',
        },
      });
      await prisma.page.update({ where: { id: page.id }, data: { publishedVersionId: v.id } });
    }
  }

  await prisma.idpEventSync.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });

  if (process.argv.includes('--demo')) await seedDemoSubmissions(prisma);
  console.log(`seed ok: ${n} countries, ${WILAYAS.length} wilayas, ${SECTORS.length} sectors, ${SERVICES.length} services, ${SEED_PAGES.length} pages`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
