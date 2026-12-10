import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { PATH_METADATA, METHOD_METADATA } from '@nestjs/common/constants';
import { PERMISSIONS } from '@aube/shared';
import { IS_PUBLIC, PERMISSION } from './auth';

process.env.PUBLIC_SITE_URL ??= 'http://localhost:3000';
process.env.ADMIN_SITE_URL ??= 'http://localhost:5174';
process.env.PUBLIC_SITE_DIR ??= 'var/public_site';
process.env.RENDERER_DIR ??= 'apps/web-public/dist';
process.env.DATABASE_URL ??= 'postgresql://x@localhost/x';
process.env.KEYCLOAK_ISSUER_URL ??= 'http://localhost:8080/realms/aube-dz';
process.env.S3_ENDPOINT ??= 'http://localhost:8333';
process.env.S3_BUCKET ??= 'b';
process.env.S3_PUBLIC_MEDIA_BUCKET ??= 'm';
process.env.S3_ACCESS_KEY ??= 'k';
process.env.S3_SECRET_KEY ??= 's';
process.env.ALTCHA_HMAC_KEY ??= 'test-altcha-key';
process.env.IP_HASH_PEPPER ??= 'test-pepper-1';
process.env.PREVIEW_TOKEN_SECRET ??= 'test-preview-1';
process.env.PRIVACY_LEDGER_PATH ??= 'var/ledger.jsonl';

/** "Every admin route declares a permission from technical/03 §3.3.1; route-permission test required." */
describe('route → permission matrix (D-45)', async () => {
  const { AdminController } = await import('../admin/admin.controller');
  const { CmsController } = await import('../cms/cms.controller');
  const { AccountsController } = await import('../accounts/accounts.controller');
  const routes: Array<{ route: string; permission: string | undefined; isPublic: boolean }> = [];
  for (const C of [AdminController, CmsController, AccountsController]) {
    const base = Reflect.getMetadata(PATH_METADATA, C) as string;
    const classPublic = Reflect.getMetadata(IS_PUBLIC, C) === true;
    for (const name of Object.getOwnPropertyNames(C.prototype)) {
      if (name === 'constructor') continue;
      const fn = C.prototype[name];
      const path = Reflect.getMetadata(PATH_METADATA, fn);
      if (path === undefined) continue;
      const method = Reflect.getMetadata(METHOD_METADATA, fn);
      routes.push({
        route: `${['GET', 'POST', 'PUT', 'DELETE', 'PATCH'][method] ?? method} /${base}/${path}`,
        permission: Reflect.getMetadata(PERMISSION, fn),
        isPublic: classPublic || Reflect.getMetadata(IS_PUBLIC, fn) === true,
      });
    }
  }

  it('found the admin routes', () => expect(routes.length).toBeGreaterThan(50));
  for (const r of routes)
    it(`${r.route} declares a valid permission and is not public`, () => {
      expect(r.isPublic).toBe(false);
      expect(PERMISSIONS as readonly string[]).toContain(r.permission);
    });

  it('matches the documented matrix for sensitive routes', () => {
    const p = (s: string) => routes.find((r) => r.route === s)?.permission;
    expect(p('POST /admin/submissions/:id/transitions')).toBe('submissions.decide');
    expect(p('GET /admin/documents/:documentId/versions/:versionId/content')).toBe('documents.read');
    expect(p('POST /admin/exports/submissions')).toBe('exports.create');
    expect(p('POST /admin/submissions/:id/anonymize')).toBe('privacy.anonymize');
    expect(p('POST /admin/people/:id/anonymize')).toBe('privacy.anonymize');
    expect(p('GET /admin/audit-events')).toBe('audit.read');
    expect(p('PUT /admin/site-settings')).toBe('settings.manage');
    expect(p('POST /admin/forms/:id/publish')).toBe('forms.publish');
    expect(p('POST /admin/pages/:id/publish')).toBe('cms.publish');
    expect(p('POST /admin/categories')).toBe('categories.manage');
    expect(p('POST /admin/accounts')).toBe('users.manage');
    expect(p('POST /admin/accounts/:id/disable')).toBe('users.manage');
  });
});
