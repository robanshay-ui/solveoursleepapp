import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from '../time.ts';
import { computePlan, revisions, reuseRoutine, defaultInput } from '../plan.ts';
import { demoData, DEMO_ROWS, DEMO_ZONE, DEMO_START, advanceDemo } from '../demo.ts';
import * as S from '../stats.ts';
import * as A from '../actions.ts';
import { emptyData, erase, keyFor, load, newSettings, save, type KV } from '../repo.ts';
import { experimentView } from '../experiment.ts';
import type { PlanInput } from '../types.ts';

const NY = 'America/New_York';
const local = (d: string, c: string, z = NY) => {
  const r = T.resolveLocal(d, c, z);
  assert.equal(r.kind, 'ok');
  return (r as { at: number }).at;
};
const input = (x: Partial<PlanInput> = {}): PlanInput => ({
  eveningId: '2026-12-24', zone: NY, wakeClock: '07:30', obligation: null, inBedMin: 480, windDownMin: 30, lateEvent: null, ...x,
});

test('clock changes: midnight to 8 am is seven hours in March and nine in November', () => {
  assert.equal((local('2026-03-08', '08:00') - local('2026-03-08', '00:00')) / 3600000, 7);
  assert.equal((local('2026-11-01', '08:00') - local('2026-11-01', '00:00')) / 3600000, 9);
  assert.equal(T.resolveLocal('2026-03-08', '02:30', NY).kind, 'gap');
  const r = T.resolveLocal('2026-11-01', '01:30', NY);
  assert.equal(r.kind, 'repeated');
  if (r.kind === 'repeated') assert.equal(r.later - r.at, 3600000);
  assert.equal(T.resolveLocal('2026-02-30', '01:30', NY).kind, 'invalid');
  assert.equal(T.resolveLocal('2026-12-24', '07:30', 'Asia/Kolkata').kind, 'ok');
});

test('evenings stay distinct from wake dates and survive midnight and year end', () => {
  assert.equal(T.currentEvening(local('2026-12-25', '00:20'), NY), '2026-12-24');
  assert.equal(T.currentEvening(local('2026-12-25', '08:00'), NY), '2026-12-25');
  assert.equal(T.dateForEveningClock('2026-12-31', '00:10'), '2027-01-01');
  assert.equal(T.dateForEveningClock('2026-12-31', '23:50'), '2026-12-31');
});

test('shortest clock distance and median cross midnight', () => {
  assert.equal(T.clockDistance(23 * 60 + 50, 10), 20);
  assert.equal(T.clockDistance(10, 23 * 60 + 50), -20);
  assert.equal(T.clockMedian([23 * 60 + 50, 10, 0]), 0);
  assert.equal(T.clockMedian([600]), 600);
  assert.equal(T.clockMedian([]), null);
});

test('plan example: 7:30 lift minus 45 minutes', () => {
  const c = computePlan(input({ obligation: { label: 'Lift', clock: '07:30', bufferMin: 45 } }));
  assert.ok(c.ok);
  assert.equal(T.fmtClock(c.wakeAt, NY), '6:45\u00a0am');
  assert.equal(T.fmtClock(c.lightsOutAt, NY), '10:45\u00a0pm');
  assert.equal(T.fmtClock(c.windDownAt, NY), '10:15\u00a0pm');
});

test('an 11:40 pm arrival conflicts by 85 minutes and revisions never move it', () => {
  const i = input({ obligation: { label: 'Lift', clock: '07:30', bufferMin: 45 }, lateEvent: { label: 'Bus', clock: '23:40' } });
  const c = computePlan(i);
  assert.ok(c.ok && c.conflict);
  assert.equal(c.conflict.intoWindDown, 85);
  assert.equal(c.conflict.intoSleep, 55);
  const r = revisions(i);
  assert.deepEqual(r.map((x) => x.id), ['later-lights-out']);
  for (const x of r) {
    const n = computePlan(x.input);
    assert.ok(n.ok && n.conflict === null);
    assert.equal(n.wakeAt, c.wakeAt);
    assert.deepEqual(x.input.lateEvent, i.lateEvent);
    assert.deepEqual(x.input.obligation, i.obligation);
  }
  const mild = revisions(input({ lateEvent: { label: 'Bus', clock: '23:15' } }));
  assert.deepEqual(mild.map((x) => x.id), ['shorter-wind-down', 'later-lights-out']);
});

test('plans use elapsed hours on clock-change nights and report impossible wakes', () => {
  const c = computePlan(input({ eveningId: '2026-03-07', wakeClock: '08:00' }));
  assert.ok(c.ok);
  assert.equal(T.fmtClock(c.lightsOutAt, NY), '11:00\u00a0pm');
  assert.deepEqual(computePlan(input({ eveningId: '2026-03-07', wakeClock: '02:30' })), { ok: false, problem: 'wake-gap' });
  const twice = computePlan(input({ eveningId: '2026-10-31', wakeClock: '01:30' }));
  assert.ok(twice.ok && twice.repeatedWake);
});

