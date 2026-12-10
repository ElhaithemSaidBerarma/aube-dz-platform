/* Replaces the drafts of the seeded system pages with the current seed content and publishes a new
 * version of each (previous versions stay in the history and can be restored from the admin).
 * Overwrites admin edits → requires --force. Then run: node scripts/rebuild-site.mjs
 * Usage: pnpm --filter @aube/api exec dotenv -e ../../.env -- tsx prisma/refresh-pages.ts --force [slug ...] */
import { PrismaClient } from '@prisma/client';
import { SEED_PAGES } from './seed-data/content';

const prisma = new PrismaClient({ datasourceUrl: process.env.DATABASE_MIGRATION_URL });

async function main() {
  if (!process.argv.includes('--force')) {
    console.error('This overwrites page drafts. Re-run with --force.');
    process.exit(2);
  }
  const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  for (const p of SEED_PAGES) {
    if (only.length && !only.includes(p.slug)) continue;
    const page = await prisma.page.findUnique({ where: { slug: p.slug } });
    if (!page) {
      console.log(`skip ${p.slug} (not found — run the seed)`);
      continue;
    }
    await prisma.$transaction(async (tx) => {
      for (const lang of ['AR', 'FR'] as const) {
        const d = p[lang];
        await tx.pageDraft.upsert({
          where: { pageId_language: { pageId: page.id, language: lang } },
          update: { puckData: d.data as object, seoTitle: d.seoTitle, seoDescription: d.seoDescription },
          create: { pageId: page.id, language: lang, puckData: d.data as object, seoTitle: d.seoTitle, seoDescription: d.seoDescription },
        });
      }
      const last = await tx.pageVersion.aggregate({ where: { pageId: page.id }, _max: { versionNo: true } });
      await tx.pageVersion.create({ data: { pageId: page.id, versionNo: (last._max.versionNo ?? 0) + 1, data: { AR: p.AR, FR: p.FR } as object } });
      await tx.page.update({ where: { id: page.id }, data: { status: 'PUBLISHED', rowVersion: { increment: 1 } } });
      await tx.auditEvent.create({ data: { actorType: 'SYSTEM', action: 'page.published', entityType: 'page', entityId: page.id, after: { source: 'refresh-pages' } } });
    });
    console.log(`refreshed ${p.slug}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
