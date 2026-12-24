import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error The reference module is plain JavaScript.
import * as ref from '../../../reference/targets.mjs';
import * as score from '../score.ts';
import * as L from '../league.ts';
import * as A from '../actions.ts';
import { advanceDemo, demoData, DEMO_START, DEMO_ZONE } from '../demo.ts';
import { currentEvening, dateAt, clockAt, DAY, MIN } from '../time.ts';
import type { Data, League } from '../types.ts';

const t = Date.parse('2026-12-21T23:50:00-05:00');
const plans = Array.from({ length: 5 }, (_, i) => ({ night: `2026-12-${21 + i}`, target: t + i * DAY, zone: DEMO_ZONE }));

test('parity: points for every minute from two hours early to two hours late', () => {
  for (let m = -120; m <= 120; m++)
    for (const s of [0, 1, 30_000, 59_999]) assert.equal(score.points(t, t + m * MIN + s), ref.points(t, t + m * MIN + s));
  assert.equal(score.points(t, null), null);
  assert.equal(score.points(t, Date.parse('2026-12-22T00:08:00-05:00')), 75);
});

test('parity: lock accepts and rejects the same slates', () => {
  assert.deepEqual(score.lock(plans, t - 1), ref.lock(plans, t - 1));
  for (const [p, now] of [[plans, t], [plans.slice(0, 4), t - 1], [[...plans.slice(0, 4), plans[0]!], t - 1], [plans.map((x) => ({ ...x, zone: '' })), t - 1]] as const) {
    assert.throws(() => score.lock([...p], now));
    assert.throws(() => ref.lock([...p], now));
  }
  const frozen = score.lock(plans, t - 1);
  assert.throws(() => ((frozen[0] as { target: number }).target = 0));
});

test('parity: finish over random groups', () => {
  let s = 7;
  const r = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let i = 0; i < 400; i++) {
    const players = Array.from({ length: Math.floor(r() * 7) }, (_, k) => ({
      id: `p${k}`, optedIn: r() > 0.2, withdrawn: r() < 0.1,
      results: Array.from({ length: 5 }, () => (r() < 0.08 ? null : [0, 25, 50, 75, 100][Math.floor(r() * 5)]!)),
    }));
    assert.deepEqual(score.finish(players), ref.finish(players));
  }
});

const past = 'lg_demo_past';
test('demo week totals 425 and ties for first, with nobody missing named', () => {
  const d = demoData();
  const o = d.outcomes[past]!;
  assert.deepEqual(o.results, [100, 100, 75, 50, 100]);
  assert.equal(o.total, 425);
  const m = { ...d.memberships[past]!, consent: true };
  assert.throws(() => L.publish(d.leagues[past]!, d.memberships[past]!, o));
  const p = L.publish(d.leagues[past]!, m, o);
  assert.deepEqual(p.board!.filter((b) => b.me), [{ rank: 1, me: true, alias: 'Sandpiper' }]);
  assert.deepEqual(p.board!.map((b) => b.rank), [1, 1, 3, 4].slice(0, p.board!.length));
  assert.ok(!p.board!.some((b) => b.alias === 'Ferris' || b.alias === 'Lowkey' || 'total' in b));
});

test('scenarios: tie, one missing, none finish', () => {
  const d = demoData();
  const m = { ...d.memberships[past]!, consent: true };
  const run = (scenario: League['scenario']) => L.publish({ ...d.leagues[past]!, scenario }, m, d.outcomes[past]!);
  const tie = run('tie').board!;
  assert.equal(tie.find((b) => b.alias === 'Juniper')!.rank, tie.find((b) => b.me)!.rank);
  assert.ok(!run('one-missing').board!.some((b) => b.alias === 'Juniper'));
  assert.deepEqual([run('none-finish').status, run('none-finish').board], ['too-few', null]);
});

test('withdrawal suppresses the whole published board', () => {
  const d = demoData();
  const m = { ...d.memberships[past]!, consent: true };
  const w = L.withdraw(m, L.publish(d.leagues[past]!, m, d.outcomes[past]!), 1);
  assert.deepEqual([w.outcome!.status, w.outcome!.board, w.membership.consent], ['suppressed', null, false]);
  assert.throws(() => L.publish(d.leagues[past]!, { ...m, withdrawnAt: null }, w.outcome!));
});

test('week boundaries: Sunday to Saturday, deadline before the first target', () => {
  assert.equal(L.nextWeekStart(DEMO_START, DEMO_ZONE), '2026-12-27');
  const sun = Date.parse('2026-12-27T17:59:00-05:00');
  assert.equal(L.nextWeekStart(sun, DEMO_ZONE), '2026-12-27');
  assert.equal(L.nextWeekStart(sun + MIN, DEMO_ZONE), '2027-01-03');
  const l = { weekStart: '2026-12-27', zone: DEMO_ZONE };
  assert.equal(`${dateAt(L.deadlineOf(l), DEMO_ZONE)} ${clockAt(L.deadlineOf(l), DEMO_ZONE)}`, '2026-12-27 18:00');
  assert.equal(`${dateAt(L.closeOf(l), DEMO_ZONE)} ${clockAt(L.closeOf(l), DEMO_ZONE)}`, '2027-01-03 14:00');
});

