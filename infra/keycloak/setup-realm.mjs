// Idempotent realm setup through the Keycloak admin REST API:
//  1. browser flow "aube-browser": cookie | (username+password → [browser not trusted → OTP → remember browser 30 days])  (D-70)
//  2. confidential client "aube-user-admin" (service account: manage/view/query users) used by the admin portal
//     "Accounts" settings (D-71). Its secret is set from KEYCLOAK_USER_ADMIN_CLIENT_SECRET.
// Usage (dev):  node infra/keycloak/setup-realm.mjs
// Usage (prod, via SSH tunnel to keycloak:8080):  KC_URL=http://127.0.0.1:8080/auth KC_ADMIN_PASSWORD=… KEYCLOAK_USER_ADMIN_CLIENT_SECRET=… node setup-realm.mjs
import { readFileSync, existsSync } from 'node:fs';

const envFile = new URL('../../.env', import.meta.url);
const fileEnv = existsSync(envFile) ? Object.fromEntries(readFileSync(envFile, 'utf8').split('\n').filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.split('=')[0], l.slice(l.indexOf('=') + 1).trim()])) : {};
const env = (k, d) => process.env[k] ?? fileEnv[k] ?? d;

const KC = env('KC_URL', 'http://localhost:8080');
const REALM = env('KC_REALM', 'aube-dz');
const ADMIN = env('KC_ADMIN_USER', 'kcadmin');
const PASS = env('KC_ADMIN_PASSWORD', env('KEYCLOAK_BOOTSTRAP_ADMIN_PASSWORD', 'kcadmin_dev'));
const USER_ADMIN_SECRET = env('KEYCLOAK_USER_ADMIN_CLIENT_SECRET', '');

// Keycloak can take a minute to start: wait for it (up to ~3 minutes).
let tok = null;
for (let i = 0; i < 90 && !tok; i++) {
  try {
    const r = await fetch(`${KC}/realms/master/protocol/openid-connect/token`, { method: 'POST', body: new URLSearchParams({ grant_type: 'password', client_id: 'admin-cli', username: ADMIN, password: PASS }) });
    const j = await r.json();
    if (j.access_token) tok = j;
    else if (r.status === 401) throw new Error('admin login failed: ' + JSON.stringify(j));
  } catch (e) {
    if (String(e.message).startsWith('admin login failed')) throw e;
  }
  if (!tok) {
    if (i === 0) console.log(`waiting for Keycloak at ${KC} …`);
    await new Promise((r) => setTimeout(r, 2000));
  }
}
if (!tok) throw new Error(`Keycloak not reachable at ${KC}`);
const H = { Authorization: `Bearer ${tok.access_token}`, 'Content-Type': 'application/json' };
const A = `${KC}/admin/realms/${REALM}`;
async function call(method, path, body) {
  const r = await fetch(`${A}${path}`, { method, headers: H, body: body ? JSON.stringify(body) : undefined });
  if (!r.ok && r.status !== 409) throw new Error(`${method} ${path} → ${r.status} ${await r.text()}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

// ---------------------------------------------------------------- 0. user profile: keep the admin-only attribute aube_trust_epoch
// Keycloak 26 drops undeclared attributes on update; ADMIN_EDIT keeps unmanaged attributes editable by admins only (never by users).
const profile = await call('GET', '/users/profile');
if (profile.unmanagedAttributePolicy !== 'ADMIN_EDIT') await call('PUT', '/users/profile', { ...profile, unmanagedAttributePolicy: 'ADMIN_EDIT' });
console.log('user profile: unmanaged attributes = ADMIN_EDIT');

// ---------------------------------------------------------------- 1. trusted-browser flow
const FLOW = 'aube-browser';
const realm = await call('GET', '');
const flows = await call('GET', '/authentication/flows');
if (flows.some((f) => f.alias === FLOW)) {
  if (realm.browserFlow === FLOW) await call('PUT', '', { browserFlow: 'browser' });
  const f = flows.find((x) => x.alias === FLOW);
  await call('DELETE', `/authentication/flows/${f.id}`);
}
await call('POST', '/authentication/flows', { alias: FLOW, providerId: 'basic-flow', topLevel: true, builtIn: false, description: 'AUBE DZ: TOTP only on browsers not trusted yet (30 days)' });
const add = (flow, provider) => call('POST', `/authentication/flows/${encodeURIComponent(flow)}/executions/execution`, { provider });
const sub = (flow, alias) => call('POST', `/authentication/flows/${encodeURIComponent(flow)}/executions/flow`, { alias, type: 'basic-flow', provider: 'registration-page-form', description: alias });
await add(FLOW, 'auth-cookie');
await sub(FLOW, 'aube-browser-forms');
await add('aube-browser-forms', 'auth-username-password-form');
await sub('aube-browser-forms', 'aube-browser-otp');
await add('aube-browser-otp', 'aube-browser-not-trusted');
await add('aube-browser-otp', 'auth-otp-form');
await add('aube-browser-otp', 'aube-remember-browser');
const req = {
  'auth-cookie': 'ALTERNATIVE',
  'aube-browser-forms': 'ALTERNATIVE',
  'auth-username-password-form': 'REQUIRED',
  'aube-browser-otp': 'CONDITIONAL',
  'aube-browser-not-trusted': 'REQUIRED',
  'auth-otp-form': 'REQUIRED',
  'aube-remember-browser': 'REQUIRED',
};
for (const e of await call('GET', `/authentication/flows/${FLOW}/executions`)) {
  const key = e.authenticationFlow ? e.displayName : e.providerId;
  if (req[key] && e.requirement !== req[key]) await call('PUT', `/authentication/flows/${FLOW}/executions`, { ...e, requirement: req[key] });
}
await call('PUT', '', { browserFlow: FLOW });
console.log(`flow "${FLOW}" created and bound as the browser flow`);

// ---------------------------------------------------------------- 2. user-admin service client
const CLIENT = 'aube-user-admin';
let client = (await call('GET', `/clients?clientId=${CLIENT}`))[0];
if (!client) {
  await call('POST', '/clients', { clientId: CLIENT, name: 'Admin portal — account management', enabled: true, publicClient: false, serviceAccountsEnabled: true, standardFlowEnabled: false, directAccessGrantsEnabled: false });
  client = (await call('GET', `/clients?clientId=${CLIENT}`))[0];
}
if (USER_ADMIN_SECRET) await call('PUT', `/clients/${client.id}`, { ...client, secret: USER_ADMIN_SECRET });
const sa = await call('GET', `/clients/${client.id}/service-account-user`);
const rm = (await call('GET', '/clients?clientId=realm-management'))[0];
const roles = (await call('GET', `/clients/${rm.id}/roles`)).filter((r) => ['manage-users', 'view-users', 'query-users', 'view-realm'].includes(r.name));
await call('POST', `/users/${sa.id}/role-mappings/clients/${rm.id}`, roles);
console.log(`client "${CLIENT}" ready${USER_ADMIN_SECRET ? ' (secret set)' : ' — set KEYCLOAK_USER_ADMIN_CLIENT_SECRET and re-run to set its secret'}`);
