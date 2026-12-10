// End-to-end check of the public submission flow against a running API (synthetic data only).
// Usage: node test/e2e/public-flow.mjs [baseUrl]
import { randomUUID } from 'node:crypto';
import { solveChallenge } from 'altcha-lib';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const API = `${BASE}/api/v1/public`;
let failures = 0;
const check = (name, cond, extra = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  — ' + extra : ''}`);
  if (!cond) failures++;
};

async function altcha() {
  const ch = await (await fetch(`${API}/anti-spam/challenge`)).json();
  const sol = await solveChallenge(ch.challenge, ch.salt, ch.algorithm, ch.maxnumber).promise;
  return Buffer.from(JSON.stringify({ algorithm: ch.algorithm, challenge: ch.challenge, number: sol.number, salt: ch.salt, signature: ch.signature })).toString('base64');
}

function pdf(text = 'AUBE DZ test document') {
  return Buffer.from(`%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Count 0/Kids[]>>endobj\n% ${text}\ntrailer<</Root 1 0 R>>\n%%EOF\n`);
}

async function upload(session, category, slot, buf, name = 'cv.pdf', type = 'application/pdf') {
  const fd = new FormData();
  fd.append('categoryCode', category);
  fd.append('uploadSlotKey', slot);
  fd.append('file', new Blob([buf], { type }), name);
  const r = await fetch(`${API}/uploads`, { method: 'POST', headers: { 'X-Form-Session': session }, body: fd });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}

const expertAnswers = (email) => ({
  applicant_type: 'PERSON',
  full_name: 'Exemple Fictif',
  email,
  phone: '+33612345678',
  whatsapp_same_as_phone: true,
  country_of_residence: 'FR',
  city: 'Lyon',
  preferred_language: 'FR',
  preferred_channel: 'WHATSAPP',
  specializations: ['FINANCE', 'STRATEGY'],
  sectors: ['TECH'],
  years_experience: 12,
  qualifications: 'Master finance (fictif)',
  experience_summary: 'Douze ans d’expérience fictive en conseil financier pour des PME, données de test uniquement.',
  languages: ['FR', 'AR'],
  engagement_type: ['CONSULTING'],
  availability: 'PART_TIME',
  remote_possible: true,
  privacy_ack: true,
  accuracy_declaration: true,
});

