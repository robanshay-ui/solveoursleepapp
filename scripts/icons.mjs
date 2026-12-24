/** Regenerates app icons from the sunrise mark. Needs Playwright on NODE_PATH. */
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = (n) => fileURLToPath(new URL(`../assets/${n}`, import.meta.url));
const mark = (w, c = '#DF5326') => `<svg width="${w}" viewBox="0 0 32 24" fill="${c}"><path d="M1 15a15 15 0 0 1 30 0ZM1 17h30v3H1zm5 5h20v2H6z"/></svg>`;
const browser = await chromium.launch();
for (const [name, size, bg, w] of [['icon.png', 1024, '#FFE3BF', 660], ['icon-foreground.png', 1024, 'transparent', 480], ['splash.png', 480, 'transparent', 440], ['favicon.png', 64, 'transparent', 60]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<body style="margin:0;width:100vw;height:100vh;display:grid;place-items:center;background:${bg}">${mark(w)}`);
  await page.screenshot({ path: out(name), omitBackground: bg === 'transparent' });
  await page.close();
}
await browser.close();
