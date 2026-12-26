/** Lists every exported file in the service worker so the preview works offline after one visit. */
import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const all = (await readdir(dist, { recursive: true, withFileTypes: true }))
  .filter((f) => f.isFile())
  .map((f) => relative(dist, join(f.parentPath, f.name)).replaceAll('\\', '/'))
  .filter((f) => !['sw.js', 'metadata.json', 'index.html'].includes(f))
  .sort();
const html = await readFile(`${dist}index.html`);
const build = createHash('sha256').update(all.join('\n')).update(html).digest('hex').slice(0, 10);
const files = ['/', ...all.map((f) => `/${f}`)];
const sw = (await readFile(`${dist}sw.js`, 'utf8')).replace("const BUILD = 'dev';", `const BUILD = '${build}';`).replace('const FILES = [];', `const FILES = ${JSON.stringify(files)};`);
if (!sw.includes(build)) throw new Error('sw.js markers not found');
await writeFile(`${dist}sw.js`, sw);
console.log(`Offline cache lists ${files.length} files.`);
