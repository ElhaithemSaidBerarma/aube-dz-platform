// Admin API integration checks against the running dev stack (synthetic data only).
// Requires the DEV-ONLY Keycloak client "aube-dev-cli" (direct grant + TOTP).
// Usage (from apps/api): node test/e2e/admin-flow.mjs
import { createHmac, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { solveChallenge } from 'altcha-lib';

const BASE = 'http://localhost:3000';
const API = `${BASE}/api/v1`;
const KC = 'http://localhost:8080/realms/aube-dz/protocol/openid-connect/token';
let failures = 0;
const check = (name, cond, extra = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  — ' + extra : ''}`);
  if (!cond) failures++;
};
const sql = (q, role = 'postgres') => {
  const args = role === 'app' ? ['exec', '-e', 'PGPASSWORD=change_me', 'aube-dev-postgres-1', 'psql', '-h', 'localhost', '-U', 'aube_app', '-d', 'aube_app', '-tAc', q] : ['exec', 'aube-dev-postgres-1', 'psql', '-U', 'postgres', '-d', 'aube_app', '-tAc', q];
  try {
    return { ok: true, out: execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim() };
  } catch (e) {
    return { ok: false, out: String(e.stderr ?? e.message) };
  }
};

function totp(secret) {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const h = createHmac('sha1', Buffer.from(secret, 'utf8')).update(buf).digest();
  const o = h[h.length - 1] & 0xf;
  return ((h.readUInt32BE(o) & 0x7fffffff) % 1e6).toString().padStart(6, '0');
}
async function token(username, password, secret) {
  for (let i = 0; i < 3; i++) {
    const body = new URLSearchParams({ grant_type: 'password', client_id: 'aube-dev-cli', username, password, scope: 'openid' });
    if (secret) body.set('totp', totp(secret));
    const r = await fetch(KC, { method: 'POST', body });
    if (r.ok) return (await r.json()).access_token;
    await new Promise((res) => setTimeout(res, 31000)); // code already used in this window
  }
  throw new Error('token failed');
}

const T = await token('admin1', 'Admin1-dev-password', 'aube-dev-totp-secret-01');
const H = { Authorization: `Bearer ${T}`, 'Content-Type': 'application/json' };
const call = async (method, path, body, headers = H) => {
  const r = await fetch(`${API}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: r.status, body: json };
};

// ---------------------------------------------------------------- authentication / authorization
const noTok = await Promise.all(['/admin/dashboard', '/admin/submissions', '/admin/audit-events', '/admin/pages', '/admin/forms', '/admin/site-settings', '/admin/jobs/failed'].map((p) => fetch(`${API}${p}`).then((r) => r.status)));
check('admin routes return 401 without token', noTok.every((s) => s === 401), noTok.join(','));
const bad = await fetch(`${API}/admin/dashboard`, { headers: { Authorization: 'Bearer abc.def.ghi' } });
check('forged token refused (401)', bad.status === 401);
// user without the admin role → 403
execFileSync('docker', ['exec', 'aube-dev-keycloak-1', 'sh', '-c', '/opt/keycloak/bin/kcadm.sh config credentials --server http://localhost:8080 --realm master --user kcadmin --password kcadmin_dev >/dev/null 2>&1; /opt/keycloak/bin/kcadm.sh create users -r aube-dz -s username=norole -s enabled=true -s email=norole@example.test -s emailVerified=true -s firstName=No -s lastName=Role -s "requiredActions=[]" >/dev/null 2>&1; /opt/keycloak/bin/kcadm.sh set-password -r aube-dz --username norole --new-password Norole-dev-password-1 >/dev/null 2>&1; ID=$(/opt/keycloak/bin/kcadm.sh get users -r aube-dz -q username=norole --fields id --format csv --noquotes); /opt/keycloak/bin/kcadm.sh update users/$ID -r aube-dz -s "requiredActions=[]" >/dev/null 2>&1; true']);
const T2 = await token('norole', 'Norole-dev-password-1');
const forb = await fetch(`${API}/admin/submissions`, { headers: { Authorization: `Bearer ${T2}` } });
check('authenticated user without admin role → 403', forb.status === 403);

// ---------------------------------------------------------------- public helper to create submissions
const cfg = await (await fetch(`${API}/public/config`)).json();
async function altcha() {
  const ch = await (await fetch(`${API}/public/anti-spam/challenge`)).json();
  const sol = await solveChallenge(ch.challenge, ch.salt, ch.algorithm, ch.maxnumber).promise;
  return Buffer.from(JSON.stringify({ algorithm: ch.algorithm, challenge: ch.challenge, number: sol.number, salt: ch.salt, signature: ch.signature })).toString('base64');
}
async function submitPublic(code, answers, uploadTokens = [], key = randomUUID()) {
  const f = await (await fetch(`${API}/public/forms/${code}`)).json();
  const r = await fetch(`${API}/public/submissions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
    body: JSON.stringify({ categoryCode: code, formVersionId: f.formVersionId, language: 'FR', answers, uploadTokens, privacyNoticeVersionId: cfg.privacyNotice.id, antiSpam: { altcha: await altcha(), hp: '', elapsedSeconds: 60 } }),
  });
  return { status: r.status, body: await r.json() };
}
const stamp = Date.now();
const common = (email, name = 'Personne Test') => ({
  applicant_type: 'PERSON',
  full_name: name,
  email,
  phone: '+33611223344',
  whatsapp_same_as_phone: true,
  country_of_residence: 'FR',
  city: 'Marseille',
  preferred_language: 'FR',
  preferred_channel: 'EMAIL',
  privacy_ack: true,
  accuracy_declaration: true,
});
const expertAnswers = (email, name) => ({
  ...common(email, name),
  specializations: ['STRATEGY'],
  sectors: ['SERVICES'],
  years_experience: 8,
  qualifications: 'MBA fictif',
  experience_summary: 'Huit ans d’expérience fictive en stratégie pour des entreprises de services (test).',
  languages: ['FR'],
  engagement_type: ['MENTORING'],
  availability: 'ON_DEMAND',
  remote_possible: true,
});
const trainerAnswers = (email, name) => ({ ...common(email, name), training_topics: 'Création d’entreprise (test)', training_experience_years: 3, qualifications: 'Licence', formats: ['ONLINE'], languages: ['FR'], availability: 'PART_TIME' });

