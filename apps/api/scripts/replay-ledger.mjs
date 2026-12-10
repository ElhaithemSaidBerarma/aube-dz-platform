// Replays the external anonymization ledger after a restore (D-59, NFR-P4b).
// Every line calls privacy_redact again (idempotent), so data anonymized after the backup date never reappears.
// Usage: node scripts/replay-ledger.mjs /path/to/newest/ledger.jsonl
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { config } from 'dotenv';
import pg from 'pg';

config({ path: resolve(process.cwd(), '../../.env'), quiet: true });
const file = process.argv[2];
if (!file) {
  console.error('usage: replay-ledger.mjs <ledger.jsonl>');
  process.exit(2);
}
const lines = readFileSync(file, 'utf8').split('\n').filter(Boolean);
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
let ok = 0;
let missing = 0;
for (const line of lines) {
  const e = JSON.parse(line);
  const table = e.scope === 'SUBMISSION' ? 'submissions' : 'people';
  const exists = await client.query(`SELECT 1 FROM ${table} WHERE id = $1`, [e.target_id]);
  if (!exists.rowCount) {
    missing++; // created after the backup was taken? then it was never restored: nothing to redact
    continue;
  }
  await client.query('BEGIN');
  await client.query('SELECT privacy_redact($1, $2::uuid, $3::uuid, $4, NULL)', [e.scope, e.target_id, e.request_id, e.reason_code ?? 'LEDGER_REPLAY']);
  await client.query('UPDATE anonymization_log SET ledger_written_at = COALESCE(ledger_written_at, now()) WHERE request_id = $1', [e.request_id]);
  await client.query('COMMIT');
  ok++;
}
await client.end();
console.log(`ledger replay: ${ok} applied, ${missing} targets not present, ${lines.length} lines`);
