/* Synthetic demo submissions (fictitious names, example.test emails). Dev only. */
import { randomInt } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ref = () => `AUBE-2026-${Array.from({ length: 6 }, () => CROCKFORD[randomInt(32)]).join('')}`;

const NAMES = [
  'سليم بوزيدي', 'نادية قاسمي', 'كريم منصوري', 'ياسين مرابط', 'إيمان بلعباس', 'Sofiane Haddad', 'Lina Meziane',
  'أمين شريف', 'Rania Benali', 'هشام زروقي', 'Nassim Kaci', 'سارة بن يوسف', 'Yacine Ait Ali', 'وليد حمدي',
  'Meriem Saadi', 'عبد الرحمن فرحات', 'Karima Ouali', 'Mehdi Brahimi', 'خديجة عيساوي', 'Anis Belkacem',
];
const STATUSES = ['NEW', 'NEW', 'NEW', 'UNDER_REVIEW', 'UNDER_REVIEW', 'CONTACTED', 'ACCEPTED', 'REJECTED', 'COMPLETED', 'WITHDRAWN'];

export async function seedDemoSubmissions(prisma: PrismaClient) {
  if ((await prisma.submission.count()) > 0) {
    console.log('demo: submissions already exist, skipped');
    return;
  }
  const notice = await prisma.privacyNoticeVersion.findFirstOrThrow({ orderBy: { version: 'desc' } });
  const cats = await prisma.category.findMany({ where: { code: { in: ['SERVICE_REQUEST', 'PROJECT_HOLDER', 'EXPERT', 'TRAINER'] } }, include: { form: true } });
  for (let i = 0; i < 40; i++) {
    const cat = cats[i % cats.length];
    const name = NAMES[i % NAMES.length];
    const abroad = i % 5 === 0;
    const daysAgo = randomInt(0, 60);
    const at = new Date(Date.now() - daysAgo * 86400000 - randomInt(0, 86400000));
    const status = STATUSES[i % STATUSES.length];
    const closed = ['REJECTED', 'COMPLETED', 'WITHDRAWN'].includes(status);
    const email = `demo${i + 1}@example.test`;
    const phone = abroad ? `+3360000${String(1000 + i).slice(-4)}` : `+21355500${String(1000 + i).slice(-4)}`;
    const person = await prisma.person.create({
      data: {
        fullName: name,
        emailNormalized: i % 13 === 7 ? 'demo1@example.test' : email,
        phoneE164: phone,
        countryCode: abroad ? 'FR' : 'DZ',
        wilayaId: abroad ? null : [16, 31, 9, 25, 19, 6][i % 6],
        city: abroad ? 'Lyon' : 'Hussein Dey',
        preferredLanguage: i % 3 === 0 ? 'FR' : 'AR',
        preferredChannel: (['PHONE', 'WHATSAPP', 'EMAIL'] as const)[i % 3],
      },
    });
    const s = await prisma.submission.create({
      data: {
        reference: ref(),
        categoryId: cat.id,
        formVersionId: cat.form!.publishedVersionId!,
        personId: person.id,
        applicantType: 'PERSON',
        status,
        language: i % 3 === 0 ? 'FR' : 'AR',
        privacyNoticeVersionId: notice.id,
        privacyAckAt: at,
        accuracyDeclaredAt: at,
        submittedAt: at,
        lastActivityAt: at,
        closedAt: closed ? new Date(at.getTime() + 86400000) : null,
        followUpAt: i % 7 === 0 ? new Date(Date.now() - 86400000 * (i % 3)) : null,
        searchText: [name, email, phone].join(' ').toLowerCase(),
      },
    });
    await prisma.submissionStatusHistory.create({ data: { submissionId: s.id, fromStatus: null, toStatus: 'NEW', createdAt: at } });
    if (status !== 'NEW')
      await prisma.submissionStatusHistory.create({
        data: {
          submissionId: s.id,
          fromStatus: 'NEW',
          toStatus: status,
          reason: closed && status !== 'COMPLETED' ? 'Démo' : null,
          reasonCode: status === 'REJECTED' ? 'OUT_OF_SCOPE' : status === 'WITHDRAWN' ? 'APPLICANT_REQUEST' : null,
          createdAt: new Date(at.getTime() + 3600000),
        },
      });
    if (cat.code === 'SERVICE_REQUEST') {
      await prisma.serviceRequestDetails.create({ data: { submissionId: s.id, companyStatus: 'NOT_CREATED', desiredTimeline: 'ONE_MONTH' } });
      await prisma.submissionService.create({ data: { submissionId: s.id, serviceCode: ['DOMICILIATION', 'COMPANY_CREATION', 'ADMIN_ADVICE'][i % 3] } });
    } else if (cat.code === 'PROJECT_HOLDER') {
      await prisma.projectHolderDetails.create({
        data: { submissionId: s.id, projectName: `Projet démo ${i + 1}`, sectorCode: ['AGRICULTURE', 'TECH', 'COMMERCE'][i % 3], projectStage: 'IDEA', estimatedBudgetRange: '1M_5M', selfFundingRange: 'LT_1M' },
      });
      await prisma.submissionMultiChoice.create({ data: { submissionId: s.id, fieldKey: 'support_needed', code: 'CREATION' } });
    } else if (cat.code === 'EXPERT') {
      await prisma.expertDetails.create({ data: { submissionId: s.id, yearsExperience: 5 + (i % 20) } });
      await prisma.submissionMultiChoice.create({ data: { submissionId: s.id, fieldKey: 'specializations', code: 'FINANCE' } });
      await prisma.submissionSector.create({ data: { submissionId: s.id, sectorCode: 'SERVICES' } });
    } else {
      await prisma.trainerDetails.create({ data: { submissionId: s.id, trainingTopics: 'Gestion, marketing digital' } });
      await prisma.submissionMultiChoice.create({ data: { submissionId: s.id, fieldKey: 'formats', code: 'ONLINE' } });
    }
    await prisma.submissionCustomAnswers.create({ data: { submissionId: s.id, formVersionId: cat.form!.publishedVersionId!, answers: {} } });
  }
  console.log('demo: 40 synthetic submissions created');
}
