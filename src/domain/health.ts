/**
 * Turns Apple Health sleep samples into nights. No HealthKit here, so all of it is unit tested.
 *
 * - One source at a time. Two devices recording the same night are never added together.
 * - Time in bed is not sleep. Sources that only record it produce no nights.
 * - The attempted bedtime is never filled in. League scoring stays self-reported.
 * - A night entered by hand is only replaced when the person picks it.
 */
import type { Data, SleepLog } from './types.ts';
import { newId } from './actions.ts';
import { overnight } from './stats.ts';
import { addDays, dateAt, isZone, MIN, partsAt } from './time.ts';

export const LOOKBACK_DAYS = 60;
/** Sleep separated by less than this is one night with time awake in it. */
const JOIN_MIN = 180;
const NIGHT_MIN = 180;
const MAX_MIN = 18 * 60;

export type HealthSample = {
  start: number;
  end: number;
  kind: 'in-bed' | 'asleep' | 'awake';
  sourceId: string;
  sourceName: string;
  /** Zone the sample was recorded in, when the source says. */
  zone: string | null;
};
export type HealthNight = {
  eveningId: string;
  zone: string;
  asleepAt: number;
  wokeAt: number;
  sleepMinutes: number;
  /** Null when the source shows neither gaps nor awake time. */
  awakeMinutes: number | null;
};
export type HealthSource = {
  id: string;
  name: string;
  nights: HealthNight[];
  /** Stretches left out: naps, daytime sleep, or a second sleep on the same night. */
  shorter: number;
  inBedOnly: boolean;
};

type Span = { start: number; end: number; zone: string | null };

/** Overlapping spans become one, so repeated samples count once. */
function union(samples: HealthSample[]): Span[] {
  const out: Span[] = [];
  for (const s of [...samples].sort((a, b) => a.start - b.start)) {
    const last = out.at(-1);
    if (last && s.start <= last.end) last.end = Math.max(last.end, s.end);
    else out.push({ start: s.start, end: s.end, zone: s.zone });
  }
  return out;
}

const floorMinute = (t: number) => Math.floor(t / MIN) * MIN;

function readSource(samples: HealthSample[], homeZone: string, now: number): Omit<HealthSource, 'id' | 'name'> {
  const groups: Span[][] = [];
  for (const span of union(samples.filter((s) => s.kind === 'asleep'))) {
    const group = groups.at(-1);
    if (group && span.start - group.at(-1)!.end < JOIN_MIN * MIN) group.push(span);
    else groups.push([span]);
  }
  const awake = samples.filter((s) => s.kind === 'awake');
  const best = new Map<string, HealthNight>();
  let shorter = 0;
  for (const g of groups) {
    const start = g[0]!.start;
    const end = g.at(-1)!.end;
    const zone = g[0]!.zone && isZone(g[0]!.zone) ? g[0]!.zone : homeZone;
    // Whole minutes, so a record reopened in the log form reads back unchanged.
    const asleepAt = floorMinute(start);
    const wokeAt = floorMinute(end);
    const sleepMinutes = Math.min(Math.round(g.reduce((s, x) => s + x.end - x.start, 0) / MIN), (wokeAt - asleepAt) / MIN);
    const hour = partsAt(start, zone).h;
    const date = dateAt(start, zone);
    const eveningId = hour < 12 ? addDays(date, -1) : date;
    // A night ends on the date after its evening everywhere in the app.
    if (sleepMinutes < NIGHT_MIN || (wokeAt <= now && dateAt(wokeAt, zone) !== addDays(eveningId, 1))) {
      shorter++;
      continue;
    }
    if (wokeAt > now || eveningId >= dateAt(now, homeZone) || (wokeAt - asleepAt) / MIN > MAX_MIN) continue;
    const sawAwake = g.length > 1 || awake.some((a) => a.start < end && a.end > start);
    const night = { eveningId, zone, asleepAt, wokeAt, sleepMinutes, awakeMinutes: sawAwake ? (wokeAt - asleepAt) / MIN - sleepMinutes : null };
    // Without awake data the span is the sleep, so the stored parts always add up.
    if (!sawAwake) night.sleepMinutes = (wokeAt - asleepAt) / MIN;
    const other = best.get(eveningId);
    if (other) shorter++;
    if (!other || other.sleepMinutes < night.sleepMinutes) best.set(eveningId, night);
  }
  return {
    nights: [...best.values()].sort((a, b) => b.eveningId.localeCompare(a.eveningId)),
    shorter,
    inBedOnly: groups.length === 0 && samples.some((s) => s.kind === 'in-bed'),
  };
}