async function submit(key, body, antiSpam) {
  const r = await fetch(`${API}/submissions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
    body: JSON.stringify({ ...body, antiSpam: antiSpam ?? { altcha: await altcha(), hp: '', elapsedSeconds: 60 } }),
  });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}

const cfg = await (await fetch(`${API}/config`)).json();
const form = await (await fetch(`${API}/forms/EXPERT`)).json();
check('config lists 4 visible categories', cfg.categories.length === 4, cfg.categories.map((c) => c.code).join(','));
check('investor hidden', (await fetch(`${API}/forms/INVESTOR`)).status === 404);

// renamed .exe → .pdf rejected by magic bytes
const session = randomUUID();
const exe = await upload(session, 'EXPERT', 'cv', Buffer.concat([Buffer.from('MZ'), Buffer.alloc(200)]), 'virus.pdf');
check('renamed .exe rejected', exe.status === 400 && exe.body.code === 'UPLOAD_REJECTED', String(exe.status));

const up = await upload(session, 'EXPERT', 'cv', pdf());
check('PDF upload accepted', up.status === 201 && up.body.scanStatus === 'PENDING_SCAN', String(up.status));

const body = {
  categoryCode: 'EXPERT',
  formVersionId: form.formVersionId,
  language: 'FR',
  answers: expertAnswers(`expert-${Date.now()}@example.test`),
  uploadTokens: [{ token: up.body.uploadToken, slotKey: 'cv' }],
  privacyNoticeVersionId: cfg.privacyNotice.id,
};

// anti-spam
const hp = await submit(randomUUID(), body, { altcha: await altcha(), hp: 'http://spam', elapsedSeconds: 60 });
check('honeypot blocks', hp.status === 400 && hp.body.code === 'ANTI_SPAM_FAILED');
const fast = await submit(randomUUID(), body, { altcha: await altcha(), hp: '', elapsedSeconds: 3 });
check('minimum fill time blocks', fast.status === 400 && fast.body.code === 'ANTI_SPAM_FAILED');
const noPow = await submit(randomUUID(), body, { altcha: 'bogus', hp: '', elapsedSeconds: 60 });
check('invalid proof-of-work blocks', noPow.status === 400);

// token from another session refused
const other = await submit(randomUUID(), body);
check('upload token of another form session refused', other.status === 400 && other.body.code === 'UPLOAD_TOKEN_INVALID', other.body.code);

// wrong slot refused (D-62)
const s2 = randomUUID();
const up2 = await upload(s2, 'EXPERT', 'cv', pdf('x'));
const wrongSlot = await submit(s2, { ...body, uploadTokens: [{ token: up2.body.uploadToken, slotKey: 'other_documents' }] });
check('token used in another slot refused', wrongSlot.status === 400 && wrongSlot.body.code === 'UPLOAD_TOKEN_INVALID', wrongSlot.body.code);

// validation: France with no wilaya is fine; missing required field fails
const bad = await submit(randomUUID(), { ...body, uploadTokens: [], answers: { ...body.answers, full_name: '' } });
check('server validation (required name)', bad.status === 400 && bad.body.errors?.some((e) => e.key === 'full_name'));

// idempotency
const first = await submit(session, body);
check('submission created 201', first.status === 201 && /^AUBE-\d{4}-[0-9A-HJKMNP-TV-Z]{6}$/.test(first.body.reference ?? ''), JSON.stringify(first.body));
const replay = await submit(session, body);
check('retry returns same reference (200)', replay.status === 200 && replay.body.reference === first.body.reference);
const reuse = await submit(session, { ...body, answers: { ...body.answers, city: 'Paris' } });
check('same key + different payload → 422', reuse.status === 422 && reuse.body.code === 'IDEMPOTENCY_KEY_REUSED');
const consumed = await submit(randomUUID(), body);
check('consumed token cannot be reused', consumed.status === 400 && consumed.body.code === 'UPLOAD_TOKEN_INVALID');

// concurrent double-click
const s3 = randomUUID();
const b3 = { ...body, uploadTokens: [], answers: { ...body.answers, email: `dbl-${Date.now()}@example.test` } };
const [c1, c2] = await Promise.all([submit(s3, b3), submit(s3, b3)]);
const codes = [c1.status, c2.status].sort().join(',');
check('two concurrent requests → one submission', (codes === '200,201' || codes === '201,409') && (c1.body.reference ?? c2.body.reference) !== undefined, codes);

// service request with organization
const sr = await (await fetch(`${API}/forms/SERVICE_REQUEST`)).json();
const s4 = randomUUID();
const r4 = await submit(s4, {
  categoryCode: 'SERVICE_REQUEST',
  formVersionId: sr.formVersionId,
  language: 'AR',
  answers: {
    applicant_type: 'ORGANIZATION',
    full_name: 'سليم مثال',
    organization_name: 'Société Fictive SARL',
    role_in_organization: 'Gérant',
    email: `sr-${Date.now()}@example.test`,
    phone: '+213555000111',
    whatsapp_same_as_phone: true,
    country_of_residence: 'DZ',
    wilaya_id: '16',
    city: 'Hussein Dey',
    preferred_language: 'AR',
    preferred_channel: 'PHONE',
    services: ['DOMICILIATION', 'COMPANY_CREATION'],
    request_description: 'طلب تجريبي لتوطين مؤسسة وإنشائها (بيانات وهمية).',
    company_status: 'IN_CREATION',
    desired_timeline: 'ONE_MONTH',
    privacy_ack: true,
    accuracy_declaration: true,
  },
  uploadTokens: [],
  privacyNoticeVersionId: cfg.privacyNotice.id,
});
check('service request (organization, Algeria) created', r4.status === 201, JSON.stringify(r4.body).slice(0, 200));

// Algeria without wilaya rejected
const r5 = await submit(randomUUID(), { ...body, uploadTokens: [], answers: { ...body.answers, country_of_residence: 'DZ' } });
check('Algeria requires wilaya', r5.status === 400 && r5.body.errors?.some((e) => e.key === 'wilaya_id'));

console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
process.exit(failures ? 1 : 0);
