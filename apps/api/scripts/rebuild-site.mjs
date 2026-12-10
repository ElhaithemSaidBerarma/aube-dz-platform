// Operator script: request a full site release (after a deployment, the renderer code changed).
// Usage: node scripts/rebuild-site.mjs   (reads DATABASE_URL from the repository .env)
import { config } from 'dotenv';
import { resolve } from 'node:path';
import PgBoss from 'pg-boss';
import pg from 'pg';

config({ path: resolve(process.cwd(), '../../.env'), quiet: true });
const url = process.env.DATABASE_URL;
const client = new pg.Client({ connectionString: url });
await client.connect();
const { rows } = await client.query(
  `INSERT INTO site_releases (id, release_no, reason, status) VALUES (gen_random_uuid(), (SELECT COALESCE(MAX(release_no),0)+1 FROM site_releases), 'deploy.rebuild', 'BUILDING') RETURNING id, release_no`,
);
await client.end();
const boss = new PgBoss({ connectionString: url, schema: 'pgboss', supervise: false, schedule: false });
await boss.start();
await boss.send('build-release', { releaseId: rows[0].id, pageVersionId: null });
await boss.stop({ graceful: false });
console.log(`release #${rows[0].release_no} requested`);
