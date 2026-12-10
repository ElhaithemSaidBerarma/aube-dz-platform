// Builds the Keycloak trusted-browser extension (D-70) with the Maven Docker image — no local Java needed.
// Usage: node infra/keycloak/build-extension.mjs [--if-missing]
// The dev compose file mounts target/aube-trusted-device.jar, so this must run before `docker compose up`.
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('./extensions/trusted-device', import.meta.url));
const jar = `${dir}/target/aube-trusted-device.jar`;
if (process.argv.includes('--if-missing') && existsSync(jar)) process.exit(0);

console.log('Building the Keycloak extension (first time downloads the Maven image)…');
const r = spawnSync('docker', ['run', '--rm', '-v', `${dir}:/src`, '-w', '/src', 'maven:3.9.9-eclipse-temurin-21', 'mvn', '-q', '-B', 'package'], { stdio: 'inherit' });
if (r.status !== 0 || !existsSync(jar)) {
  console.error('Extension build failed — is Docker Desktop running?');
  process.exit(1);
}
console.log('OK:', jar);
