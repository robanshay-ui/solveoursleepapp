/**
 * Everything on Today and Patterns is computed here from dated records.
 * Missing values stay null. Each result carries its denominator.
 */
import type { Data, Energy, SleepLog } from './types.ts';
import {
  addDays,
  clockDistance,
  clockMedian,
  clockToMinutes,
  clockAt,
  daysBetween,
  mean,
  median,
  MIN,
  weekday,
} from './time.ts';

export type Night = {
  eveningId: string;
  wakeDate: string;
  log: SleepLog | null;
  tags: string[];
};

export function overnight(data: Data, eveningId: string): SleepLog | null {
  for (const l of Object.values(data.logs)) if (l.kind === 'overnight' && l.eveningId === eveningId) return l;
  return null;
}

/** Nights ordered oldest first, one per wake date, including empty ones. */
export function nightsByWake(data: Data, fromWake: string, toWake: string): Night[] {
  const byEvening = new Map<string, SleepLog>();
  for (const l of Object.values(data.logs)) if (l.kind === 'overnight') byEvening.set(l.eveningId, l);
  const out: Night[] = [];
  for (let w = fromWake; w <= toWake; w = addDays(w, 1)) {
    const eveningId = addDays(w, -1);
    const log = byEvening.get(eveningId) ?? null;
    out.push({ eveningId, wakeDate: w, log, tags: log ? (data.tagLinks[eveningId] ?? []) : [] });
  }
  return out;
}

export function naps(data: Data, fromDate: string, toDate: string): SleepLog[] {
  return Object.values(data.logs)
    .filter((l) => l.kind === 'nap' && l.wakeDate >= fromDate && l.wakeDate <= toDate)
    .sort((a, b) => a.wakeDate.localeCompare(b.wakeDate));
}

export type Measure = { value: number | null; n: number; of: number };

export function meanSleep(nights: Night[]): Measure {
  const v = nights.flatMap((n) => (n.log?.sleepMinutes != null ? [n.log.sleepMinutes] : []));
  return { value: mean(v), n: v.length, of: nights.length };
}

/** Change against the previous six recorded nights, however far back within 28 days. */
export function changeVsPrior(data: Data, eveningId: string): { delta: number; n: number; from: string; to: string } | null {
  const log = overnight(data, eveningId);
  if (log?.sleepMinutes == null) return null;
  const wake = addDays(eveningId, 1);
  const prior = nightsByWake(data, addDays(wake, -28), addDays(wake, -1))
    .filter((n) => n.log?.sleepMinutes != null)
    .slice(-6);
  if (prior.length < 6) return null;
  return {
    delta: log.sleepMinutes - mean(prior.map((n) => n.log!.sleepMinutes!))!,
    n: prior.length,
    from: prior[0]!.wakeDate,
    to: prior.at(-1)!.wakeDate,
  };
}

/** Local clock minutes of the attempted bedtime. Unknown stays null. Never replaced with sleep onset. */
export function attemptClock(log: SleepLog | null): number | null {
  if (!log?.attempt || log.attempt.kind === 'unknown') return null;
  return clockToMinutes(clockAt(log.attempt.at, log.zone));
}
export function wakeClock(log: SleepLog | null): number | null {
  return log?.wokeAt == null ? null : clockToMinutes(clockAt(log.wokeAt, log.zone));
}

/** Median absolute change between adjacent recorded nights. Gaps are skipped, not bridged. */
export function bedtimeShift(nights: Night[]): Measure {
  const shifts: number[] = [];
  for (let i = 1; i < nights.length; i++) {
    const a = nights[i - 1]!;
    const b = nights[i]!;
    if (daysBetween(a.eveningId, b.eveningId) !== 1) continue;
    const x = attemptClock(a.log);
    const y = attemptClock(b.log);
    if (x !== null && y !== null) shifts.push(Math.abs(clockDistance(x, y)));
  }
  return { value: median(shifts), n: shifts.length, of: Math.max(0, nights.length - 1) };
}

const isWeekendEvening = (eveningId: string) => [5, 6].includes(weekday(eveningId));

export type Timing = { bed: number | null; wake: number | null; bedN: number; wakeN: number; of: number };
export function timing(nights: Night[]): { week: Timing; weekend: Timing; shift: number | null } {
  const side = (list: Night[]): Timing => {
    const bed = list.flatMap((n) => attemptClock(n.log) ?? []);
    const wake = list.flatMap((n) => wakeClock(n.log) ?? []);
    return { bed: clockMedian(bed), wake: clockMedian(wake), bedN: bed.length, wakeN: wake.length, of: list.length };
  };
  const week = side(nights.filter((n) => !isWeekendEvening(n.eveningId)));
  const weekend = side(nights.filter((n) => isWeekendEvening(n.eveningId)));
  return {
    week,
    weekend,
    shift: week.bed !== null && weekend.bed !== null ? clockDistance(week.bed, weekend.bed) : null,
  };
}

