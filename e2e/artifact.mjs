/** Checks dist-artifact/ in a sandboxed frame at a sub-path, with outside requests blocked. Run `npm run build:artifact` first. */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('../dist-artifact/', import.meta.url));
const types = { html: 'text/html', js: 'text/javascript', ttf: 'font/ttf', png: 'image/png' };
const missing = [];
const server = createServer(async (req, res) => {
  if (req.url === '/') return res.writeHead(200, { 'content-type': 'text/html' }).end('<body style="margin:0"><iframe sandbox="allow-scripts allow-same-origin allow-forms" src="/v/abc123/index.html" style="border:0;width:100vw;height:100vh"></iframe>');
  try {
    if (!req.url.startsWith('/v/abc123/')) throw 0;
    const body = await readFile(root + req.url.slice(10));
    res.writeHead(200, { 'content-type': types[req.url.split('.').pop()], 'content-security-policy': "default-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'" }).end(body);
  } catch {
    if (!req.url.includes('favicon')) missing.push(req.url);
    res.writeHead(404).end();
  }
}).listen(4198, '127.0.0.1');
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'America/New_York' })).newPage();
  page.setDefaultTimeout(8000);
  const problems = [];
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/favicon/.test(m.location().url) && !/escape its sandboxing/.test(m.text()) && problems.push(m.text().slice(0, 300)));
  page.on('pageerror', (e) => problems.push(`crash: ${e.message}`));
  await page.goto('http://127.0.0.1:4198/');
  const app = page.frameLocator('iframe');
  const see = (t) => app.getByText(t).filter({ visible: true }).first().waitFor();
  const tab = (n) => app.getByRole('tab', { name: n, exact: true }).filter({ visible: true }).click();
  const click = (n) => app.getByRole('button', { name: n }).filter({ visible: true }).first().click();
  const src = () => page.frames()[1].url();
  const start = src();
  await click('Explore the demo');
  await see('Last night’s record');
  assert.ok(await page.frames()[1].evaluate(() => document.fonts.check('16px Newsreader_300Light') && [...document.fonts].every((f) => f.status === 'loaded')), 'fonts load');
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/artifact.png` });
  await tab('Patterns');
  await see('38 minutes less on');
  await click('Look closer or pick other labels');
  await see('the 28 nights before last night.');
  await click('Back');
  await see('Three different questions');
  await tab('Tonight');
  await see('What the morning needs');
  await tab('League');
  await click('See how the group finished');
  await click('Publish my nickname');
  await see('Tied for first.');
  await page.reload();
  await see('Tied for first.'); // same screen, saved result
  await click('Back'); // no history after a reload, so Back goes to Today
  await see('Last night’s record');
  assert.equal(src(), start, 'the frame never changes address');
  assert.deepEqual(problems, []);
  assert.deepEqual(missing, []);
  console.log('ok   shared preview');
} finally {
  await browser.close();
  server.close();
}
