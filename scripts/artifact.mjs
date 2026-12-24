/**
 * Turns dist/ into dist-artifact/, a copy that runs in a sandboxed frame at an unknown address.
 * Files load by relative path, and routes live in memory because the frame does not keep them.
 */
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const [dist, out] = [`${root}dist/`, `${root}dist-artifact/`];
await rm(out, { recursive: true, force: true });
await mkdir(out);

const js = `${dist}_expo/static/js/web/`;
const bundles = await readdir(js);
if (bundles.length !== 1) throw new Error(`Expected one bundle, found ${bundles.length}. Is asyncRoutes off?`);
let app = await readFile(js + bundles[0], 'utf8');
const swap = (from, to) => {
  if (!app.includes(from)) throw new Error(`Not in the bundle any more: ${from}`);
  app = app.replaceAll(from, to);
};
swap('window.location', 'window.__route.location');
swap('window.history', 'window.__route.history');

// Copy only the assets the bundle names, under short paths.
const used = new Set([...app.matchAll(/"(\/assets\/[^"]+\.(?:ttf|png))"/g)].map((m) => m[1]));
await mkdir(`${out}assets`);
for (const path of used) {
  const short = `assets/${path.split('/').pop().replace(/[^\w.-]/g, '_')}`;
  await cp(dist + path.slice(1), out + short);
  app = app.replaceAll(`"${path}"`, `"${short}"`);
}
await writeFile(`${out}app.js`, app);

await writeFile(
  `${out}route.js`,
  `// In-memory stand-in for the address bar. The current screen survives a reload in the same tab.
{
  const KEY = 'daybreak-preview-route';
  const ORIGIN = 'https://daybreak.invalid';
  let start = '/';
  try { start = sessionStorage.getItem(KEY) || '/'; } catch {}
  const entries = [{ state: null, url: new URL(start, ORIGIN) }];
  let at = 0;
  const set = (i, state, to) => {
    entries[i] = { state, url: to == null ? entries[at].url : new URL(to, entries[at].url) };
    at = i;
    remember();
  };
  const remember = () => { try { sessionStorage.setItem(KEY, entries[at].url.href.slice(ORIGIN.length)); } catch {} };
  const location = { reload: () => window.location.reload(), assign: (to) => location.replace(to), replace: (to) => { set(at, null, to); window.location.reload(); }, toString: () => entries[at].url.href };
  for (const k of ['href', 'origin', 'protocol', 'host', 'hostname', 'port', 'pathname', 'search', 'hash']) Object.defineProperty(location, k, { get: () => entries[at].url[k] });
  const go = (n) => setTimeout(() => {
    if (!n || !entries[at + n]) return;
    at += n;
    remember();
    dispatchEvent(new PopStateEvent('popstate', { state: entries[at].state }));
  });
  const history = {
    get state() { return entries[at].state; },
    get length() { return entries.length; },
    pushState: (state, _, to) => { entries.length = at + 1; set(at + 1, state, to); },
    replaceState: (state, _, to) => set(at, state, to),
    go, back: () => go(-1), forward: () => go(1),
  };
  window.__route = { location, history };
  window.__DAYBREAK_ARTIFACT__ = true;
}
`,
);

const html = await readFile(`${dist}index.html`, 'utf8');
const style = html.match(/<style id="expo-reset">[\s\S]*?<\/style>/)[0];
await writeFile(
  `${out}index.html`,
  `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Daybreak</title>
<meta name="claude:search" content="Working preview of Daybreak, a phone-sized sleep planner and pattern finder with a five-night league among friends. People can log a night, plan tonight, compare labelled nights and play a week against made-up players. Sunrise landscapes, a dusk planning screen and a paper-style score sheet. Similar to a sleep tracker or sleep diary app.">
${style}
</head>
<body>
<noscript>Daybreak needs JavaScript.</noscript>
<div id="root"></div>
<script src="route.js" defer></script>
<script src="app.js" defer></script>
</body>
</html>
`,
);
console.log(`dist-artifact: ${used.size + 3} files`);