/** Lights out within 15 minutes of plan, or earlier. Only nights with both a plan and a time count. */
export function adherence(data: Data, nights: Night[]): Measure & { lateMedian: number | null } {
  const late: number[] = [];
  for (const n of nights) {
    const plan = data.plans[n.eveningId];
    const a = n.log?.attempt;
    if (plan?.status === 'saved' && a && a.kind !== 'unknown') late.push((a.at - plan.lightsOutAt) / MIN);
  }
  return {
    value: late.length ? late.filter((m) => m <= 15).length : null,
    n: late.length,
    of: nights.length,
    lateMedian: median(late),
  };
}

/** Time from trying to sleep until waking, beside what was planned. */
export function inBedVsPlan(data: Data, nights: Night[]): { planned: number | null; actual: number | null; n: number; of: number } {
  const planned: number[] = [];
  const actual: number[] = [];
  for (const n of nights) {
    const plan = data.plans[n.eveningId];
    const log = n.log;
    if (plan?.status !== 'saved' || !log?.attempt || log.attempt.kind === 'unknown' || log.wokeAt === null) continue;
    planned.push(plan.input.inBedMin);
    actual.push((log.wokeAt - log.attempt.at) / MIN);
  }
  return { planned: mean(planned), actual: mean(actual), n: planned.length, of: nights.length };
}

export type EnergyCount = Record<Energy, number> & { n: number; of: number };
export function energyCounts(nights: Night[]): EnergyCount {
  const c: EnergyCount = { drained: 0, okay: 0, rested: 0, n: 0, of: nights.length };
  for (const n of nights)
    if (n.log?.energy) {
      c[n.log.energy]++;
      c.n++;
    }
  return c;
}

/* ---------- Comparisons ---------- */

export const MIN_PER_SIDE = 4;

export type Side = {
  tagId: string;
  /** Nights with this tag and not the other. */
  nights: Night[];
  measured: Night[];
  mean: number | null;
  energy: EnergyCount;
};
export type Comparison = {
  a: Side;
  b: Side;
  enough: boolean;
  /** b minus a, from unrounded means. */
  gap: number | null;
  both: number;
  untagged: number;
  recorded: number;
  missingDays: number;
  from: string;
  to: string;
  narrowedOut: number;
};

export type CompareOptions = {
  from: string;
  to: string;
  tagA: string;
  tagB: string;
  /** Keep only nights whose recorded wake time is within 60 minutes of this clock minute. */
  nearWake?: number | null;
};

export function wakeWithin(log: SleepLog | null, clock: number, minutes = 60): boolean {
  const w = wakeClock(log);
  return w !== null && Math.abs(clockDistance(w, clock)) <= minutes;
}

export function compare(data: Data, o: CompareOptions): Comparison {
  const all = nightsByWake(data, o.from, o.to);
  const recorded = all.filter((n) => n.log);
  let narrowedOut = 0;
  const side = (tag: string, other: string): Side => {
    let nights = recorded.filter((n) => n.tags.includes(tag) && !n.tags.includes(other));
    if (o.nearWake != null) {
      const kept = nights.filter((n) => wakeWithin(n.log, o.nearWake!));
      narrowedOut += nights.length - kept.length;
      nights = kept;
    }
    const measured = nights.filter((n) => n.log!.sleepMinutes !== null);
    return { tagId: tag, nights, measured, mean: mean(measured.map((n) => n.log!.sleepMinutes!)), energy: energyCounts(nights) };
  };
  const a = side(o.tagA, o.tagB);
  const b = side(o.tagB, o.tagA);
  const enough = a.measured.length >= MIN_PER_SIDE && b.measured.length >= MIN_PER_SIDE;
  return {
    a,
    b,
    enough,
    gap: enough ? b.mean! - a.mean! : null,
    both: recorded.filter((n) => n.tags.includes(o.tagA) && n.tags.includes(o.tagB)).length,
    untagged: recorded.filter((n) => n.tags.length === 0).length,
    recorded: recorded.length,
    missingDays: all.length - recorded.length,
    from: o.from,
    to: o.to,
    narrowedOut,
  };
}

/** The clearest gap between two labels in the window, if any pair has enough nights. */
export function strongestPair(data: Data, from: string, to: string): Comparison | null {
  const counts = new Map<string, number>();
  for (const n of nightsByWake(data, from, to))
    if (n.log?.sleepMinutes != null) for (const t of n.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  const ids = [...counts].filter(([id, c]) => c >= MIN_PER_SIDE && data.tagDefs[id]).sort((x, y) => y[1] - x[1]).map(([id]) => id);
  let best: Comparison | null = null;
  for (let i = 0; i < ids.length; i++)
    for (let j = i + 1; j < ids.length; j++) {
      const c = compare(data, { from, to, tagA: ids[i]!, tagB: ids[j]! });
      if (c.gap !== null && (!best || Math.abs(c.gap) > Math.abs(best.gap!))) best = c;
    }
  return best;
}

/** Typical attempted bedtime from the last 28 days, once four nights have one. */
export function typicalBedtime(data: Data, beforeEvening: string): number | null {
  const v = nightsByWake(data, addDays(beforeEvening, -27), beforeEvening).flatMap((n) => attemptClock(n.log) ?? []);
  return v.length >= 4 ? clockMedian(v) : null;
}
