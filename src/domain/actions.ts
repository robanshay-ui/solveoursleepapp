/** Pure state changes. Each returns a new Data and leaves untouched repositories by reference. */
import type { Data, Energy, Experiment, Plan, PlanInput, SleepLog, TimeReport } from './types.ts';
import { computePlan } from './plan.ts';
import { overnight } from './stats.ts';
import { tagId } from './repo.ts';
import { addDays, MIN } from './time.ts';
import { EXPERIMENT_NIGHTS } from './experiment.ts';

let counter = 0;
export function newId(prefix: string, now = Date.now()): string {
  counter = (counter + 1) % 46656;
  return `${prefix}_${now.toString(36)}${counter.toString(36).padStart(3, '0')}${Math.floor(Math.random() * 1e9).toString(36)}`;
}

function omit<T>(rec: Record<string, T>, key: string): Record<string, T> {
  const { [key]: _gone, ...rest } = rec;
  return rest;
}

export function savePlan(data: Data, input: PlanInput, status: 'draft' | 'saved', now: number, copiedFrom: string | null = null): Data {
  const c = computePlan(input);
  if (!c.ok) return data;
  const old = data.plans[input.eveningId];
  const plan: Plan = {
    id: old?.id ?? newId('plan', now),
    input,
    status,
    wakeAt: c.wakeAt,
    lightsOutAt: c.lightsOutAt,
    windDownAt: c.windDownAt,
    copiedFrom: copiedFrom ?? old?.copiedFrom ?? null,
    createdAt: old?.createdAt ?? now,
    updatedAt: now,
  };
  return { ...data, plans: { ...data.plans, [input.eveningId]: plan } };
}

export function cancelPlan(data: Data, eveningId: string, now: number): Data {
  const p = data.plans[eveningId];
  if (!p) return data;
  return { ...data, plans: { ...data.plans, [eveningId]: { ...p, status: 'cancelled', updatedAt: now } } };
}

export type LogInput = {
  eveningId: string;
  zone: string;
  asleepAt: number | null;
  wokeAt: number | null;
  awakeMinutes: number | null;
  /** Used only when start and end are not both known. */
  sleepMinutes: number | null;
  putAway: TimeReport | null;
  attempt: TimeReport | null;
  energy: Energy | null;
  tags: string[];
};
export type LogError = 'empty' | 'wake-before-sleep' | 'awake-too-long' | 'too-long' | 'attempt-after-wake' | 'future';

export function estimate(i: Pick<LogInput, 'asleepAt' | 'wokeAt' | 'awakeMinutes' | 'sleepMinutes'>): number | null {
  if (i.asleepAt !== null && i.wokeAt !== null) return Math.round((i.wokeAt - i.asleepAt) / MIN) - (i.awakeMinutes ?? 0);
  return i.sleepMinutes;
}

export function checkLog(i: LogInput, now: number): LogError | null {
  const attempt = i.attempt && i.attempt.kind !== 'unknown' ? i.attempt.at : null;
  const away = i.putAway && i.putAway.kind !== 'unknown' ? i.putAway.at : null;
  if (
    i.asleepAt === null && i.wokeAt === null && i.sleepMinutes === null && !i.putAway && !i.attempt && !i.energy && i.tags.length === 0
  )
    return 'empty';
  if ([i.asleepAt, i.wokeAt, attempt, away].some((t) => t !== null && t > now)) return 'future';
  if (i.asleepAt !== null && i.wokeAt !== null && i.wokeAt <= i.asleepAt) return 'wake-before-sleep';
  if (attempt !== null && i.wokeAt !== null && attempt >= i.wokeAt) return 'attempt-after-wake';
  const m = estimate(i);
  if (m !== null && m <= 0) return 'awake-too-long';
  if (m !== null && m > 18 * 60) return 'too-long';
  return null;
}

/** One overnight record per evening. Saving again corrects it in place. */
export function saveLog(data: Data, i: LogInput, now: number, source: SleepLog['source'] = 'manual'): Data {
  const old = overnight(data, i.eveningId);
  // Adding a feeling or a label to an imported night doesn't make its sleep hand-entered.
  const imported = source === 'manual' && old?.source === 'health' && old.asleepAt === i.asleepAt && old.wokeAt === i.wokeAt && old.awakeMinutes === i.awakeMinutes;
  const log: SleepLog = {
    id: old?.id ?? newId('log', now),
    kind: 'overnight',
    eveningId: i.eveningId,
    wakeDate: addDays(i.eveningId, 1),
    zone: i.zone,
    sleepMinutes: estimate(i),
    asleepAt: i.asleepAt,
    wokeAt: i.wokeAt,
    awakeMinutes: i.awakeMinutes,
    source: imported ? 'health' : source,
    ...(imported && old.sourceName ? { sourceName: old.sourceName } : {}),
    putAway: i.putAway,
    attempt: i.attempt,
    energy: i.energy,
    createdAt: old?.createdAt ?? now,
    updatedAt: now,
  };
  return setTags({ ...data, logs: { ...data.logs, [log.id]: log } }, i.eveningId, i.tags);
}

