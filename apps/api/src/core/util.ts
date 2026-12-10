import { createHash, createHmac, randomBytes, randomInt } from 'node:crypto';
import type { Request } from 'express';
import { env } from './config';

export const sha256 = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');
export const ipHash = (ip: string | undefined) => (ip ? createHmac('sha256', env.IP_HASH_PEPPER).update(ip).digest('hex') : null);
export const clientIp = (req: Request) => req.ip ?? req.socket.remoteAddress ?? undefined;
export const randomToken = () => randomBytes(32).toString('base64url');

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
/** AUBE-YYYY-XXXXXX, 6 random Crockford base32 chars (FRM-11). */
export function newReference(now = new Date()): string {
  let s = '';
  for (let i = 0; i < 6; i++) s += CROCKFORD[randomInt(32)];
  return `AUBE-${now.getUTCFullYear()}-${s}`;
}

/** Today in Africa/Algiers as YYYY-MM-DD. */
export function todayAlgiers(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Algiers', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

export function normalizeEmail(e: string | null | undefined): string | null {
  return e ? e.trim().toLowerCase() : null;
}
export function normalizeName(n: string): string {
  return n
    .normalize('NFKD')
    .replace(/[̀-ًͯ-ٟ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function dateOnly(iso: string | null): Date | null {
  return iso ? new Date(`${iso}T00:00:00.000Z`) : null;
}
