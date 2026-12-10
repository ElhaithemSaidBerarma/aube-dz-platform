import { Problem } from './errors';

/**
 * In-process sliding-window limiter (NFR-S8). One API process in Phase 1; Nginx adds
 * connection limits in front. Keys are hashed IPs, never raw addresses.
 */
const buckets = new Map<string, number[]>();

export function rateLimit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const arr = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (arr.length >= max) {
    const retry = Math.ceil((windowMs - (now - arr[0])) / 1000);
    throw new Problem(429, 'RATE_LIMITED', undefined, undefined, { 'Retry-After': String(retry) });
  }
  arr.push(now);
  buckets.set(key, arr);
}

setInterval(() => {
  const now = Date.now();
  for (const [k, v] of buckets) if (!v.some((t) => now - t < 3600_000)) buckets.delete(k);
}, 600_000).unref();