test('reusing a routine keeps the wake time and obligation', () => {
  const now = input({ wakeClock: '06:10', obligation: { label: 'Lift', clock: '07:00', bufferMin: 50 } });
  const r = reuseRoutine(now, { inBedMin: 450, windDownMin: 20 });
  assert.deepEqual(r, { ...now, inBedMin: 450, windDownMin: 20 });
});

test('demo rows match the reference fixture exactly', () => {
  const ref = JSON.parse(readFileSync(new URL('../../../reference/nights.json', import.meta.url), 'utf8')) as {
    wakeDate: string; tag: string | null; sleepMinutes: number; plan?: { wake: string; inBedMinutes: number; windDownMinutes: number };
  }[];
  assert.deepEqual(DEMO_ROWS.map(([w, t, m]) => [w, t, m]), ref.map((r) => [r.wakeDate, r.tag, r.sleepMinutes]));
  const d = demoData();
  for (const r of ref) {
    const e = T.addDays(r.wakeDate, -1);
    assert.equal(S.overnight(d, e)!.sleepMinutes, r.sleepMinutes, r.wakeDate);
    if (r.plan) assert.deepEqual([d.plans[e]!.input.wakeClock, d.plans[e]!.input.inBedMin, d.plans[e]!.input.windDownMin], [r.plan.wake, r.plan.inBedMinutes, r.plan.windDownMinutes]);
  }
});

test('brief arithmetic: 446 average, +54, 38 minute away gap', () => {
  const d = demoData();
  const week = S.meanSleep(S.nightsByWake(d, '2026-12-18', '2026-12-24'));
  assert.equal(Math.round(week.value!), 446);
  assert.equal(week.n, 7);
  assert.equal(Math.round(S.changeVsPrior(d, '2026-12-23')!.delta), 54);
  const c = S.compare(d, { from: '2026-11-26', to: '2026-12-23', tagA: 'home', tagB: 'away-game' });
  assert.deepEqual([c.a.measured.length, Math.round(c.a.mean!), c.b.measured.length, Math.round(c.b.mean!), c.untagged, Math.round(c.gap!)], [18, 462, 6, 424, 4, -38]);
  const s = S.strongestPair(d, '2026-11-26', '2026-12-23')!;
  assert.deepEqual([s.a.tagId, s.b.tagId], ['home', 'away-game']);
});

test('narrowing by wake time excludes nights without one and needs four per side', () => {
  const d = demoData();
  const o = { from: '2026-11-26', to: '2026-12-23', tagA: 'home', tagB: 'away-game' };
  const n = S.compare(d, { ...o, nearWake: 450 });
  assert.equal(n.b.measured.length, 4);
  assert.ok(n.enough);
  assert.ok(!n.a.nights.some((x) => x.log!.wokeAt === null));
  const early = S.compare(d, { ...o, nearWake: 360 });
  assert.equal(early.gap, null);
  assert.equal(early.enough, false);
});

test('gaps are ignored, not bridged, and missing is never zero', () => {
  let d = demoData();
  const before = S.bedtimeShift(S.nightsByWake(d, '2026-12-18', '2026-12-24'));
  assert.equal(before.n, 6);
  d = A.deleteLog(d, S.overnight(d, '2026-12-20')!.id);
  const nights = S.nightsByWake(d, '2026-12-18', '2026-12-24');
  assert.equal(S.bedtimeShift(nights).n, 4);
  assert.deepEqual([S.meanSleep(nights).n, S.meanSleep(nights).of], [6, 7]);
  assert.equal(S.meanSleep([]).value, null);
  assert.equal(S.meanSleep(S.nightsByWake(emptyData(newSettings(NY, 0)), '2026-12-18', '2026-12-24')).value, null);
});

test('naps stay out of overnight averages', () => {
  const d = demoData();
  const more = A.saveNap(d, '2026-12-23', 90, NY, DEMO_START);
  const w = (x: typeof d) => S.meanSleep(S.nightsByWake(x, '2026-12-18', '2026-12-24')).value;
  assert.equal(w(d), w(more));
  assert.equal(S.naps(more, '2026-12-18', '2026-12-24').length, 2);
});