export function setEnergy(data: Data, logId: string, energy: Energy | null, now: number): Data {
  const l = data.logs[logId];
  return l ? { ...data, logs: { ...data.logs, [logId]: { ...l, energy, updatedAt: now } } } : data;
}

export function saveNap(data: Data, date: string, minutes: number, zone: string, now: number): Data {
  const id = newId('nap', now);
  const log: SleepLog = {
    id, kind: 'nap', eveningId: date, wakeDate: date, zone, sleepMinutes: minutes, asleepAt: null, wokeAt: null,
    awakeMinutes: null, source: 'manual', putAway: null, attempt: null, energy: null, createdAt: now, updatedAt: now,
  };
  return { ...data, logs: { ...data.logs, [id]: log } };
}

export function deleteLog(data: Data, id: string): Data {
  const log = data.logs[id];
  if (!log) return data;
  const next = { ...data, logs: omit(data.logs, id) };
  if (log.kind === 'nap') return next;
  let experiments = data.experiments;
  for (const e of Object.values(data.experiments))
    if (e.nights.some((n) => n.eveningId === log.eveningId && n.did !== null))
      experiments = { ...experiments, [e.id]: { ...e, nights: e.nights.map((n) => (n.eveningId === log.eveningId ? { ...n, did: null } : n)) } };
  return { ...next, experiments, tagLinks: omit(data.tagLinks, log.eveningId) };
}

export function setTags(data: Data, eveningId: string, tags: string[]): Data {
  const known = tags.filter((t) => data.tagDefs[t]);
  return { ...data, tagLinks: known.length ? { ...data.tagLinks, [eveningId]: known } : omit(data.tagLinks, eveningId) };
}

export function addTag(data: Data, label: string): { data: Data; id: string | null } {
  const clean = label.trim().slice(0, 24);
  const id = tagId(clean);
  if (!clean || id === '-' || !id) return { data, id: null };
  if (data.tagDefs[id]) return { data, id };
  return { data: { ...data, tagDefs: { ...data.tagDefs, [id]: { id, label: clean } } }, id };
}

export function deleteTag(data: Data, id: string): Data {
  const tagLinks: Record<string, string[]> = {};
  for (const [evening, tags] of Object.entries(data.tagLinks)) {
    const kept = tags.filter((t) => t !== id);
    if (kept.length) tagLinks[evening] = kept;
  }
  return { ...data, tagDefs: omit(data.tagDefs, id), tagLinks };
}

export function startExperiment(data: Data, x: { change: string; tagId: string; evenings: string[]; tonight: string }, now: number): { data: Data; id: string } | null {
  const evenings = [...new Set(x.evenings)].sort();
  const tag = data.tagDefs[x.tagId];
  if (!x.change.trim() || !tag || evenings.length !== EXPERIMENT_NIGHTS || evenings[0]! < x.tonight) return null;
  if (Object.values(data.experiments).some((e) => e.status === 'running')) return null;
  const e: Experiment = {
    id: newId('exp', now),
    change: x.change.trim().slice(0, 80),
    tagId: x.tagId,
    tagLabel: tag.label,
    nights: evenings.map((eveningId) => ({ eveningId, did: null })),
    baselineBefore: x.tonight,
    status: 'running',
    verdict: null,
    createdAt: now,
  };
  return { data: { ...data, experiments: { ...data.experiments, [e.id]: e } }, id: e.id };
}

export function answerExperiment(data: Data, id: string, eveningId: string, did: 'yes' | 'no' | null): Data {
  const e = data.experiments[id];
  if (!e) return data;
  return { ...data, experiments: { ...data.experiments, [id]: { ...e, nights: e.nights.map((n) => (n.eveningId === eveningId ? { ...n, did } : n)) } } };
}

export function finishExperiment(data: Data, id: string, verdict: Experiment['verdict']): Data {
  const e = data.experiments[id];
  return e ? { ...data, experiments: { ...data.experiments, [id]: { ...e, status: 'finished', verdict } } } : data;
}