const uniqName = `Zorglub Testeur ${stamp}`;
const uniqEmail = `zorglub-${stamp}@example.test`;
const s1 = await submitPublic('EXPERT', expertAnswers(uniqEmail, uniqName));
const s2 = await submitPublic('TRAINER', trainerAnswers(uniqEmail, uniqName));
check('two public submissions created (same person data)', s1.status === 201 && s2.status === 201);
const find = async (ref) => (await call('GET', `/admin/submissions?q=${ref}&includeClosed=true`)).body.items[0];
const sub1 = await find(s1.body.reference);
const sub2 = await find(s2.body.reference);

// ---------------------------------------------------------------- status machine through the API
let d1 = (await call('GET', `/admin/submissions/${sub1.id}`)).body;
let r = await call('POST', `/admin/submissions/${sub1.id}/transitions`, { toStatus: 'COMPLETED', rowVersion: d1.rowVersion });
check('NEW → COMPLETED refused (422 SUBMISSION_INVALID_TRANSITION)', r.status === 422 && r.body.code === 'SUBMISSION_INVALID_TRANSITION');
r = await call('POST', `/admin/submissions/${sub1.id}/transitions`, { toStatus: 'REJECTED', rowVersion: d1.rowVersion });
check('REJECTED without reason → REASON_REQUIRED', r.status === 422 && r.body.code === 'REASON_REQUIRED');
r = await call('POST', `/admin/submissions/${sub1.id}/transitions`, { toStatus: 'UNDER_REVIEW', rowVersion: d1.rowVersion });
check('NEW → UNDER_REVIEW ok', r.status === 201 || r.status === 200);
r = await call('POST', `/admin/submissions/${sub1.id}/transitions`, { toStatus: 'CONTACTED', rowVersion: d1.rowVersion });
check('stale rowVersion → 409', r.status === 409 && r.body.code === 'ROW_VERSION_CONFLICT');
d1 = (await call('GET', `/admin/submissions/${sub1.id}`)).body;
r = await call('POST', `/admin/submissions/${sub1.id}/transitions`, { toStatus: 'ACCEPTED', rowVersion: d1.rowVersion });
check('accepting an Expert without interview → INTERVIEW_CONFIRMATION_REQUIRED', r.status === 422 && r.body.code === 'INTERVIEW_CONFIRMATION_REQUIRED');
r = await call('POST', `/admin/submissions/${sub1.id}/transitions`, { toStatus: 'ACCEPTED', interviewConfirmed: true, interviewHeldOn: '2099-01-01', rowVersion: d1.rowVersion });
check('interview date in the future refused', r.status === 422);
r = await call('POST', `/admin/submissions/${sub1.id}/transitions`, { toStatus: 'ACCEPTED', interviewConfirmed: true, interviewHeldOn: '2026-12-01', rowVersion: d1.rowVersion });
check('accepting with interview confirmation ok', r.status === 201 || r.status === 200);
const hist = (await call('GET', `/admin/submissions/${sub1.id}/history`)).body;
const accRow = hist.statuses.find((h) => h.toStatus === 'ACCEPTED');
check('interview confirmation + date stored in status history', accRow?.interviewConfirmed === true && String(accRow.interviewHeldOn).startsWith('2026-12-01'));

