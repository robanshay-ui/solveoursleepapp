/**
 * Synthetic demo profile. The 29 minutes-and-label pairs are the brief's nights.json, unchanged.
 * Clock times, awake minutes, energy and most plans were invented on top so every view has
 * something to show. None of this describes a real person.
 */
import type { Data, Energy, League, SleepLog } from './types.ts';
import { saveLog, savePlan } from './actions.ts';
import { defaultInput } from './plan.ts';
import { closeOf, closeWeek, lockSlate, newMembership } from './league.ts';
import { emptyData, newSettings, tagId } from './repo.ts';
import { addDays, currentEvening, MIN, minutesToClock, resolveLocal } from './time.ts';

export const DEMO_ZONE = 'America/New_York';
export const DEMO_START = Date.UTC(2026, 11, 24, 13, 10); // Thu Dec 24, 8:10 am in New York

type Row = [wakeDate: string, tag: string | null, minutes: number, wake: string | null, awake: number, latency: number, energy: Energy | null];
export const DEMO_ROWS: Row[] = [
  ['2026-11-26', 'Home', 461, '07:40', 12, 14, 'okay'],
  ['2026-11-27', 'Home', 464, '08:05', 9, 12, 'rested'],
  ['2026-11-28', 'Away game', 432, '09:30', 21, 18, 'okay'],
  ['2026-11-29', null, 448, '09:10', 15, 15, null],
  ['2026-11-30', 'Home', 464, '07:25', 10, 11, 'okay'],
  ['2026-12-01', 'Home', 464, '07:30', 8, 13, 'rested'],
  ['2026-12-02', 'Home', 464, null, 0, 0, 'okay'],
  ['2026-12-03', 'Home', 464, '07:30', 12, 10, 'rested'],
  ['2026-12-04', 'Away game', 443, '07:50', 17, 16, 'okay'],
  ['2026-12-05', 'Home', 464, '08:45', 11, 15, 'okay'],
  ['2026-12-06', 'Home', 464, '08:55', 14, 12, 'rested'],
  ['2026-12-07', null, 387, null, 0, 0, null],
  ['2026-12-08', 'Home', 464, '07:30', 10, 14, 'okay'],
  ['2026-12-09', 'Away game', 427, '07:20', 19, 20, 'drained'],
  ['2026-12-10', 'Home', 464, '07:35', 9, 11, 'okay'],
  ['2026-12-11', 'Home', 464, '07:30', 13, 12, 'rested'],
  ['2026-12-12', null, 447, '08:40', 16, 14, 'okay'],
  ['2026-12-13', 'Home', 464, '08:50', 11, 13, 'rested'],
  ['2026-12-14', 'Home', 464, '07:30', 12, 14, 'okay'],
  ['2026-12-15', 'Away game', 436, '06:05', 22, 17, 'drained'],
  ['2026-12-16', null, 438, null, 0, 0, null],
  ['2026-12-17', 'Home', 464, '07:35', 10, 12, 'okay'],
  ['2026-12-18', 'Home', 439, '07:30', 14, 16, 'okay'],
  ['2026-12-19', 'Away game', 411, '07:15', 18, 16, 'okay'],
  ['2026-12-20', 'Home', 486, '08:45', 9, 11, 'rested'],
  ['2026-12-21', 'Home', 458, '07:30', 12, 13, 'okay'],
  ['2026-12-22', 'Away game', 395, '07:40', 24, 21, 'drained'],
  ['2026-12-23', 'Home', 440, '07:30', 11, 14, 'okay'],
  ['2026-12-24', 'Home', 492, '07:30', 10, 13, null],
];

const at = (date: string, clock: string) => {
  const r = resolveLocal(date, clock, DEMO_ZONE);
  if (r.kind !== 'ok') throw new Error(`Demo time ${date} ${clock}`);
  return r.at;
};

