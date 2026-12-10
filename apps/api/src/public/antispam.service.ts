import { Injectable } from '@nestjs/common';
import { createChallenge, verifySolution } from 'altcha-lib';
import { env } from '../core/config';
import { Problem } from '../core/errors';

/** Honeypot + minimum fill time + self-hosted ALTCHA proof-of-work (FRM-09, ADR-009). */
@Injectable()
export class AntiSpamService {
  private used = new Map<string, number>();

  async challenge() {
    return createChallenge({ hmacKey: env.ALTCHA_HMAC_KEY, maxNumber: env.ALTCHA_MAX_NUMBER, expires: new Date(Date.now() + 30 * 60_000) });
  }

  async check(a: { altcha: string; hp: string; elapsedSeconds: number }) {
    const fail = () => new Problem(400, 'ANTI_SPAM_FAILED');
    if (a.hp) throw fail();
    if (!(a.elapsedSeconds >= env.FORM_MIN_FILL_SECONDS)) throw fail();
    let ok = false;
    try {
      ok = await verifySolution(a.altcha, env.ALTCHA_HMAC_KEY, true);
    } catch {
      ok = false;
    }
    if (!ok) throw fail();
    // replay protection for 30 minutes
    const now = Date.now();
    for (const [k, t] of this.used) if (now - t > 30 * 60_000) this.used.delete(k);
    if (this.used.has(a.altcha)) throw fail();
    this.used.set(a.altcha, now);
  }
}