// ---------------------------------------------------------------- notes: append-only versions, concurrent edit
r = await call('POST', `/admin/submissions/${sub1.id}/notes`, { kind: 'CONTACT', body: `Entretien vidéo avec ${uniqName}`, contactChannel: 'VIDEO', contactDirection: 'OUTGOING', occurredAt: new Date().toISOString() });
const noteId = r.body.id;
r = await call('POST', `/admin/submissions/${sub1.id}/notes`, { kind: 'CONTACT', body: 'sans canal' });
check('contact note without channel refused', r.status === 400);
const notes = (await call('GET', `/admin/submissions/${sub1.id}/notes`)).body;
const rv = notes.find((n) => n.id === noteId).rowVersion;
const [e1, e2] = await Promise.all([
  call('POST', `/admin/notes/${noteId}/versions`, { body: `Version A ${uniqName}`, rowVersion: rv }),
  call('POST', `/admin/notes/${noteId}/versions`, { body: `Version B ${uniqName}`, rowVersion: rv }),
]);
check('two concurrent note edits: one succeeds, the other gets 409', [e1.status, e2.status].sort().join(',') === '201,409', `${e1.status},${e2.status}`);
const nv = (await call('GET', `/admin/submissions/${sub1.id}/notes`)).body.find((n) => n.id === noteId);
check('previous note version kept', nv.versions.length === 2);

// ---------------------------------------------------------------- duplicates: link and exact undo (D-53)
const dups = (await call('GET', `/admin/submissions/${sub2.id}/possible-duplicates`)).body;
const cand = dups.people.find((p) => p.submissions.some((s) => s.reference === s1.body.reference));
check('possible duplicate found (same email/phone/name)', !!cand && cand.reasons.includes('EMAIL'));
r = await call('POST', `/admin/people/${dups.personId}/link`, { targetPersonId: cand.id, reason: 'même personne (test)' });
check('link moves the submission to the existing person', r.status === 201 && r.body.moved === 1);
let d2 = (await call('GET', `/admin/submissions/${sub2.id}`)).body;
check('submission now points to the target person', d2.person.id === cand.id);
r = await call('POST', `/admin/people/${dups.personId}/unlink`, { reason: 'erreur (test)' });
d2 = (await call('GET', `/admin/submissions/${sub2.id}`)).body;
check('unlink re-points exactly the moved submission back', r.body.restored === 1 && d2.person.id === dups.personId);
const d1b = (await call('GET', `/admin/submissions/${sub1.id}`)).body;
check('the target person kept its own submission', d1b.person.id === cand.id);
// link again so the person has two submissions (shared-person anonymization rule)
await call('POST', `/admin/people/${dups.personId}/link`, { targetPersonId: cand.id, reason: 'même personne (test 2)' });

