import type { Data, Experiment } from './types.ts';
import { nightsByWake, type Night } from './stats.ts';
import { addDays, mean } from './time.ts';

export const EXPERIMENT_NIGHTS = 5;

export type ExperimentView = {
  after: (Night & { did: 'yes' | 'no' | null; past: boolean; comparable: boolean })[];
  before: Night[];
  changedMeasured: number;
  changedMean: number | null;
  beforeMeasured: number;
  beforeMean: number | null;
  answered: number;
  /** Every night has an answer, or its morning has passed. */
  readyToDecide: boolean;
  enough: boolean;
};

export function experimentView(data: Data, e: Experiment, today: string): ExperimentView {
  const after = e.nights.map((n) => {
    const wake = addDays(n.eveningId, 1);
    const night = nightsByWake(data, wake, wake)[0]!;
    return { ...night, did: n.did, past: wake <= today, comparable: !night.log || night.tags.includes(e.tagId) };
  });
  // Previous comparable nights: same label, before the experiment began, at most five.
  const before = nightsByWake(data, addDays(e.baselineBefore, -59), e.baselineBefore)
    .filter((n) => n.log && n.tags.includes(e.tagId))
    .slice(-EXPERIMENT_NIGHTS);
  const m = (list: Night[]) => list.flatMap((n) => (n.log?.sleepMinutes != null ? [n.log.sleepMinutes] : []));
  const changed = m(after.filter((n) => n.did === 'yes' && n.comparable));
  const prior = m(before);
  return {
    after,
    before,
    changedMeasured: changed.length,
    changedMean: mean(changed),
    beforeMeasured: prior.length,
    beforeMean: mean(prior),
    answered: after.filter((n) => n.did !== null).length,
    readyToDecide: after.every((n) => n.past && (n.did !== null || n.wakeDate < today)),
    enough: changed.length >= 3 && prior.length >= 3,
  };
}

export function experimentFor(data: Data, eveningId: string): Experiment | null {
  return (
    Object.values(data.experiments).find(
      (e) => e.status === 'running' && e.nights.some((n) => n.eveningId === eveningId),
    ) ?? null
  );
}
