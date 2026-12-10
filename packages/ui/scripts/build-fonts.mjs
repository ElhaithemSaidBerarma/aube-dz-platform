// Converts the official TTF sources (assets/fonts) to WOFF2 (D-47 build rule).
// Output: packages/ui/fonts/*.woff2 (served from our own domain only) and a copy for the Keycloak theme.
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import wawoff2 from 'wawoff2';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../../..');
const out = resolve(here, '../fonts');
const kc = join(root, 'infra/keycloak/themes/aube/login/resources/fonts');

const jobs = [
  ['assets/fonts/tajawal/Tajawal-Medium.ttf', 'Tajawal-500.woff2'],
  ['assets/fonts/tajawal/Tajawal-Bold.ttf', 'Tajawal-700.woff2'],
  ['assets/fonts/tajawal/Tajawal-ExtraBold.ttf', 'Tajawal-800.woff2'],
  // Variable font; CSS restricts usage to weights 500–800.
  ['assets/fonts/montserrat/Montserrat[wght].ttf', 'Montserrat-var.woff2'],
];

await mkdir(out, { recursive: true });
await mkdir(kc, { recursive: true });
for (const [src, dst] of jobs) {
  const ttf = await readFile(join(root, src));
  const woff2 = await wawoff2.compress(ttf);
  await writeFile(join(out, dst), woff2);
  await copyFile(join(out, dst), join(kc, dst));
  console.log(`${dst}: ${(ttf.length / 1024).toFixed(0)} KB -> ${(woff2.length / 1024).toFixed(0)} KB`);
}