// ---------------------------------------------------------------- anonymization (D-49, D-59)
r = await call('POST', `/admin/submissions/${sub2.id}/anonymize`, { reason: 'demande (test)', confirmReference: 'WRONG' });
check('anonymization requires the exact reference', r.status === 400);
r = await call('POST', `/admin/submissions/${sub2.id}/anonymize`, { reason: 'demande (test)', confirmReference: s2.body.reference });
check('submission-level anonymization done', r.status === 200 && !!r.body.requestId, JSON.stringify(r.body));
const reqId = r.body.requestId;
d2 = (await call('GET', `/admin/submissions/${sub2.id}`)).body;
check('anonymized submission detached from the shared person (placeholder)', d2.person.isPlaceholder === true && d2.person.fullName === 'ANONYMIZED' && d2.person.id !== cand.id);
const d1c = (await call('GET', `/admin/submissions/${sub1.id}`)).body;
check('the other submission keeps the identifiable person', d1c.person.fullName === uniqName);
r = await call('POST', `/admin/submissions/${sub2.id}/anonymize`, { reason: 'again', confirmReference: s2.body.reference });
check('second anonymization changes nothing (idempotent)', r.body.alreadyAnonymized === true);

// person-level anonymization, then search the whole database for the test person
r = await call('POST', `/admin/people/${cand.id}/anonymize`, { reason: 'demande (test)', confirmName: uniqName });
check('person-level anonymization done', r.status === 200);
const leak = sql(`SELECT count(*) FROM (
  SELECT full_name t FROM people UNION ALL SELECT email_normalized FROM people UNION ALL SELECT search_text FROM submissions
  UNION ALL SELECT body FROM note_versions UNION ALL SELECT answers::text FROM submission_custom_answers
  UNION ALL SELECT before::text FROM audit_events UNION ALL SELECT after::text FROM audit_events
  UNION ALL SELECT to_address FROM email_outbox) x WHERE t ILIKE '%zorglub%' AND t ILIKE '%${stamp}%'`);
check('test person name/email found nowhere in the database', leak.ok && leak.out === '0', leak.out);
const ledgerPath = '../../var/privacy-ledger/ledger.jsonl';
check('anonymization appended to the external ledger', existsSync(ledgerPath) && readFileSync(ledgerPath, 'utf8').includes(reqId));

// database protections for the runtime role
const upd = sql(`UPDATE note_versions SET body='x' WHERE note_id='${noteId}'`, 'app');
check('runtime role cannot UPDATE note_versions', !upd.ok && /permission denied/.test(upd.out));
const updDoc = sql(`UPDATE document_versions SET original_filename='x'`, 'app');
check('runtime role cannot UPDATE document_versions filenames', !updDoc.ok && /permission denied/.test(updDoc.out));
const ae = sql(`DELETE FROM audit_events WHERE id = (SELECT min(id) FROM audit_events)`, 'app');
check('runtime role cannot DELETE audit_events', !ae.ok);
const ae2 = sql(`UPDATE audit_events SET action='x' WHERE id = (SELECT min(id) FROM audit_events)`);
check('even the owner cannot UPDATE audit_events (trigger)', !ae2.ok && /append-only/.test(ae2.out));
const delSub = sql(`DELETE FROM submissions WHERE id='${sub1.id}'`, 'app');
check('runtime role cannot DELETE submissions (BR-06)', !delSub.ok);

