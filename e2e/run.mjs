/**
 * Browser checks against the exported web build. Run `npm run build:web` first.
 * Playwright comes from NODE_PATH or a local install. Filter with: node e2e/run.mjs league
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const PORT = 4199;
const URL_ = `http://localhost:${PORT}`;
const shots = process.env.SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const server = spawn(process.execPath, [fileURLToPath(new URL('../scripts/serve.mjs', import.meta.url))], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
process.on('exit', () => server.kill());
for (let i = 0; i < 50; i++) if (await fetch(URL_).then(() => true, () => new Promise((r) => setTimeout(() => r(false), 100)))) break;

const browser = await chromium.launch();
const NY = (s) => new Date(`${s}-05:00`);

async function open({ at, width = 390, height = 844, sw = 'block' } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, timezoneId: 'America/New_York', serviceWorkers: sw });
  ctx.setDefaultTimeout(6000);
  const page = await ctx.newPage();
  const problems = [];
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/Service Worker|ERR_INTERNET_DISCONNECTED/.test(m.text()) && problems.push(m.text().slice(0, 300)));
  page.on('pageerror', (e) => problems.push(`crash: ${e.message}`));
  if (at) await page.clock.setFixedTime(NY(at));
  await page.goto(URL_);
  const button = (name, o = {}) => page.getByRole('button', { name, ...o }).filter({ visible: true }).first();
  const tab = (name) => page.getByRole('tab', { name, exact: true }).filter({ visible: true }).click();
  const see = (text) => page.getByText(text).filter({ visible: true }).first().waitFor();
  const gone = async (text) => assert.equal(await page.getByText(text).filter({ visible: true }).count(), 0, `should not show: ${text}`);
  const radio = (group, name) => page.getByRole('radiogroup', { name: group }).filter({ visible: true }).getByRole('radio', { name, exact: true }).click();
  const repo = (key) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null')?.data ?? null, `daybreak:${key}`);
  const time = async (label, text, half) => {
    const box = page.getByRole('textbox', { name: new RegExp(`^${label}, [ap]m`) }).filter({ visible: true });
    await box.fill(`${text} ${half}`);
    await box.press('Enter');
  };
  const demo = async () => {
    await button('Explore the demo').click();
    await see('Last night’s record');
  };
  const local = async () => {
    await button('Start my own').click();
    await see('Skip it and plan tonight');
  };
  const go = async (path) => {
    await page.goto(URL_ + path);
    await page.waitForLoadState('networkidle');
  };
  const advance = async (name) => {
    await go('/demo');
    await button(name).click();
    await see(/It’s now/);
  };
  return { ctx, page, problems, button, tab, see, gone, radio, repo, time, demo, local, go, advance };
}

// Seven plot columns cannot each be 44 wide on a 320 screen. The full-size earlier and later buttons do the same job.
const LAYOUT = ['/', '/patterns', '/league', '/tonight', '/log', '/night/2026-12-21', '/night/2026-12-15', '/compare?a=home&b=away-game', '/experiment/new', '/league/new', '/league/lg_demo_past', '/league/lg_demo_shared', '/profile', '/health', '/demo', '/concept'];

const layout = (width, scale) => async () => {
  const t = await open({ width });
  await t.demo();
  if (scale !== 1) await t.page.evaluate((s) => { const k = 'daybreak:demo:settings'; const v = JSON.parse(localStorage[k]); v.data.textScale = s; localStorage[k] = JSON.stringify(v); }, scale);
  await t.go('/league/new');
  await t.button('Create the group').click();
  await t.see('Nights this week').catch(() => t.see('Pick five nights'));
  const slate = new URL(t.page.url());
  const found = [];
  for (const path of [...LAYOUT, slate.pathname + slate.search]) {
    await t.go(path);
    await t.page.waitForTimeout(120);
    found.push(...(await t.page.evaluate(([path]) => {
      const out = [];
      const shown = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !e.closest('[aria-hidden=true]');
      for (const e of document.querySelectorAll('*')) {
        if (!shown(e) || e.closest('svg')) continue;
        const r = e.getBoundingClientRect();
        if (!r.width) continue;
        let scroller = e.parentElement;
        while (scroller && !(scroller.scrollWidth > scroller.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(scroller).overflowX))) scroller = scroller.parentElement;
        if (r.right > innerWidth + 1 && !scroller) out.push(`${path} off screen: ${e.textContent.slice(0, 40)}`);
        const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
        if (own && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow === 'hidden') out.push(`${path} cut off: ${e.textContent.slice(0, 40)}`);
        if (e.matches('[role=button],[role=radio],[role=checkbox],[role=tab],input:not([type=checkbox])') && (r.height < 43.5 || r.width < (path === '/patterns' && r.height > 150 ? 30 : 43.5))) out.push(`${path} small target ${Math.round(r.width)}x${Math.round(r.height)}: ${e.getAttribute('aria-label') ?? e.textContent.slice(0, 40)}`);
      }
      return [...new Set(out)];
    }, [path])));
    if (shots) await t.page.screenshot({ path: `${shots}/${width}-${scale}${path.replace(/[^a-z0-9]+/gi, '_')}.png` });
  }
  assert.deepEqual(found, []);
  return t;
};

const tests = {
  'plan: the lift, the late bus, a revision and a restart': async () => {
    const t = await open({ at: '2026-12-23T17:00:00' });
    await t.local();
    await t.tab('Tonight');
    await t.tab('First obligation');
    await t.page.getByRole('textbox', { name: 'First obligation' }).fill('Lift');
    await t.time('Starts at', '7:30', 'am');
    for (const x of ['6:45 am', '10:45 pm', '10:15 pm', 'No alarm will be set']) await t.see(x);
    await t.button('Add something that runs late').click();
    await t.page.getByRole('textbox', { name: 'Late event', exact: true }).fill('Bus back');
    await t.time('Late event done by', '11:40', 'pm');
    await t.see('Bus back runs 85 minutes into wind-down, 55 past lights out.');
    await t.see('Nothing has been moved');
    await t.page.reload();
    await t.see('Bus back runs 85 minutes');
    await t.button(/Lights out at 12:10/).click();
    await t.gone(/Bus back runs/);
    await t.see('6:45 am');
    await t.button('Use this plan tonight').click();
    await t.see('Saved on this device. No alarm is set.');
    const p = (await t.repo('local:plans'))['2026-12-23'];
    assert.equal(p.status, 'saved');
    assert.deepEqual(p.input.obligation, { label: 'Lift', clock: '07:30', bufferMin: 45 });
    assert.equal(p.input.lateEvent.clock, '23:40');
    await t.button('Cancel this plan').click();
    assert.equal((await t.repo('local:plans'))['2026-12-23'].status, 'cancelled');
    return t;
  },

  'personal loop offline: plan, restart, log, correct, reuse, delete': async () => {
    const t = await open({ at: '2026-12-23T17:00:00', sw: 'allow' });
    await t.local();
    await t.page.evaluate(() => navigator.serviceWorker.ready);
    await t.page.waitForFunction(() => navigator.serviceWorker.controller);
    await t.ctx.setOffline(true);
    await t.page.goto(`${URL_}/tonight`);
    await t.button('Use this plan tonight').click();
    await t.see('Saved on this device');
    await t.page.clock.setFixedTime(NY('2026-12-24T08:00:00'));
    await t.page.goto(URL_);
    await t.see('How did Wednesday night go?');
    await t.button('Log last night').click();
    await t.button('Save this morning').click();
    await t.see('Add at least one thing before saving.');
    await t.radio('Tried to sleep', 'About');
    await t.time('Tried to sleep', '12:08', 'am');
    await t.see('Thu 12:08 am');
    await t.radio('Put things away', 'Don’t know');
    await t.button('Add the times').click();
    await t.time('Fell asleep', '12:20', 'am');
    await t.time('Woke up', '11:00', 'pm');
    await t.button('Save this morning').click();
    await t.see('One of these times hasn’t happened yet.');
    await t.time('Woke up', '7:20', 'am');
    await t.radio('Morning energy', 'Okay');
    await t.page.getByRole('checkbox', { name: 'Late shift' }).click();
    await t.button('Save this morning').click();
    await t.see('Last night, estimated sleep');
    await t.page.reload();
    await t.see('About 12:08 am');
    await t.tab('Patterns');
    await t.see('1 of 7 nights, 6 missing');
    await t.page.goto(`${URL_}/night/2026-12-23`);
    await t.see('7h');
    await t.button('Correct this record').click();
    await t.page.getByRole('checkbox', { name: 'Late shift' }).click();
    await t.page.getByRole('textbox', { name: 'New label' }).fill('Exam eve');
    await t.button('Add').click();
    await t.button('Save changes').click();
    await t.see('Exam eve');
    assert.deepEqual((await t.repo('local:tagLinks'))['2026-12-23'], ['exam-eve']);
    await t.page.goto(`${URL_}/tonight?reuse=2026-12-23`);
    await t.see('Reuse the timing from Thu, Dec 24?');
    await t.time('Wake up', '6:10', 'am');
    await t.button('Use this timing').click();
    await t.see('Timing copied. Wake-up unchanged.');
    assert.equal((await t.repo('local:plans'))['2026-12-24'].input.wakeClock, '06:10');
    await t.page.goto(`${URL_}/night/2026-12-23`);
    await t.button('Delete this record').click();
    await t.button('Delete record').click();
    await t.page.goto(URL_);
    await t.see('How did Wednesday night go?');
    assert.deepEqual(await t.repo('local:logs'), {});
    return t;
  },

  'patterns: brief numbers, recalculation and deleted labels': async () => {
    const t = await open();
    await t.demo();
    await t.see('+54m against your prior six recorded nights');
    await t.page.getByLabel('8 hours 12 minutes estimated sleep').waitFor();
    await t.tab('Patterns');
    await t.see('7h 26m');
    await t.see('38 minutes less on “Away game” nights');
    await t.page.getByRole('button', { name: /^Night into Tue, Dec 22/ }).first().click();
    await t.see('Into Tue, Dec 22, 6h 35m');
    await t.button('Show list').click();
    await t.see('Fri, Dec 18');
    await t.button('Show plot').click();
    await t.tab('28 nights');
    await t.see('28 of 28 nights');
    await t.button('Earlier night').click();
    await t.go('/compare?a=home&b=away-game');
    await t.see('18 of 18 measured');
    await t.see('6 of 6 measured');
    await t.page.getByRole('switch', { name: 'Only nights with a similar wake-up' }).click();
    await t.see('4 of 4 measured');
    await t.button('Reuse 40m wind-down, 8h in bed').click();
    await t.see('40m of wind-down');
    await t.button('Use this timing').click();
    await t.see('10:50 pm');
    await t.go('/compare?a=home&b=away-game');
    await t.button('Set this up for every Away game night?').click();
    await t.see('This is a concept. It isn’t built');
    await t.go('/night/2026-12-21');
    await t.button('Delete this record').click();
    await t.button('Delete record').click();
    await t.go('/patterns');
    await t.see('6 of 7 nights, 1 missing');
    await t.go('/profile');
    await t.page.getByRole('button', { name: 'Remove', exact: true }).nth(1).click();
    await t.see('Remove “Away game”? It comes off 5 nights');
    await t.button('Remove label').click();
    await t.go('/patterns');
    await t.see('Compare similar nights');
    await t.gone(/Away game/);
    return t;
  },

  'experiment: five nights, records, decision': async () => {
    const t = await open();
    await t.demo();
    await t.go('/experiment/new?tag=away-game');
    await t.radio('Ideas', 'Pack before the trip back');
    for (const d of ['Fri, Dec 25', 'Sat, Dec 26', 'Mon, Dec 28', 'Tue, Dec 29', 'Thu, Dec 31']) await t.page.getByRole('checkbox', { name: d }).click();
    await t.button('Start the experiment').click();
    await t.see('0 of 5 answered so far.');
    const url = new URL(t.page.url()).pathname;
    for (let i = 0; i < 8; i++) await t.advance('Go to the next morning');
    await t.go('/');
    await t.see('Five nights are in.');
    await t.go(url);
    await t.see(/with the change, 7h 02m before/);
    await t.button('Keep it').click();
    await t.see('Finished. You chose to keep.');
    return t;
  },

  'league: publish, withdraw, rematch, lock, play, close': async () => {
    const t = await open();
    await t.demo();
    await t.tab('League');
    await t.button('See how the group finished').click();
    await t.button('Publish my nickname and rank').click();
    await t.see('Tied for first.');
    await t.gone(/Ferris|Lowkey/);
    await t.page.getByLabel('You, tied for rank 1').waitFor();
    await t.button('Withdraw my result').click();
    await t.see('This result was withdrawn.');
    await t.gone(/Juniper/);
    await t.button('Start a rematch').click();
    await t.see('Pick five nights');
    await t.page.getByRole('checkbox', { name: 'Thu, Dec 31' }).click();
    await t.button('Pick 1 more night').waitFor();
    await t.page.getByRole('checkbox', { name: 'Fri, Jan 1' }).click();
    await t.button('Sun, Dec 27, edit').click();
    await t.time('Lights out', '5:00', 'pm');
    await t.see('Targets have to come after the shared deadline');
    await t.time('Lights out', '12:50', 'am');
    await t.see('later than your usual');
    await t.time('Lights out', '11:15', 'pm');
    await t.button('Review all five').click();
    await t.button('Lock all five nights').click();
    await t.see('Locked in. The first night is Sun, Dec 27.');
    const id = new URL(t.page.url()).pathname.split('/').pop();
    assert.equal((await t.repo('demo:memberships'))[id].consent, null);
    const target = (await t.repo('demo:slates'))[id].locked.nights[0].target;
    await t.go('/tonight?evening=2026-12-27');
    await t.see('target of 11:15 pm is locked');
    await t.time('Wake up', '10:00', 'am');
    assert.equal((await t.repo('demo:slates'))[id].locked.nights[0].target, target);
    await t.go(`/league/slate?id=${id}`);
    await t.see('This slate is locked');
    await t.advance('Go to the close of The Night Shift');
    await t.go(`/league/${id}`);
    await t.see(/of 500\. Put it on the board\?/);
    await t.button('Keep it private').click();
    await t.see('kept private');
    await t.gone(/Juniper/);
    return t;
  },

  'league: ties, one missing player, nobody else finishing, your own gaps': async () => {
    const t = await open();
    await t.demo();
    const ids = {};
    for (const [scenario, name] of [['A tie with you', 'Tie'], ['One player missing', 'Missing'], ['Nobody else finishes', 'Alone']]) {
      await t.go('/league/new');
      await t.page.getByRole('textbox', { name: 'Name', exact: true }).fill(name);
      await t.radio('Demo outcome', scenario);
      await t.button('Create the group').click();
      await t.button('Review all five').click();
      await t.button('Lock all five nights').click();
      await t.see('Locked in.');
      ids[name] = new URL(t.page.url()).pathname;
    }
    const before = await t.page.evaluate(() => ({ ...localStorage }));
    await t.advance('Go to the close of Tie');
    for (const [name, text] of [['Tie', /^Tied for/], ['Missing', /this week\.|^Tied for/], ['Alone', 'and no ranking.']]) {
      await t.go(ids[name]);
      await t.button('Publish my nickname and rank').click();
      await t.see(text);
      if (name === 'Missing') await t.gone(/Juniper/);
      await t.gone(/did not finish|didn’t finish|1 missing/i);
    }
    await t.page.evaluate((s) => { localStorage.clear(); Object.assign(localStorage, s); }, before);
    await t.go('/demo');
    await t.page.getByRole('switch', { name: 'Fill in mornings along the way' }).click();
    await t.button('Go to the close of Tie').click();
    await t.see(/It’s now/);
    await t.go(ids.Tie);
    await t.see('0 nights in, 5 unknown.');
    assert.equal(await t.button('Publish my nickname and rank').count(), 0);
    return t;
  },

  'shared group: join, vote, check in, cheer in daytime, recap, card': async () => {
    const t = await open();
    await t.ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
    await t.demo();
    await t.go('/league/new');
    await t.tab('Join with a code');
    await t.page.getByRole('textbox', { name: 'Demo code' }).fill('NOPE');
    await t.button('Join this group').click();
    await t.see('isn’t one of the demo codes');
    await t.page.getByRole('textbox', { name: 'Demo code' }).fill('quiet-7');
    await t.see('Third Floor West');
    await t.button('Join this group').click();
    await t.button('Vote for this one').click();
    await t.button('I’m in for quiet time').click();
    await t.go('/league/lg_demo_shared');
    await t.see('Cheers open at 9 am');
    await t.radio('Quiet period check-in', 'It held');
    await t.button('Open my recap').click();
    await t.radio('Badge', 'Showed up');
    await t.see('“Sandpiper · Showed up · Daybreak”');
    await t.button('Copy the card text').click();
    await t.see('Nothing was sent.');
    assert.equal(await t.page.evaluate(() => navigator.clipboard.readText()), 'Sandpiper · Showed up · Daybreak');
    await t.page.evaluate(() => { const k = 'daybreak:demo:settings'; const v = JSON.parse(localStorage[k]); v.data.demoNow += 3 * 3600000; localStorage[k] = JSON.stringify(v); });
    await t.go('/league/lg_demo_shared');
    await t.button('Long day. You got through it').click();
    await t.see('Nobody real received it');
    const nights = Object.keys(await t.repo('demo:logs')).length;
    await t.button('Leave this group').click();
    await t.button('Leave', { exact: true }).click();
    await t.go('/league');
    await t.gone('Room 4B');
    assert.equal(Object.keys(await t.repo('demo:logs')).length, nights);
    return t;
  },

  'profiles: demo and personal storage stay apart': async () => {
    const t = await open({ at: '2026-12-24T09:00:00' });
    await t.local();
    await t.go('/log');
    await t.tab('Just a total');
    await t.button('Save this morning').click();
    await t.see('Last night, estimated sleep');
    const mine = await t.repo('local:logs');
    await t.go('/profile');
    await t.button('Switch to the demo').click();
    await t.see('Demo · Dec 24');
    await t.go('/night/2026-12-23');
    await t.button('Delete this record').click();
    await t.button('Delete record').click();
    await t.go('/demo');
    await t.button('Reset the demo').click();
    await t.button('Reset the demo').click();
    await t.see('8');
    assert.deepEqual(await t.repo('local:logs'), mine);
    assert.equal(Object.keys(await t.repo('demo:logs')).length, 31);
    await t.go('/profile');
    await t.button('Delete everything').click();
    await t.button('Delete it all').click();
    await t.see('Explore the demo');
    assert.equal(await t.repo('demo:logs'), null);
    assert.deepEqual(await t.repo('local:logs'), mine);
    return t;
  },

  'date rollover: 11:59 pm, half past midnight, morning': async () => {
    const t = await open({ at: '2026-12-31T23:59:00' });
    await t.local();
    await t.go('/tonight');
    await t.see('Tonight, Thu, Dec 31');
    await t.page.clock.setFixedTime(NY('2027-01-01T00:30:00'));
    await t.page.reload();
    await t.see('Tonight, Thu, Dec 31');
    await t.page.clock.setFixedTime(NY('2027-01-01T08:00:00'));
    await t.page.reload();
    await t.see('Tonight, Fri, Jan 1');
    await t.go('/');
    await t.see('How did Thursday night go?');
    return t;
  },

  'solo week in a personal profile stays offline and unranked': async () => {
    const t = await open({ at: '2026-12-26T12:00:00' });
    await t.local();
    await t.tab('League');
    await t.gone(/Juniper|Create or join/);
    await t.button('Set up my week').click();
    await t.button('Pick my five nights').click();
    await t.button('Review all five').click();
    await t.button('Lock all five nights').click();
    await t.see('Only you');
    await t.page.clock.setFixedTime(NY('2027-01-03T15:00:00'));
    await t.page.reload();
    await t.see('0 nights in, 5 unknown.');
    return t;
  },

  'apple health: sample import, conflicts and league privacy': async () => {
    const t = await open();
    await t.demo();
    const before = await t.repo('demo:logs');
    await t.go('/profile');
    await t.button(/^Apple Health/).click();
    await t.button('Try it with sample data').click();
    await t.see('Ready to add');
    await t.see('You already logged these');
    await t.radio('Sleep source', 'Sample phone');
    await t.see(/only records time in bed/);
    await t.radio('Sleep source', 'Sample watch');
    await t.page.getByRole('switch', { name: /Sun, Nov.22 night/ }).click();
    await t.button('Add 2 nights').click();
    await t.see('Where your data comes from');
    const after = await t.repo('demo:logs');
    const added = Object.values(after).filter((l) => l.source === 'health');
    assert.deepEqual(added.map((l) => l.eveningId).sort(), ['2026-11-20', '2026-11-21']);
    assert.ok(added.every((l) => l.attempt === null && l.sourceName === 'Sample watch'));
    for (const id of Object.keys(before)) assert.deepEqual(after[id], before[id]);
    await t.go('/night/2026-11-20');
    await t.see(/From Sample watch in Apple Health/);
    // Adding a feeling keeps the source. Nothing about the sleep was typed.
    await t.button('Correct this record').click();
    await t.radio('Morning energy', 'Rested');
    await t.button('Save changes').click();
    await t.see(/From Sample watch in Apple Health/);
    await t.go('/health');
    await t.button('Try it with sample data').click();
    await t.see(/2 nights already up to date/);
    return t;
  },

  'apple health: a browser profile says it needs an iPhone': async () => {
    const t = await open();
    await t.local();
    await t.go('/health');
    await t.see(/Apple Health is only on iPhone/);
    await t.gone('Read my sleep');
    return t;
  },

  'keyboard and drag': async () => {
    const t = await open();
    await t.demo();
    await t.go('/tonight');
    const handle = t.page.getByRole('slider', { name: 'Lights out' });
    await handle.focus();
    await t.page.keyboard.press('ArrowLeft');
    await t.see('8h 15m in bed');
    const b = await handle.boundingBox();
    await t.page.mouse.move(b.x + 22, b.y + 30);
    await t.page.mouse.down();
    await t.page.mouse.move(b.x + 80, b.y + 30, { steps: 8 });
    await t.page.mouse.up();
    await t.see(/6h( 15m| 30m)? in bed/);
    const box = t.page.getByRole('textbox', { name: 'Wake up, am' });
    await box.fill('99');
    await box.press('Enter');
    await t.see('Use a time like 10:45.');
    await t.go('/');
    await t.page.getByRole('radio', { name: 'Rested' }).focus();
    await t.page.keyboard.press('Space');
    await t.gone('How do you feel?');
    await t.page.getByRole('tab', { name: 'League' }).focus();
    await t.page.keyboard.press('Enter');
    await t.see('Say it Sunday');
    return t;
  },

  'layout 320': layout(320, 1),
  'layout 390': layout(390, 1),
  'layout 430': layout(430, 1),
  'layout 320, largest text': layout(320, 1.45),
  'layout 390, largest text': layout(390, 1.45),
};

const filter = process.argv[2];
const jobs = Object.entries(tests).filter(([n]) => !filter || n.includes(filter));
let failed = 0;
const next = async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const [name, run] = job;
    try {
      const t = await run();
      assert.deepEqual(t.problems, [], 'console problems');
      await t.ctx.close();
      console.log(`ok   ${name}`);
    } catch (e) {
      failed++;
      const page = browser.contexts().flatMap((c) => c.pages()).at(-1);
      if (shots) await page?.screenshot({ path: `${shots}/fail-${name.replace(/\W+/g, '-')}.png` }).catch(() => {});
      console.log(`FAIL ${name}\n     ${e.message.split('\n').slice(0, 14).join('\n     ')}\n     ${e.stack.match(/run\.mjs:\d+/g)?.slice(0, 3).join(' < ')}`);
    }
  }
};
await Promise.all(Array.from({ length: 4 }, next));
await browser.close();
console.log(failed ? `${failed} failed` : 'All browser checks passed');
process.exit(failed ? 1 : 0);