/** Every source that returned something, most nights first. */
export function healthSources(samples: HealthSample[], homeZone: string, now: number): HealthSource[] {
  const by = new Map<string, HealthSample[]>();
  for (const s of samples) {
    if (!(s.end > s.start)) continue;
    const list = by.get(s.sourceId);
    if (list) list.push(s);
    else by.set(s.sourceId, [s]);
  }
  return [...by]
    .map(([id, list]) => ({ id, name: list[0]!.sourceName, ...readSource(list, homeZone, now) }))
    .sort((a, b) => b.nights.length - a.nights.length || a.name.localeCompare(b.name));
}

/** new: nothing logged. fill: logged without sleep. changed: imported before, now different. conflict: entered by hand. */
export type ImportStatus = 'new' | 'fill' | 'changed' | 'same' | 'conflict';

export function importStatus(data: Data, n: HealthNight): ImportStatus {
  const old = overnight(data, n.eveningId);
  if (!old) return 'new';
  if (old.source === 'health')
    return old.asleepAt === n.asleepAt && old.wokeAt === n.wokeAt && old.sleepMinutes === n.sleepMinutes ? 'same' : 'changed';
  return old.sleepMinutes === null && old.asleepAt === null && old.wokeAt === null ? 'fill' : 'conflict';
}

/** Writes sleep fields only. Energy, labels, bedtime reports and experiments stay as they were. */
export function importNights(data: Data, nights: HealthNight[], source: { id: string; name: string }, now: number): Data {
  const logs = { ...data.logs };
  for (const n of nights) {
    const old = overnight(data, n.eveningId);
    const log: SleepLog = {
      id: old?.id ?? newId('log', now),
      kind: 'overnight',
      eveningId: n.eveningId,
      wakeDate: addDays(n.eveningId, 1),
      zone: n.zone,
      sleepMinutes: n.sleepMinutes,
      asleepAt: n.asleepAt,
      wokeAt: n.wokeAt,
      awakeMinutes: n.awakeMinutes,
      source: 'health',
      sourceName: source.name,
      putAway: old?.putAway ?? null,
      attempt: old?.attempt ?? null,
      energy: old?.energy ?? null,
      createdAt: old?.createdAt ?? now,
      updatedAt: now,
    };
    logs[log.id] = log;
  }
  return { ...data, logs, settings: { ...data.settings, health: { sourceId: source.id, importedAt: now } } };
}

/** Made-up samples for the demo profile: a watch, and a phone that only knows time in bed. */
export function demoHealthSamples(at: (evening: string, clock: string) => number, zone: string): HealthSample[] {
  const watch = { sourceId: 'demo.watch', sourceName: 'Sample watch', zone };
  const phone = { sourceId: 'demo.phone', sourceName: 'Sample phone', zone };
  const night = (evening: string, bed: string, up: string): HealthSample[] => {
    const start = at(evening, bed);
    const end = at(evening, up);
    const wake = start + 200 * MIN;
    return [
      { ...watch, kind: 'asleep', start, end: wake },
      { ...watch, kind: 'awake', start: wake, end: wake + 12 * MIN },
      { ...watch, kind: 'asleep', start: wake + 12 * MIN, end },
      { ...phone, kind: 'in-bed', start: start - 20 * MIN, end: end + 5 * MIN },
    ];
  };
  return [night('2026-11-20', '23:40', '07:50'), night('2026-11-21', '23:55', '08:10'), night('2026-11-22', '23:05', '07:00'), night('2026-12-23', '23:14', '07:24')].flat();
}