// ---------------------------------------------------------------- categories & form builder
const code = `PARTNER_${String(stamp).slice(-6).replace(/\d/g, (c) => 'ABCDEFGHIJ'[c])}`;
r = await call('POST', '/admin/categories', { code, nameAr: 'شريك', nameFr: 'Partenaire', descriptionAr: 'فئة تجريبية', descriptionFr: 'Catégorie de test', icon: 'handshake' });
check('custom category created with a draft form', r.status === 201 && !!r.body.formId);
const formId = r.body.formId;
const catId = r.body.id;
r = await call('POST', '/admin/categories', { code, nameAr: 'نسخة', nameFr: 'Doublon', icon: 'star' });
check('duplicate category code → 409 CATEGORY_CODE_TAKEN', r.status === 409 && r.body.code === 'CATEGORY_CODE_TAKEN');
let form = (await call('GET', `/admin/forms/${formId}`)).body;
const def = form.draft;
def.fields.push(
  { key: 'company_activity', type: 'long_text', step: 'details', role: 'custom', required: true, rules: { minLength: 10, maxLength: 500 }, label: { ar: 'نشاط مؤسستك', fr: 'Activité de votre entreprise' } },
  { key: 'partnership_type', type: 'single_choice', step: 'details', role: 'custom', required: true, display: 'radio', label: { ar: 'نوع الشراكة', fr: 'Type de partenariat' }, options: [{ code: 'SPONSOR', label: { ar: 'راعي', fr: 'Sponsor' } }, { code: 'SERVICE', label: { ar: 'خدمة', fr: 'Service' } }] },
  { key: 'brochure', type: 'file_upload', step: 'details', role: 'custom', required: false, documentType: 'OTHER', maxFiles: 1, label: { ar: 'مطوية', fr: 'Plaquette' } },
);
r = await call('PUT', `/admin/forms/${formId}/draft`, { definition: def, visibleOnJoin: true, joinOrder: 9, rowVersion: form.rowVersion });
check('form draft saved with custom questions + upload slot', r.status === 200);
const broken = structuredClone(def);
broken.fields = broken.fields.filter((f) => f.key !== 'email');
form = (await call('GET', `/admin/forms/${formId}`)).body;
r = await call('PUT', `/admin/forms/${formId}/draft`, { definition: broken, rowVersion: form.rowVersion });
r = await call('POST', `/admin/forms/${formId}/validate`);
check('validation reports a removed locked field', r.body.ok === false && r.body.issues.some((i) => i.key === 'email'));
form = (await call('GET', `/admin/forms/${formId}`)).body;
await call('PUT', `/admin/forms/${formId}/draft`, { definition: def, rowVersion: form.rowVersion });
r = await call('POST', `/admin/forms/${formId}/publish`);
check('custom form published (v1)', (r.status === 201 || r.status === 200) && r.body.versionNo === 1, JSON.stringify(r.body).slice(0, 200));
await new Promise((res) => setTimeout(res, 1500));
const pub = await submitPublic(code, { ...common(`partner-${stamp}@example.test`, 'Partenaire Fictif'), company_activity: 'Distribution de matériel de bureau (fictif)', partnership_type: 'SPONSOR' });
check('public submission on the new category accepted', pub.status === 201, JSON.stringify(pub.body));
const pubRow = await find(pub.body.reference);
check('new category submission listed and filterable', !!pubRow && pubRow.category.code === code);
const pubDetail = (await call('GET', `/admin/submissions/${pubRow.id}`)).body;
check('custom answers visible in the detail', pubDetail.answers.partnership_type === 'SPONSOR');
r = await call('DELETE', `/admin/categories/${catId}`);
check('published category cannot be deleted → 409 CATEGORY_ALREADY_PUBLISHED', r.status === 409 && r.body.code === 'CATEGORY_ALREADY_PUBLISHED');
r = await call('POST', `/admin/forms/${formId}/disable`);
check('form disabled', r.status === 201 || r.status === 200);
const gone = await fetch(`${API}/public/forms/${code}`);
check('disabled form no longer served publicly (404)', gone.status === 404);
const stillThere = (await call('GET', `/admin/submissions/${pubRow.id}`)).status;
check('existing submission stays visible after disabling', stillThere === 200);
r = await call('POST', `/admin/forms/${formId}/archive`);
check('form archived', r.status === 201 || r.status === 200);
// a never-published custom category can be deleted
const code2 = code.replace('PARTNER', 'TEMP');
r = await call('POST', '/admin/categories', { code: code2, nameAr: 'مؤقت', nameFr: 'Temporaire', icon: 'star' });
r = await call('DELETE', `/admin/categories/${r.body.id}`);
check('never-published custom category deleted', r.status === 200);

// investor form cannot be published while its flag is off (FB-05)
const forms = (await call('GET', '/admin/forms')).body;
const inv = forms.find((f) => f.category.code === 'INVESTOR');
r = await call('POST', `/admin/forms/${inv.id}/publish`);
check('INVESTOR form publish refused while FEATURE_INVESTOR_FORM=false', r.status === 422 && r.body.code === 'FORM_NOT_PUBLISHABLE');

