import test from 'node:test';
import assert from 'node:assert/strict';
import { healthSources, importNights, importStatus, type HealthSample } from '../health.ts';
import { emptyData, newSettings } from '../repo.ts';
import { saveLog, type LogInput } from '../actions.ts';
import { attemptClock, overnight } from '../stats.ts';
import { MIN } from '../time.ts';

const NY = 'America/New_York';
const t = (s: string, offset = '-05:00') => Date.parse(`${s}:00${offset}`);
const NOW = t('2026-12-24T09:00');
const s = (kind: HealthSample['kind'], start: number, end: number, x: Partial<HealthSample> = {}): HealthSample => ({
  kind, start, end, sourceId: 'watch', sourceName: 'Watch', zone: NY, ...x,
});
const one = (samples: HealthSample[], now = NOW) => healthSources(samples, NY, now)[0]!;
const base = () => emptyData(newSettings(NY, 0));
const manual = (x: Partial<LogInput>): LogInput => ({
  eveningId: '2026-12-23', zone: NY, asleepAt: null, wokeAt: null, awakeMinutes: null, sleepMinutes: null, putAway: null, attempt: null, energy: null, tags: [], ...x,
});

test('sleep stages join into one night and awake time is taken out', () => {
  const src = one([
    s('in-bed', t('2026-12-23T22:40'), t('2026-12-24T07:10')),
    s('asleep', t('2026-12-23T23:00'), t('2026-12-24T03:00')),
    s('awake', t('2026-12-24T03:00'), t('2026-12-24T03:20')),
    s('asleep', t('2026-12-24T03:20'), t('2026-12-24T07:00')),
  ]);
  assert.deepEqual(src.nights, [{ eveningId: '2026-12-23', zone: NY, asleepAt: t('2026-12-23T23:00'), wokeAt: t('2026-12-24T07:00'), sleepMinutes: 460, awakeMinutes: 20 }]);
});

test('falling asleep after midnight still belongs to the evening before', () => {
  assert.equal(one([s('asleep', t('2026-12-24T00:30'), t('2026-12-24T07:00'))]).nights[0]!.eveningId, '2026-12-23');
});

test('overlapping copies count once and sources are never combined', () => {
  const a = s('asleep', t('2026-12-23T23:00'), t('2026-12-24T07:00'));
  const r = healthSources([a, a, s('asleep', t('2026-12-24T01:00'), t('2026-12-24T06:00')), { ...a, end: t('2026-12-24T08:00'), sourceId: 'ring', sourceName: 'Ring' }], NY, NOW);
  assert.deepEqual(r.map((x) => [x.name, x.nights[0]!.sleepMinutes]), [['Ring', 540], ['Watch', 480]]);
});

test('time in bed alone never becomes sleep', () => {
  const src = one([s('in-bed', t('2026-12-23T23:00'), t('2026-12-24T07:00'))]);
  assert.equal(src.inBedOnly, true);
  assert.deepEqual(src.nights, []);
});

test('naps are left out even when the night itself is missing', () => {
  const src = one([s('asleep', t('2026-12-22T14:00'), t('2026-12-22T18:00')), s('asleep', t('2026-12-23T20:00'), t('2026-12-23T20:40'))]);
  assert.deepEqual([src.nights.length, src.shorter], [0, 2]);
});

test('no awake information stays unknown, not zero', () => {
  assert.equal(one([s('asleep', t('2026-12-23T23:00'), t('2026-12-24T07:00'))]).nights[0]!.awakeMinutes, null);
});

test('part-minutes round to a night whose parts add up', () => {
  const src = one([
    s('asleep', t('2026-12-23T23:00') + 40_000, t('2026-12-24T03:00') + 10_000),
    s('asleep', t('2026-12-24T03:10') + 50_000, t('2026-12-24T07:00') + 59_000),
  ]);
  const n = src.nights[0]!;
  assert.equal((n.wokeAt - n.asleepAt) / MIN - n.awakeMinutes!, n.sleepMinutes);
  assert.equal(n.asleepAt % MIN, 0);
});

test('clock changes count elapsed time, and a travel zone decides the evening', () => {
  const spring = one([s('asleep', t('2026-03-07T23:00'), t('2026-03-08T07:00', '-04:00'))]).nights[0]!;
  assert.equal(spring.sleepMinutes, 420);
  const tokyo = one([s('asleep', t('2026-12-20T23:00', '+09:00'), t('2026-12-21T07:00', '+09:00'), { zone: 'Asia/Tokyo' })]).nights[0]!;
  assert.deepEqual([tokyo.eveningId, tokyo.zone], ['2026-12-20', 'Asia/Tokyo']);
  assert.equal(one([s('asleep', t('2026-12-20T23:00'), t('2026-12-21T07:00'), { zone: 'Nowhere/Bad' })]).nights[0]!.zone, NY);
});

test('tonight, the future and broken samples are ignored', () => {
  assert.equal(one([s('asleep', t('2026-12-24T18:30'), t('2026-12-24T22:30'))], t('2026-12-24T23:00')).nights.length, 0);
  assert.equal(one([s('asleep', t('2026-12-23T23:00'), t('2026-12-24T10:00'))]).nights.length, 0);
  assert.deepEqual(healthSources([s('asleep', NOW, NOW), s('asleep', NOW, NOW - 1)], NY, NOW), []);
});

test('import keeps what the person reported and never invents an attempted bedtime', () => {
  const n = one([s('asleep', t('2026-12-23T23:00'), t('2026-12-24T07:00'))]).nights[0]!;
  const src = { id: 'watch', name: 'Watch' };
  assert.equal(importStatus(base(), n), 'new');
  assert.equal(attemptClock(overnight(importNights(base(), [n], src, NOW), n.eveningId)), null);

  const at = t('2026-12-23T22:45');
  const partial = saveLog(base(), manual({ attempt: { kind: 'exact', at }, energy: 'rested', tags: ['home'] }), NOW);
  assert.equal(importStatus(partial, n), 'fill');
  const filled = importNights(partial, [n], src, NOW);
  const log = overnight(filled, n.eveningId)!;
  assert.deepEqual([log.source, log.sourceName, log.sleepMinutes, log.energy, log.attempt], ['health', 'Watch', 480, 'rested', { kind: 'exact', at }]);
  assert.deepEqual(filled.tagLinks[n.eveningId], ['home']);
  assert.equal(Object.keys(filled.logs).length, 1);
  assert.equal(importStatus(filled, n), 'same');
  assert.equal(importStatus(filled, { ...n, sleepMinutes: 470 }), 'changed');
});

test('hand-entered sleep is a conflict, and correcting an import makes it yours', () => {
  const n = one([s('asleep', t('2026-12-23T23:00'), t('2026-12-24T07:00'))]).nights[0]!;
  assert.equal(importStatus(saveLog(base(), manual({ sleepMinutes: 400 }), NOW), n), 'conflict');
  const imported = importNights(base(), [n], { id: 'watch', name: 'Watch' }, NOW);
  const times = { asleepAt: n.asleepAt, wokeAt: n.wokeAt };
  assert.equal(importStatus(saveLog(imported, manual({ ...times, energy: 'okay' }), NOW), n), 'same');
  assert.equal(importStatus(saveLog(imported, manual({ ...times, wokeAt: n.wokeAt - 30 * MIN }), NOW), n), 'conflict');
});
