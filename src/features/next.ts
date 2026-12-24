import type { Href } from 'expo-router';

import { experimentFor, experimentView } from '@/domain/experiment.ts';
import { closeOf, deadlineOf, phaseOf } from '@/domain/league.ts';
import { savedPlan } from '@/domain/plan.ts';
import { overnight, strongestPair } from '@/domain/stats.ts';
import type { Data } from '@/domain/types.ts';
import { addDays, DAY, fmtClock, fmtDuration } from '@/domain/time.ts';

export type NextStep = { headline: string; body: string; action: string; href: Href };

/** One suggestion for Today: the most time-sensitive thing first, then an observation. */
export function nextStep(data: Data, now: number, today: string, tonight: string): NextStep | null {
  const lastEvening = addDays(today, -1);
  const active = Object.values(data.leagues).filter((l) => !data.memberships[l.id]?.leftAt);

  const exp = experimentFor(data, lastEvening);
  if (exp && overnight(data, lastEvening) && exp.nights.find((n) => n.eveningId === lastEvening)?.did === null)
    return { headline: `Did you try it?`, body: `Last night was part of your experiment: ${exp.change.toLowerCase()}.`, action: 'Answer yes or no', href: `/experiment/${exp.id}` };

  for (const e of Object.values(data.experiments))
    if (e.status === 'running' && experimentView(data, e, today).readyToDecide)
      return { headline: 'Five nights are in.', body: `Look at how “${e.change}” went and decide what to do with it.`, action: 'See the nights side by side', href: `/experiment/${e.id}` };

  for (const l of active) {
    const phase = phaseOf(l, data.slates[l.id], now);
    if (phase === 'draft' && l.mode !== 'shared' && deadlineOf(l) - now < 1.5 * DAY)
      return { headline: 'Your five nights aren’t locked yet.', body: `${l.name} closes entries at ${fmtClock(deadlineOf(l), l.zone)} on Sunday.`, action: 'Pick five nights', href: { pathname: '/league/slate', params: { id: l.id } } };
    const o = data.outcomes[l.id];
    if (phase === 'closed' && o?.status === 'private' && o.total !== null && l.mode === 'ranked' && data.memberships[l.id]?.consent === null && now - closeOf(l) < 6 * DAY)
      return { headline: `${l.name} is in the books.`, body: 'All five nights counted. Your total is private until you choose otherwise.', action: 'Open your score sheet', href: `/league/${l.id}` };
  }

  if (!savedPlan(data, tonight)) {
    return { headline: 'Tonight has no plan yet.', body: 'Start from the first thing you have to be up for and work backwards.', action: 'Plan tonight', href: '/tonight' };
  }

  const pair = strongestPair(data, addDays(today, -28), addDays(today, -1));
  if (pair?.gap && Math.abs(pair.gap) >= 10) return insight(data, pair.a.tagId, pair.b.tagId, pair.gap, pair.a.mean!, pair.b.mean!);
  const plan = savedPlan(data, tonight)!;
  return { headline: `Wind down at ${fmtClock(plan.windDownAt, plan.input.zone)}.`, body: `Lights out at ${fmtClock(plan.lightsOutAt, plan.input.zone)}.`, action: 'Open tonight', href: '/tonight' };

  function insight(d: Data, a: string, b: string, gap: number, am: number, bm: number): NextStep {
    const [A, B] = [d.tagDefs[a]!.label, d.tagDefs[b]!.label];
    return {
      headline: `${fmtDuration(gap).replace(/^(\d+)m$/, '$1 minutes')} ${gap < 0 ? 'less' : 'more'} on “${B}” nights.`,
      body: `${fmtDuration(bm)} on average, against ${fmtDuration(am)} on “${A}” nights over the last 28 days.`,
      action: 'See every night behind it',
      href: { pathname: '/compare', params: { a, b } },
    };
  }
}
