import type { Data, Plan, PlanInput } from './types.ts';
import { addDays, clockToMinutes, minutesToClock, MIN, resolveEvening, resolveLocal } from './time.ts';

export type Conflict = {
  label: string;
  at: number;
  /** Minutes past the start of wind-down. */
  intoWindDown: number;
  /** Minutes past lights out. Zero or less means it only touches wind-down. */
  intoSleep: number;
};
export type PlanProblem = 'wake-gap' | 'late-gap' | 'invalid' | 'late-after-wake';
export type Computed =
  | {
      ok: true;
      wakeAt: number;
      lightsOutAt: number;
      windDownAt: number;
      obligationAt: number | null;
      lateAt: number | null;
      conflict: Conflict | null;
      /** Both instants when the wake time happens twice that morning. */
      repeatedWake: { first: number; later: number } | null;
    }
  | { ok: false; problem: PlanProblem };

export function wakeClockFor(input: Pick<PlanInput, 'wakeClock' | 'obligation'>): string {
  if (!input.obligation) return input.wakeClock;
  const m = clockToMinutes(input.obligation.clock);
  return m === null ? input.wakeClock : minutesToClock(m - input.obligation.bufferMin);
}

/** Work back from the wake time using elapsed minutes, not clock arithmetic. */
export function computePlan(input: PlanInput): Computed {
  const morning = addDays(input.eveningId, 1);
  const wake = resolveLocal(morning, wakeClockFor(input), input.zone);
  if (wake.kind === 'invalid') return { ok: false, problem: 'invalid' };
  if (wake.kind === 'gap') return { ok: false, problem: 'wake-gap' };
  const wakeAt = wake.kind === 'repeated' && input.useLaterWake ? wake.later : wake.at;
  const lightsOutAt = wakeAt - input.inBedMin * MIN;
  const windDownAt = lightsOutAt - input.windDownMin * MIN;
  let conflict: Conflict | null = null;
  let lateAt: number | null = null;
  if (input.lateEvent) {
    const late = resolveEvening(input.eveningId, input.lateEvent.clock, input.zone);
    if (late.kind === 'invalid') return { ok: false, problem: 'invalid' };
    if (late.kind === 'gap') return { ok: false, problem: 'late-gap' };
    // An ambiguous arrival is treated as the later one: that is the case that needs planning for.
    lateAt = late.kind === 'repeated' ? late.later : late.at;
    if (lateAt >= wakeAt) return { ok: false, problem: 'late-after-wake' };
    if (lateAt > windDownAt)
      conflict = {
        label: input.lateEvent.label,
        at: lateAt,
        intoWindDown: Math.round((lateAt - windDownAt) / MIN),
        intoSleep: Math.round((lateAt - lightsOutAt) / MIN),
      };
  }
  return {
    ok: true,
    wakeAt,
    lightsOutAt,
    windDownAt,
    obligationAt: input.obligation ? wakeAt + input.obligation.bufferMin * MIN : null,
    lateAt,
    conflict,
    repeatedWake: wake.kind === 'repeated' ? { first: wake.at, later: wake.later } : null,
  };
}

export type Revision = { id: 'shorter-wind-down' | 'later-lights-out'; input: PlanInput; detail: 'wind-down' | 'in-bed' };

/** Ways to fit a conflict. None of them moves the obligation or the late event. */
export function revisions(input: PlanInput): Revision[] {
  const c = computePlan(input);
  if (!c.ok || !c.conflict) return [];
  const out: Revision[] = [];
  const beforeSleep = -c.conflict.intoSleep;
  if (beforeSleep >= 10)
    out.push({ id: 'shorter-wind-down', input: { ...input, windDownMin: beforeSleep }, detail: 'wind-down' });
  const inBed = Math.round((c.wakeAt - c.conflict.at) / MIN) - input.windDownMin;
  if (inBed >= 180) out.push({ id: 'later-lights-out', input: { ...input, inBedMin: inBed }, detail: 'in-bed' });
  return out;
}

/** Reuse only durations. Tomorrow's wake time and obligations stay exactly as they are. */
export function reuseRoutine(current: PlanInput, prior: Pick<PlanInput, 'inBedMin' | 'windDownMin'>): PlanInput {
  return { ...current, inBedMin: prior.inBedMin, windDownMin: prior.windDownMin };
}

export function savedPlan(data: Data, eveningId: string): Plan | null {
  const p = data.plans[eveningId];
  return p && p.status === 'saved' ? p : null;
}

export function defaultInput(data: Data, eveningId: string): PlanInput {
  const existing = data.plans[eveningId];
  if (existing && existing.status !== 'cancelled') return existing.input;
  const s = data.settings;
  return {
    eveningId,
    zone: s.zone,
    wakeClock: s.defaultWake,
    obligation: null,
    inBedMin: s.inBedMin,
    windDownMin: s.windDownMin,
    lateEvent: null,
  };
}