test('editing keeps one record per night, and deleting a label recalculates', () => {
  let d = demoData();
  const log = S.overnight(d, '2026-12-23')!;
  d = A.saveLog(d, { eveningId: '2026-12-23', zone: NY, asleepAt: null, wokeAt: null, awakeMinutes: null, sleepMinutes: 400, attempt: { kind: 'unknown' }, putAway: null, energy: 'okay', tags: ['away-game'] }, DEMO_START);
  assert.equal(S.overnight(d, '2026-12-23')!.id, log.id);
  assert.equal(Object.values(d.logs).filter((l) => l.eveningId === '2026-12-23' && l.kind === 'overnight').length, 1);
  assert.equal(S.attemptClock(S.overnight(d, '2026-12-23')), null);
  d = A.deleteTag(d, 'away-game');
  assert.equal(S.strongestPair(d, '2026-11-26', '2026-12-24'), null);
  assert.equal(S.overnight(d, '2026-12-23')!.sleepMinutes, 400);
});

test('log validation', () => {
  const b = { eveningId: '2026-12-23', zone: NY, awakeMinutes: null, sleepMinutes: null, putAway: null, attempt: null, energy: null, tags: [] as string[] };
  const bed = local('2026-12-23', '23:00');
  const wake = local('2026-12-24', '07:00');
  assert.equal(A.checkLog({ ...b, asleepAt: null, wokeAt: null }, DEMO_START), 'empty');
  assert.equal(A.checkLog({ ...b, asleepAt: wake, wokeAt: bed }, DEMO_START), 'wake-before-sleep');
  assert.equal(A.checkLog({ ...b, asleepAt: bed, wokeAt: wake, awakeMinutes: 480 }, DEMO_START), 'awake-too-long');
  assert.equal(A.checkLog({ ...b, asleepAt: bed, wokeAt: wake }, bed), 'future');
  assert.equal(A.checkLog({ ...b, asleepAt: bed, wokeAt: wake }, DEMO_START), null);
  assert.equal(A.estimate({ asleepAt: bed, wokeAt: null, awakeMinutes: null, sleepMinutes: null }), null);
});

test('experiments freeze the before group and report missing nights', () => {
  let d = demoData();
  const evenings = ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28'];
  assert.equal(A.startExperiment(d, { change: 'Pack', tagId: 'away-game', evenings: evenings.slice(1), tonight: '2026-12-24' }, 1), null);
  assert.equal(A.startExperiment(d, { change: 'Pack', tagId: 'away-game', evenings: ['2026-12-20', ...evenings.slice(1)], tonight: '2026-12-24' }, 1), null);
  const s = A.startExperiment(d, { change: 'Pack', tagId: 'away-game', evenings, tonight: '2026-12-24' }, 1)!;
  const v0 = experimentView(s.data, s.data.experiments[s.id]!, '2026-12-24');
  assert.equal(v0.before.length, 5);
  assert.equal(v0.readyToDecide, false);
  assert.equal(v0.changedMean, null);
  d = advanceDemo(s.data, DEMO_START + 5 * T.DAY, true);
  const v = experimentView(d, d.experiments[s.id]!, '2026-12-29');
  assert.equal(v.answered, 5);
  assert.ok(v.readyToDecide);
  assert.deepEqual(v.before.map((n) => n.eveningId), v0.before.map((n) => n.eveningId));
});

const memory = (): KV & { map: Map<string, string> } => {
  const map = new Map<string, string>();
  return { map, getItem: async (k) => map.get(k) ?? null, setItem: async (k, v) => void map.set(k, v), removeItem: async (k) => void map.delete(k) };
};

test('repositories: round trip, isolation, damage and newer versions', async () => {
  const kv = memory();
  const demo = demoData();
  await save(kv, 'demo', null, demo);
  assert.deepEqual((await load(kv, 'demo')).data, demo);
  assert.equal((await load(kv, 'local')).data, null);
  const mine = emptyData(newSettings(NY, 5));
  await save(kv, 'local', null, mine);
  await erase(kv, 'demo');
  assert.deepEqual((await load(kv, 'local')).data, mine);
  assert.equal((await load(kv, 'demo')).data, null);

  kv.map.set(keyFor('local', 'plans'), '{oops');
  const hurt = await load(kv, 'local');
  assert.deepEqual(hurt.damaged, ['plans']);
  assert.equal(kv.map.get(`${keyFor('local', 'plans')}:damaged`), '{oops');
  kv.map.set(keyFor('local', 'logs'), JSON.stringify({ v: 99, data: {} }));
  assert.equal((await load(kv, 'local')).tooNew, true);
});

test('saving writes only repositories that changed', async () => {
  const kv = memory();
  const writes: string[] = [];
  const spy: KV = { ...kv, setItem: async (k, v) => { writes.push(k); await kv.setItem(k, v); } };
  const d = demoData();
  const next = A.savePlan(d, defaultInput(d, '2026-12-24'), 'saved', DEMO_START);
  await save(spy, 'demo', d, next);
  assert.deepEqual(writes, ['daybreak:demo:plans']);
  assert.equal(DEMO_ZONE, NY);
});
