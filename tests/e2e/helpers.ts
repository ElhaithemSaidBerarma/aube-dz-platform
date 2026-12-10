import { createHmac } from 'node:crypto';
import type { Page } from '@playwright/test';

/** RFC 6238 TOTP for the dev realm users (Keycloak stores the raw secret string; key = its UTF-8 bytes). */
export function totp(secret: string, at = Date.now()): string {
  const counter = Math.floor(at / 1000 / 30);
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const h = createHmac('sha1', Buffer.from(secret, 'utf8')).update(buf).digest();
  const o = h[h.length - 1] & 0xf;
  const code = ((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).toString().padStart(6, '0');
  return code;
}

export const ADMIN_URL = process.env.ADMIN_BASE ?? 'http://localhost:5174/admin/';
export const DEV_ADMIN = { username: 'admin1', password: 'Admin1-dev-password', totpSecret: 'aube-dev-totp-secret-01' };

let lastWindow = -1;
export async function adminLogin(page: Page, user = DEV_ADMIN) {
  await page.goto(ADMIN_URL);
  await page.waitForURL(/realms\/aube-dz/);
  await page.fill('#username', user.username);
  await page.fill('#password', user.password);
  await page.click('#kc-login');
  await page.waitForSelector('#otp');
  // Keycloak refuses re-use of a code: wait for a TOTP window not used by a previous login,
  // and avoid the last seconds of a window.
  for (;;) {
    const w = Math.floor(Date.now() / 30_000);
    if (w !== lastWindow && Date.now() % 30_000 < 27_000) break;
    await page.waitForTimeout(1000);
  }
  lastWindow = Math.floor(Date.now() / 30_000);
  await page.fill('#otp', totp(user.totpSecret));
  await page.click('#kc-login');
  await page.waitForURL(/localhost:5174\/admin/);
}