export function demoData(): Data {
  const now = DEMO_START;
  let d = emptyData(newSettings(DEMO_ZONE, now, { nickname: 'Sandpiper', demoNow: now }));

  for (const [wakeDate, tag, minutes, wake, awake, latency, energy] of DEMO_ROWS) {
    const wokeAt = wake ? at(wakeDate, wake) : null;
    const asleepAt = wokeAt === null ? null : wokeAt - (minutes + awake) * MIN;
    const attempt = asleepAt === null ? null : asleepAt - latency * MIN;
    d = saveLog(
      d,
      {
        eveningId: addDays(wakeDate, -1), zone: DEMO_ZONE, asleepAt, wokeAt, awakeMinutes: wokeAt === null ? null : awake,
        sleepMinutes: minutes, energy, tags: tag ? [tagId(tag)] : [],
        attempt: attempt === null ? { kind: 'unknown' } : { kind: latency % 3 === 0 ? 'approx' : 'exact', at: attempt },
        putAway: attempt === null ? null : { kind: 'approx', at: attempt - 25 * MIN },
      },
      wokeAt ?? at(wakeDate, '09:00'),
      'demo',
    );
  }

  // Dec 19 and Dec 22 plans come from the brief. The rest are extra demo plans.
  const plans: [string, string, number, number][] = [
    ['2026-12-10', '07:30', 480, 30], ['2026-12-11', '07:30', 480, 30], ['2026-12-14', '07:30', 480, 30],
    ['2026-12-17', '07:30', 480, 30], ['2026-12-18', '07:30', 480, 30], ['2026-12-19', '07:15', 480, 20],
    ['2026-12-21', '07:30', 480, 30], ['2026-12-22', '07:40', 480, 40], ['2026-12-23', '07:30', 480, 30],
    ['2026-12-24', '07:30', 510, 30],
  ];
  for (const [wakeDate, wakeClock, inBedMin, windDownMin] of plans) {
    const eveningId = addDays(wakeDate, -1);
    d = savePlan(d, { ...defaultInput(d, eveningId), wakeClock, inBedMin, windDownMin }, 'saved', at(eveningId, '17:00'));
  }

  const nap = (date: string, minutes: number): SleepLog => ({
    id: `nap_demo_${date}`, kind: 'nap', eveningId: date, wakeDate: date, zone: DEMO_ZONE, sleepMinutes: minutes, asleepAt: null, wokeAt: null,
    awakeMinutes: null, source: 'demo', putAway: null, attempt: null, energy: null, createdAt: now, updatedAt: now,
  });
  d = { ...d, logs: { ...d.logs, nap_demo_a: { ...nap('2026-12-12', 35), id: 'nap_demo_a' }, nap_demo_b: { ...nap('2026-12-20', 25), id: 'nap_demo_b' } } };

  // Last week's ranked league, closed and waiting for the player's own decision to publish.
  const past: League = {
    id: 'lg_demo_past', name: 'The Night Shift', code: null, mode: 'ranked', zone: DEMO_ZONE, weekStart: '2026-12-13',
    peers: ['Juniper', 'Moth', 'Ferris', 'Lowkey', 'Tandem'], scenario: 'typical', previousId: null, createdAt: at('2026-12-12', '16:00'),
  };
  const lateBy: Record<string, number> = { '2026-12-13': 4, '2026-12-14': 12, '2026-12-16': 21, '2026-12-17': 38, '2026-12-18': -6 };
  const rows = Object.entries(lateBy).map(([eveningId, late]) => {
    const log = Object.values(d.logs).find((l) => l.kind === 'overnight' && l.eveningId === eveningId)!;
    const target = log.attempt && log.attempt.kind !== 'unknown' ? log.attempt.at - late * MIN : 0;
    // Snap to five minutes so targets look like something a person would pick.
    const snapped = Math.round(target / (5 * MIN)) * 5 * MIN;
    const minutes = Math.round((snapped - at(eveningId, '12:00')) / MIN) + 720;
    const wake = DEMO_ROWS.find((r) => r[0] === addDays(eveningId, 1))![3]!;
    return { eveningId, lightsOutClock: minutesToClock(minutes), wakeClock: wake, zone: DEMO_ZONE };
  });
  const slate = lockSlate({ leagueId: past.id, rows, locked: null, notes: { '2026-12-17': 'Late film session' } }, past, at('2026-12-13', '16:20'));

  // A shared group in the middle of its week.
  const shared: League = {
    id: 'lg_demo_shared', name: 'Room 4B', code: null, mode: 'shared', zone: DEMO_ZONE, weekStart: '2026-12-20',
    peers: ['Okra', 'Benji', 'Lark'], scenario: 'typical', previousId: null, createdAt: at('2026-12-20', '13:00'),
  };
  return {
    ...d,
    leagues: { [past.id]: past, [shared.id]: shared },
    slates: { [past.id]: slate },
    memberships: {
      [past.id]: newMembership(past.id, 'Sandpiper', past.createdAt),
      [shared.id]: { ...newMembership(shared.id, 'Sandpiper', shared.createdAt), vote: 'no-reply', agreedQuiet: true, checkIns: { '2026-12-20': 'yes', '2026-12-21': 'no' } },
    },
    outcomes: { [past.id]: closeWeek(d, past, slate, closeOf(past)) },
  };
}

/** Move the demo clock forward, optionally filling each passed morning with a synthetic record. */
export function advanceDemo(data: Data, to: number, fill: boolean): Data {
  const from = data.settings.demoNow!;
  if (to <= from) return data;
  let d = data;
  if (fill) {
    const first = currentEvening(from, DEMO_ZONE);
    const last = addDays(currentEvening(to, DEMO_ZONE), -1);
    const offsets = [6, -12, 19, 3, 34, 11, -4];
    const taken = new Set(Object.values(d.logs).filter((l) => l.kind === 'overnight').map((l) => l.eveningId));
    // Start one evening back so an unlogged last night is filled as well.
    for (let e = addDays(first, -1); e <= last; e = addDays(e, 1)) {
      if (taken.has(e)) continue;
      const seed = Number(e.slice(8));
      const target = Object.values(d.slates).flatMap((s) => s.locked?.nights ?? []).find((n) => n.night === e)?.target;
      const plan = d.plans[e]?.status === 'saved' ? d.plans[e] : undefined;
      const wake = plan?.wakeAt ?? at(addDays(e, 1), '07:30');
      if (wake > to) continue;
      const attempt = (target ?? plan?.lightsOutAt ?? wake - 480 * MIN) + offsets[seed % 7]! * MIN;
      const asleepAt = attempt + (10 + (seed % 9)) * MIN;
      const exp = Object.values(d.experiments).find((x) => x.status === 'running' && x.nights.some((n) => n.eveningId === e));
      d = saveLog(
        d,
        {
          eveningId: e, zone: DEMO_ZONE, asleepAt, wokeAt: wake, awakeMinutes: 8 + (seed % 11), sleepMinutes: null,
          attempt: { kind: 'exact', at: attempt }, putAway: { kind: 'approx', at: attempt - 20 * MIN },
          energy: (['okay', 'rested', 'okay', 'drained'] as const)[seed % 4]!, tags: [exp ? exp.tagId : 'home'],
        },
        wake,
        'demo',
      );
      if (exp)
        d = { ...d, experiments: { ...d.experiments, [exp.id]: { ...d.experiments[exp.id]!, nights: d.experiments[exp.id]!.nights.map((n) => (n.eveningId === e ? { ...n, did: seed % 4 === 0 ? 'no' : 'yes' } : n)) } } };
    }
  }
  return { ...d, settings: { ...d.settings, demoNow: to } };
}

