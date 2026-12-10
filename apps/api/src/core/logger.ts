import pino from 'pino';
import { env } from './config';

/** Pino JSON logs with redaction (NFR-S14): never tokens, passwords, contact details or document content. */
export const logger = pino({
  level: env.LOG_LEVEL,
  base: { mode: env.APP_MODE },
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'req.headers["x-form-session"]',
      'req.headers["idempotency-key"]',
      '*.email',
      '*.phone',
      '*.password',
      '*.token',
      '*.uploadToken',
      'err.config',
    ],
    censor: '[redacted]',
  },
});

export function maskEmail(e: string | null | undefined): string | null {
  if (!e) return null;
  const [u, d] = e.split('@');
  return `${u.slice(0, 1)}***@${d ?? ''}`;
}