function season(): { d: Data; league: League } {
  const d = demoData();
  const league = L.rematchOf(d.leagues[past]!, 'next', DEMO_START);
  return { league, d: { ...d, leagues: { ...d.leagues, next: league }, memberships: { ...d.memberships, next: L.newMembership('next', 'Sandpiper', DEMO_START) } } };
}

test('a rematch starts with no consent and no slate', () => {
  const { d, league } = season();
  assert.equal(d.memberships.next!.consent, null);
  assert.equal(d.slates.next, undefined);
  assert.equal(league.previousId, past);
  assert.equal(L.phaseOf(league, undefined, DEMO_START), 'draft');
  assert.equal(L.phaseOf(league, undefined, L.deadlineOf(league)), 'missed');
});

test('full week: lock, personal plan changes, play, close', () => {
  const s = season();
  let d = s.d;
  const league = s.league;
  const slate = L.lockSlate({ leagueId: 'next', rows: L.draftRows(d, league), locked: null, notes: {} }, league, DEMO_START);
  assert.throws(() => L.lockSlate(slate, league, DEMO_START));
  assert.throws(() => L.lockSlate({ ...slate, locked: null }, league, L.deadlineOf(league)));
  d = { ...d, slates: { ...d.slates, next: slate } };
  const target = slate.locked!.nights[0]!.target;
  d = A.savePlan(d, { eveningId: '2026-12-27', zone: DEMO_ZONE, wakeClock: '10:00', obligation: null, inBedMin: 420, windDownMin: 15, lateEvent: null }, 'saved', DEMO_START);
  assert.equal(d.slates.next!.locked!.nights[0]!.target, target);

  d = advanceDemo(d, L.closeOf(league), true);
  assert.equal(L.phaseOf(league, slate, d.settings.demoNow!), 'closed');
  assert.equal(L.closeWeek(d, league, slate, d.settings.demoNow!).results.includes(null), false);
});

test('missing nights stay unknown and are never replaced', () => {
  const { d: d0, league } = season();
  const slate = L.lockSlate({ leagueId: 'next', rows: L.draftRows(d0, league), locked: null, notes: {} }, league, DEMO_START);
  const d = advanceDemo({ ...d0, slates: { ...d0.slates, next: slate } }, L.closeOf(league), false);
  const o = L.closeWeek(d, league, slate, L.closeOf(league));
  assert.deepEqual(o.results, [null, null, null, null, null]);
  assert.equal(o.total, null);
  assert.throws(() => L.publish(league, { ...d.memberships.next!, consent: true }, o));
});

test('slate rows flag easy goals privately and catch clock problems', () => {
  const { league } = season();
  const row = { eveningId: '2026-12-28', lightsOutClock: '00:30', wakeClock: '07:30', zone: DEMO_ZONE };
  const r = L.rowState(row, league, 23 * 60);
  assert.equal(r.easyBy, 90);
  assert.equal(dateAt(r.target!, DEMO_ZONE), '2026-12-29');
  assert.equal(L.rowState({ ...row, lightsOutClock: '22:00' }, league, 23 * 60).easyBy, null);
  assert.equal(L.rowState({ ...row, eveningId: '2026-12-27', lightsOutClock: '17:00' }, league, null).problem, 'before-deadline');
  assert.equal(L.rowState({ ...row, lightsOutClock: '08:00' }, league, null).problem, 'wake-order');
  assert.equal(L.rowState({ ...row, eveningId: '2026-03-07', lightsOutClock: '02:30' }, { ...league, weekStart: '2026-03-01' }, null).problem, 'gap');
});

test('cheers stay in daytime and once a day; cards carry two words of information', () => {
  const m = L.newMembership('x', 'Sandpiper', 0);
  assert.equal(L.cheerStatus(m, Date.parse('2026-12-24T08:59:00-05:00'), DEMO_ZONE), 'night');
  assert.equal(L.cheerStatus(m, Date.parse('2026-12-24T09:00:00-05:00'), DEMO_ZONE), 'ok');
  assert.equal(L.cheerStatus(m, Date.parse('2026-12-24T20:00:00-05:00'), DEMO_ZONE), 'night');
  assert.equal(L.cheerStatus({ ...m, cheers: [{ date: '2026-12-24', cheerId: 'bus' }] }, Date.parse('2026-12-24T12:00:00-05:00'), DEMO_ZONE), 'sent');
  assert.equal(L.cardText('Sandpiper', 'quiet-keeper'), 'Sandpiper · Quiet keeper · Daybreak');
  assert.equal(currentEvening(DEMO_START, DEMO_ZONE), '2026-12-24');
});
