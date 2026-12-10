import { existsSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';
import { config as loadDotenv } from 'dotenv';
import { z } from 'zod';

const repoRoot = process.env.REPO_ROOT ?? resolve(process.cwd(), '../..');
const envFile = resolve(repoRoot, '.env');
if (existsSync(envFile)) loadDotenv({ path: envFile, quiet: true } as never);

const bool = z.enum(['true', 'false']).transform((v) => v === 'true');
const path = z.string().transform((p) => (isAbsolute(p) ? p : resolve(repoRoot, p)));

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_MODE: z.enum(['api', 'worker']).default('api'),
  PORT: z.coerce.number().default(3000),
  LOG_LEVEL: z.string().default('info'),
  PUBLIC_SITE_URL: z.string().url(),
  ADMIN_SITE_URL: z.string().url(),
  CORS_ORIGINS: z.string().default(''),
  SERVE_PUBLIC_SITE: bool.default('false'),
  PUBLIC_SITE_DIR: path,
  RENDERER_DIR: path,
  FEATURE_INVESTOR_FORM: bool.default('false'),
  FEATURE_SHOW_PRICES: bool.default('false'),
  DATABASE_URL: z.string().min(1),
  KEYCLOAK_ISSUER_URL: z.string().url(),
  KEYCLOAK_INTERNAL_URL: z.string().url().optional(),
  KEYCLOAK_AUDIENCE: z.string().default('aube-api'),
  KEYCLOAK_ADMIN_WEB_CLIENT_ID: z.string().default('aube-admin-web'),
  KEYCLOAK_AUDIT_CLIENT_ID: z.string().default('aube-audit-reader'),
  KEYCLOAK_AUDIT_CLIENT_SECRET: z.string().default(''),
  KEYCLOAK_USER_ADMIN_CLIENT_ID: z.string().default('aube-user-admin'),
  KEYCLOAK_USER_ADMIN_CLIENT_SECRET: z.string().default(''),
  S3_ENDPOINT: z.string().url(),
  S3_REGION: z.string().default('dz-alg-1'),
  S3_FORCE_PATH_STYLE: bool.default('true'),
  S3_BUCKET: z.string(),
  S3_PUBLIC_MEDIA_BUCKET: z.string(),
  S3_ACCESS_KEY: z.string(),
  S3_SECRET_KEY: z.string(),
  UPLOAD_MAX_FILE_MB: z.coerce.number().default(10),
  UPLOAD_MAX_FILES: z.coerce.number().default(5),
  UPLOAD_TOKEN_TTL_HOURS: z.coerce.number().default(24),
  MEDIA_MAX_FILE_MB: z.coerce.number().default(5),
  CLAMAV_HOST: z.string().default('localhost'),
  CLAMAV_PORT: z.coerce.number().default(3310),
  ALTCHA_HMAC_KEY: z.string().min(8),
  ALTCHA_MAX_NUMBER: z.coerce.number().default(50000),
  FORM_MIN_FILL_SECONDS: z.coerce.number().default(20),
  RATE_LIMIT_SUBMISSIONS_PER_HOUR: z.coerce.number().default(5),
  RATE_LIMIT_UPLOADS_PER_HOUR: z.coerce.number().default(30),
  IP_HASH_PEPPER: z.string().min(8),
  PREVIEW_TOKEN_SECRET: z.string().min(8),
  RELEASES_TO_KEEP: z.coerce.number().default(5),
  PRIVACY_LEDGER_PATH: path,
  SMTP_ENABLED: bool.default('false'),
  SMTP_HOST: z.string().default(''),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_SECURE: bool.default('false'),
  SMTP_USER: z.string().default(''),
  SMTP_PASSWORD: z.string().default(''),
  SMTP_FROM: z.string().default('AUBE DZ <contact@aube-dz.com>'),
  ADMIN_NOTIFICATION_EMAIL: z.string().default(''),
  OPERATOR_ALERT_EMAIL: z.string().default(''),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  // eslint-disable-next-line no-console
  console.error('Invalid environment:', parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
  process.exit(1);
}
export const env = parsed.data;
export const REPO_ROOT = repoRoot;
export const FLAGS: Record<string, boolean> = {
  FEATURE_INVESTOR_FORM: env.FEATURE_INVESTOR_FORM,
  FEATURE_SHOW_PRICES: env.FEATURE_SHOW_PRICES,
};
export const isFlagOn = (flag: string | null | undefined) => !flag || FLAGS[flag] === true;
