import { Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { env } from '../core/config';
import { AuditService, type Actor } from '../core/audit.service';
import { Problem, problems } from '../core/errors';
import { PrismaService } from '../core/prisma.service';
import { invalidateUserCache } from '../identity/auth';

/**
 * Admin account management through the Keycloak admin REST API (decision D-71), using the
 * confidential service client "aube-user-admin" (manage/view/query users only).
 * Keycloak stays the identity store: no password or TOTP secret ever reaches this API's database.
 */
interface KcUser {
  id: string;
  username: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  enabled: boolean;
  createdTimestamp?: number;
  requiredActions?: string[];
  attributes?: Record<string, string[]>;
}

const TRUST_EPOCH = 'aube_trust_epoch';

@Injectable()
export class AccountsService {
  private token: { value: string; exp: number } | null = null;
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private get realmBase() {
    const issuer = env.KEYCLOAK_INTERNAL_URL ?? env.KEYCLOAK_ISSUER_URL;
    return issuer.replace(/\/realms\/([^/]+)$/, '/admin/realms/$1');
  }

  private async kcToken(): Promise<string> {
    if (this.token && this.token.exp > Date.now() + 10_000) return this.token.value;
    if (!env.KEYCLOAK_USER_ADMIN_CLIENT_SECRET) throw new Problem(503, 'ACCOUNTS_NOT_CONFIGURED', 'KEYCLOAK_USER_ADMIN_CLIENT_SECRET missing');
    const issuer = env.KEYCLOAK_INTERNAL_URL ?? env.KEYCLOAK_ISSUER_URL;
    const r = await fetch(`${issuer}/protocol/openid-connect/token`, {
      method: 'POST',
      body: new URLSearchParams({ grant_type: 'client_credentials', client_id: env.KEYCLOAK_USER_ADMIN_CLIENT_ID, client_secret: env.KEYCLOAK_USER_ADMIN_CLIENT_SECRET }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) throw new Problem(503, 'ACCOUNTS_NOT_CONFIGURED', `keycloak token ${r.status}`);
    const j = (await r.json()) as { access_token: string; expires_in: number };
    this.token = { value: j.access_token, exp: Date.now() + j.expires_in * 1000 };
    return j.access_token;
  }

  private async kc<T = unknown>(method: string, path: string, body?: unknown): Promise<{ status: number; data: T; location: string | null }> {
    const r = await fetch(`${this.realmBase}${path}`, {
      method,
      headers: { Authorization: `Bearer ${await this.kcToken()}`, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
    if (r.status === 409) throw new Problem(409, 'ACCOUNT_EXISTS');
    if (r.status === 404) throw problems.notFound();
    if (r.status === 400) {
      const t = await r.text();
      if (t.includes('person-name-invalid')) throw new Problem(400, 'NAME_INVALID_CHARACTER');
      if (t.includes('invalid-email') || t.includes('invalidEmail')) throw new Problem(400, 'VALIDATION_FAILED', 'email');
      throw new Problem(400, 'VALIDATION_FAILED', t.includes('invalidPassword') ? 'password policy' : t.slice(0, 200));
    }
    if (!r.ok) throw new Problem(502, 'INTERNAL_ERROR', `keycloak ${r.status}`);
    const text = await r.text();
    return { status: r.status, data: (text ? JSON.parse(text) : null) as T, location: r.headers.get('location') };
  }

  /** Only accounts holding the realm role "admin" are managed here. */
  private async assertAdminAccount(id: string) {
    const roles = (await this.kc<Array<{ name: string }>>('GET', `/users/${id}/role-mappings/realm`)).data;
    if (!roles.some((r) => r.name === 'admin')) throw problems.notFound();
  }

  private tempPassword() {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    const bytes = randomBytes(16);
    let s = '';
    for (const b of bytes) s += alphabet[b % alphabet.length];
    return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}`;
  }

  async list() {
    const users = (await this.kc<KcUser[]>('GET', '/roles/admin/users?briefRepresentation=false&max=100')).data;
    const local = await this.prisma.user.findMany();
    const out = [];
    for (const u of users) {
      const creds = (await this.kc<Array<{ type: string }>>('GET', `/users/${u.id}/credentials`)).data;
      const l = local.find((x) => x.idpSubject === u.id);
      out.push({
        id: u.id,
        username: u.username,
        email: u.email ?? '',
        firstName: u.firstName ?? '',
        lastName: u.lastName ?? '',
        enabled: u.enabled,
        createdAt: u.createdTimestamp ? new Date(u.createdTimestamp).toISOString() : null,
        totpConfigured: creds.some((c) => c.type === 'otp'),
        pendingSetup: (u.requiredActions ?? []).length > 0,
        lastLoginAt: l?.lastLoginAt ?? null,
      });
    }
    return out.sort((a, b) => a.username.localeCompare(b.username));
  }

  async create(b: { username: string; email: string; firstName: string; lastName: string }, actor: Actor) {
    const temporaryPassword = this.tempPassword();
    const created = await this.kc('POST', '/users', {
      username: b.username,
      email: b.email,
      firstName: b.firstName,
      lastName: b.lastName,
      enabled: true,
      emailVerified: true,
      requiredActions: ['UPDATE_PASSWORD', 'CONFIGURE_TOTP'],
      credentials: [{ type: 'password', value: temporaryPassword, temporary: true }],
    });
    const id = created.location?.split('/').pop();
    if (!id) throw new Problem(502, 'INTERNAL_ERROR');
    const role = (await this.kc<{ id: string; name: string }>('GET', '/roles/admin')).data;
    await this.kc('POST', `/users/${id}/role-mappings/realm`, [role]);
    await this.prisma.$transaction((tx) => this.audit.record(tx, actor, 'account.created', 'account', null, null, { keycloakId: id }));
    return { id, username: b.username, temporaryPassword };
  }

  private async updateNames(id: string, b: { firstName?: string; lastName?: string; email?: string }) {
    const u = (await this.kc<KcUser>('GET', `/users/${id}`)).data;
    await this.kc('PUT', `/users/${id}`, { ...u, ...b });
    const displayName = `${b.firstName ?? u.firstName ?? ''} ${b.lastName ?? u.lastName ?? ''}`.trim() || u.username;
    await this.prisma.user.updateMany({ where: { idpSubject: id }, data: { displayName, ...(b.email ? { email: b.email.toLowerCase() } : {}) } });
    invalidateUserCache();
  }

  async update(id: string, b: { firstName?: string; lastName?: string; email?: string }, actor: Actor) {
    await this.assertAdminAccount(id);
    await this.updateNames(id, b);
    await this.prisma.$transaction((tx) => this.audit.record(tx, actor, 'account.updated', 'account', null, null, { keycloakId: id, fields: Object.keys(b) }));
    return { ok: true };
  }

  async updateOwn(sub: string, b: { firstName: string; lastName: string }, actor: Actor) {
    await this.updateNames(sub, b);
    await this.prisma.$transaction((tx) => this.audit.record(tx, actor, 'account.updated', 'account', null, null, { keycloakId: sub, fields: ['firstName', 'lastName'], self: true }));
    return { ok: true };
  }

  async setEnabled(id: string, enabled: boolean, actorSub: string, actor: Actor) {
    await this.assertAdminAccount(id);
    if (!enabled && id === actorSub) throw problems.unprocessable('CONFLICT', 'you cannot disable your own account');
    if (!enabled) {
      const others = (await this.list()).filter((a) => a.enabled && a.id !== id);
      if (others.length === 0) throw problems.unprocessable('CONFLICT', 'at least one active administrator is required');
    }
    const u = (await this.kc<KcUser>('GET', `/users/${id}`)).data;
    await this.kc('PUT', `/users/${id}`, { ...u, enabled });
    if (!enabled) await this.kc('POST', `/users/${id}/logout`); // revocation policy D-46
    await this.prisma.user.updateMany({ where: { idpSubject: id }, data: { status: enabled ? 'ACTIVE' : 'DISABLED' } });
    invalidateUserCache();
    await this.prisma.$transaction((tx) => this.audit.record(tx, actor, enabled ? 'account.enabled' : 'account.disabled', 'account', null, null, { keycloakId: id }));
    return { ok: true };
  }

  async resetPassword(id: string, actor: Actor) {
    await this.assertAdminAccount(id);
    const temporaryPassword = this.tempPassword();
    await this.kc('PUT', `/users/${id}/reset-password`, { type: 'password', value: temporaryPassword, temporary: true });
    await this.kc('POST', `/users/${id}/logout`);
    await this.prisma.$transaction((tx) => this.audit.record(tx, actor, 'account.password_reset', 'account', null, null, { keycloakId: id }));
    return { temporaryPassword };
  }

  /** Removes the TOTP device: the user enrols again at next login; all trusted browsers stop being valid. */
  async resetTotp(id: string, actor: Actor) {
    await this.assertAdminAccount(id);
    const creds = (await this.kc<Array<{ id: string; type: string }>>('GET', `/users/${id}/credentials`)).data;
    for (const c of creds.filter((x) => x.type === 'otp')) await this.kc('DELETE', `/users/${id}/credentials/${c.id}`);
    const u = (await this.kc<KcUser>('GET', `/users/${id}`)).data;
    await this.kc('PUT', `/users/${id}`, { ...u, requiredActions: [...new Set([...(u.requiredActions ?? []), 'CONFIGURE_TOTP'])] });
    await this.kc('POST', `/users/${id}/logout`);
    await this.prisma.$transaction((tx) => this.audit.record(tx, actor, 'account.totp_reset', 'account', null, null, { keycloakId: id }));
    return { ok: true };
  }

  /** Revokes every trusted browser of the account (D-70): the next login asks for the code again. */
  async forgetBrowsers(id: string, actor: Actor, checkAdmin = true) {
    if (checkAdmin) await this.assertAdminAccount(id);
    const u = (await this.kc<KcUser>('GET', `/users/${id}`)).data;
    await this.kc('PUT', `/users/${id}`, { ...u, attributes: { ...(u.attributes ?? {}), [TRUST_EPOCH]: [String(Date.now())] } });
    await this.prisma.$transaction((tx) => this.audit.record(tx, actor, 'account.browsers_forgotten', 'account', null, null, { keycloakId: id }));
    return { ok: true };
  }
}