// ---------------------------------------------------------------- page builder: sanitize + atomic publish
const pages = (await call('GET', '/admin/pages')).body;
const about = pages.find((p) => p.slug === 'about');
await call('POST', `/admin/pages/${about.id}/lock`);
let pd = (await call('GET', `/admin/pages/${about.id}`)).body;
const frDraft = pd.drafts.find((x) => x.language === 'FR');
const marker = `Texte vérifié ${stamp}`;
const newData = structuredClone(frDraft.puckData);
newData.content.unshift({ type: 'RichText', props: { id: `rt-${stamp}`, source: `## ${marker}\n<script>alert(1)</script><img src=x onerror=alert(1)>`, width: 'narrow', variant: 'plain', background: 'white' } });
r = await call('PUT', `/admin/pages/${about.id}/drafts/FR`, { puckData: newData, seoTitle: frDraft.seoTitle, seoDescription: frDraft.seoDescription, rowVersion: pd.rowVersion });
check('draft saved', r.status === 200);
check('script and onerror stripped on save', !JSON.stringify(r.body.data).match(/<script|onerror/i) && JSON.stringify(r.body.data).includes(marker));
r = await call('PUT', `/admin/pages/${about.id}/drafts/FR`, { puckData: { content: [{ type: 'RawHtml', props: { html: '<b>x</b>' } }], root: {} }, seoTitle: 'x', seoDescription: '', rowVersion: r.body.rowVersion });
check('unknown block refused (CONTENT_NOT_ALLOWED)', r.status === 422 && r.body.code === 'CONTENT_NOT_ALLOWED');
r = await call('POST', `/admin/pages/${about.id}/publish`);
check('page publish queued', r.status === 201 || r.status === 200);
let live = '';
for (let i = 0; i < 40; i++) {
  await new Promise((res) => setTimeout(res, 1500));
  live = await (await fetch(`${BASE}/fr/about/`)).text();
  if (live.includes(marker)) break;
}
check('published static page updated within a minute', live.includes(marker));
check('no script in published HTML except the module bundle', !/<script>alert|onerror=/i.test(live));
const st = (await call('GET', '/admin/releases/status')).body;
check('site release ACTIVE after publish', st.active?.status === 'ACTIVE');
// restore the original FR draft and republish (leave the demo page clean)
pd = (await call('GET', `/admin/pages/${about.id}`)).body;
r = await call('PUT', `/admin/pages/${about.id}/drafts/FR`, { puckData: frDraft.puckData, seoTitle: frDraft.seoTitle, seoDescription: frDraft.seoDescription, rowVersion: pd.rowVersion });
await call('POST', `/admin/pages/${about.id}/publish`);
await call('DELETE', `/admin/pages/${about.id}/lock`);

// preview token
r = await call('POST', `/admin/pages/${about.id}/preview-token`);
const prev = await fetch(`${API}/preview/${r.body.token}?lang=ar`);
check('private preview renders with a valid token', prev.status === 200 && (await prev.text()).includes('<title>'));
const prevBad = await fetch(`${API}/preview/${r.body.token}x?lang=ar`);
check('preview refused with a tampered token', prevBad.status === 404);

// ---------------------------------------------------------------- export & audit
const ex = await fetch(`${API}/admin/exports/submissions`, { method: 'POST', headers: H, body: JSON.stringify({ filter: { includeClosed: 'true' }, columns: ['reference', 'status', 'category'] }) });
const buf = Buffer.from(await ex.arrayBuffer());
check('export returns an .xlsx (zip) file', ex.status === 201 && buf.subarray(0, 2).toString() === 'PK');
const exBad = await call('POST', '/admin/exports/submissions', { filter: {}, columns: ['password'] });
check('export refuses columns outside the allow-list', exBad.status === 400);
const audit = (await call('GET', '/admin/audit-events?pageSize=100')).body.items.map((e) => e.action);
for (const a of ['export.created', 'person.anonymized', 'submission.anonymized', 'person.linked', 'person.unlinked', 'form.published', 'category.created', 'page.published', 'note.edited'])
  check(`audit contains ${a}`, audit.includes(a));
const dash = (await call('GET', '/admin/dashboard')).body;
const dbTotal = sql('SELECT count(*) FROM submissions').out;
check('dashboard total matches the database', String(dash.kpis.total) === dbTotal, `${dash.kpis.total} vs ${dbTotal}`);

console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
process.exit(failures ? 1 : 0);
