import type { CheckIn, Data, DemoScenario, League, Membership, Outcome, Slate, SlateNight, SlateRow } from './types.ts';
import { finish, lock, points, RuleError } from './score.ts';
import { addDays, clockDistance, clockToMinutes, currentEvening, dateAt, MIN, partsAt, resolveEvening, resolveLocal, weekday } from './time.ts';
import { overnight, typicalBedtime } from './stats.ts';

/** League weeks run Sunday evening through Saturday evening. */
export const weekEvenings = (l: Pick<League, 'weekStart'>) => Array.from({ length: 7 }, (_, i) => addDays(l.weekStart, i));

function mustResolve(date: string, clock: string, zone: string): number {
  const r = resolveLocal(date, clock, zone);
  if (r.kind === 'ok' || r.kind === 'repeated') return r.at;
  throw new RuleError('League clock could not be resolved.');
}
/** One shared deadline: Sunday 6 pm, before any target. */
export const deadlineOf = (l: Pick<League, 'weekStart' | 'zone'>) => mustResolve(l.weekStart, '18:00', l.zone);
/** Saturday night can be logged until Sunday 2 pm, leaving the afternoon for a rematch. */
export const closeOf = (l: Pick<League, 'weekStart' | 'zone'>) => mustResolve(addDays(l.weekStart, 7), '14:00', l.zone);

export function nextWeekStart(now: number, zone: string): string {
  const today = dateAt(now, zone);
  const sunday = addDays(today, (7 - weekday(today)) % 7);
  return now < deadlineOf({ weekStart: sunday, zone }) ? sunday : addDays(sunday, 7);
}

export type Phase = 'draft' | 'missed' | 'locked' | 'playing' | 'closed';
export function phaseOf(l: League, slate: Slate | undefined, now: number): Phase {
  if (now >= closeOf(l)) return slate?.locked || l.mode === 'shared' ? 'closed' : 'missed';
  if (l.mode === 'shared') return now < deadlineOf(l) ? 'draft' : 'playing';
  if (slate?.locked) return now < deadlineOf(l) ? 'locked' : 'playing';
  return now < deadlineOf(l) ? 'draft' : 'missed';
}

/* ---------- Slates ---------- */

export type RowState = {
  row: SlateRow;
  target: number | null;
  wakeAt: number | null;
  inBedMin: number | null;
  problem: 'gap' | 'invalid' | 'before-deadline' | 'wake-order' | null;
  repeated: boolean;
  /** Later than usual by this many minutes. A private flag only. */
  easyBy: number | null;
};

export const EASY_AFTER = 45;

export function rowState(row: SlateRow, league: League, typical: number | null): RowState {
  const base: RowState = { row, target: null, wakeAt: null, inBedMin: null, problem: null, repeated: false, easyBy: null };
  const bed = resolveEvening(row.eveningId, row.lightsOutClock, row.zone);
  const wake = resolveLocal(addDays(row.eveningId, 1), row.wakeClock, row.zone);
  if (bed.kind === 'gap' || wake.kind === 'gap') return { ...base, problem: 'gap' };
  if (bed.kind === 'invalid' || wake.kind === 'invalid') return { ...base, problem: 'invalid' };
  const target = bed.at;
  const wakeAt = wake.at;
  const usual = clockToMinutes(row.lightsOutClock)!;
  const over = typical === null ? 0 : clockDistance(typical, usual);
  return {
    ...base,
    target,
    wakeAt,
    inBedMin: Math.round((wakeAt - target) / MIN),
    repeated: bed.kind === 'repeated',
    easyBy: over >= EASY_AFTER ? Math.round(over) : null,
    problem: target <= deadlineOf(league) ? 'before-deadline' : wakeAt <= target ? 'wake-order' : null,
  };
}

export function lockSlate(slate: Slate, league: League, now: number): Slate {
  if (slate.locked) throw new RuleError('This slate is already locked.');
  if (now >= deadlineOf(league)) throw new RuleError('The deadline has passed.');
  const allowed = new Set(weekEvenings(league));
  const states = slate.rows.map((r) => rowState(r, league, null));
  if (states.some((s) => s.problem || s.target === null)) throw new RuleError('Fix the highlighted night first.');
  if (slate.rows.some((r) => !allowed.has(r.eveningId))) throw new RuleError('Pick nights inside the league week.');
  const nights: SlateNight[] = states.map((s) => ({ night: s.row.eveningId, target: s.target!, zone: s.row.zone }));
  const planned: Record<string, number> = {};
  for (const s of states) planned[s.row.eveningId] = s.inBedMin!;
  return { ...slate, rows: [...slate.rows].sort((a, b) => a.eveningId.localeCompare(b.eveningId)), locked: { at: now, nights: lock(nights, now), planned } };
}

export function draftRows(data: Data, league: League): SlateRow[] {
  const typical = typicalBedtime(data, addDays(league.weekStart, -1));
  return weekEvenings(league)
    .slice(0, 5)
    .map((e) => draftRow(data, e, typical));
}
export function draftRow(data: Data, eveningId: string, typical: number | null): SlateRow {
  const plan = data.plans[eveningId];
  const clock = (at: number, zone: string) => {
    const p = partsAt(at, zone);
    return `${String(p.h).padStart(2, '0')}:${String(p.mi).padStart(2, '0')}`;
  };
  if (plan?.status === 'saved')
    return {
      eveningId,
      lightsOutClock: clock(plan.lightsOutAt, plan.input.zone),
      wakeClock: clock(plan.wakeAt, plan.input.zone),
      zone: plan.input.zone,
    };
  const s = data.settings;
  const wake = clockToMinutes(s.defaultWake)!;
  // Start from the usual bedtime, rounded to five minutes, or work back from the default wake time.
  const bed = typical !== null ? Math.round(typical / 5) * 5 : wake - s.inBedMin;
  const m = ((bed % 1440) + 1440) % 1440;
  return {
    eveningId,
    lightsOutClock: `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`,
    wakeClock: s.defaultWake,
    zone: s.zone,
  };
}

/* ---------- Results ---------- */

export type NightResult = {
  night: SlateNight;
  points: number | null;
  attemptAt: number | null;
  lateMin: number | null;
  /** 'log' means the morning has arrived and nothing is recorded yet. */
  state: 'upcoming' | 'tonight' | 'log' | 'unknown' | 'scored';
};

export function slateResults(data: Data, slate: Slate, now: number): NightResult[] {
  return (slate.locked?.nights ?? []).map((night) => {
    const log = overnight(data, night.night);
    const attemptAt = log?.attempt && log.attempt.kind !== 'unknown' ? log.attempt.at : null;
    const evening = currentEvening(now, night.zone);
    const state: NightResult['state'] =
      attemptAt !== null ? 'scored'
      : log?.attempt?.kind === 'unknown' ? 'unknown'
      : night.night > evening ? 'upcoming'
      : night.night === evening ? 'tonight'
      : 'log';
    return {
      night,
      attemptAt,
      points: points(night.target, attemptAt),
      lateMin: attemptAt === null ? null : Math.ceil((attemptAt - night.target) / MIN),
      state,
    };
  });
}

export function closeWeek(data: Data, league: League, slate: Slate, now: number): Outcome {
  if (now < closeOf(league)) throw new RuleError('The week is still open.');
  const results = slateResults(data, slate, now).map((r) => r.points);
  const complete = results.length === 5 && !results.includes(null);
  return {
    leagueId: league.id,
    closedAt: now,
    results,
    total: complete ? results.reduce<number>((s, x) => s + (x ?? 0), 0) : null,
    board: null,
    status: 'private',
  };
}

/** Synthetic results for the demo. They never exist in a personal profile. */
export function demoPeerResults(peers: string[], scenario: DemoScenario, mine: (number | null)[]): { alias: string; optedIn: boolean; results: (number | null)[] }[] {
  const typical: (number | null)[][] = [
    [100, 75, 100, 50, 100],
    [100, 100, 25, 50, 100],
    [100, 100, 100, 100, null],
    [75, 100, 100, 100, 100],
    [50, 75, 0, 100, 75],
  ];
  return peers.map((alias, i) => {
    let results = [...typical[i % typical.length]!];
    let optedIn = i % 5 !== 3; // one synthetic player always keeps results private
    if (scenario === 'none-finish') results = [...results.slice(0, 4), null];
    if (scenario === 'tie' && i === 0 && !mine.includes(null)) results = [...mine].reverse();
    if (scenario === 'one-missing') {
      optedIn = true;
      results = i === 0 ? [100, 100, 100, 75, null] : results.map((r) => r ?? 100);
    }
    return { alias, optedIn, results };
  });
}

/** Publishing needs explicit consent and a complete week. The board holds aliases and ranks only. */
export function publish(league: League, membership: Membership, outcome: Outcome): Outcome {
  if (membership.consent !== true || membership.withdrawnAt !== null) throw new RuleError('Consent is needed to publish.');
  if (outcome.status === 'suppressed') throw new RuleError('This result was withdrawn.');
  if (outcome.total === null) throw new RuleError('Only complete weeks can be ranked.');
  const ranked = finish([
    { id: 'me', optedIn: true, results: outcome.results },
    ...demoPeerResults(league.peers, league.scenario, outcome.results).map((p) => ({ id: `peer:${p.alias}`, optedIn: p.optedIn, results: p.results })),
  ]);
  if (ranked.length < 2) return { ...outcome, board: null, status: 'too-few' };
  return {
    ...outcome,
    status: 'published',
    board: ranked.map((r) => ({ rank: r.rank, me: r.id === 'me', alias: r.id === 'me' ? membership.alias : r.id.slice(5) })),
  };
}

/** Withdrawal removes the whole published result, so nobody can compare before and after. */
export function withdraw(membership: Membership, outcome: Outcome | undefined, now: number): { membership: Membership; outcome: Outcome | undefined } {
  return {
    membership: { ...membership, consent: false, withdrawnAt: now },
    outcome: outcome && outcome.status !== 'private' ? { ...outcome, board: null, status: 'suppressed' } : outcome,
  };
}

/** A rematch copies the group, never the consent, the slate or the enrollment choices. */
export function rematchOf(league: League, id: string, now: number): League {
  return { ...league, id, weekStart: nextWeekStart(now, league.zone), previousId: league.id, createdAt: now };
}
export function newMembership(leagueId: string, alias: string, now: number): Membership {
  return {
    leagueId, alias, joinedAt: now, leftAt: null, consent: null, withdrawnAt: null, vote: null,
    agreedQuiet: false, checkIns: {}, cheers: [], recapOpenedAt: null, cardShared: null,
  };
}

/* ---------- Shared mode ---------- */

export const CHALLENGES = [
  { id: 'no-reply', title: 'Last message needs no answer', detail: 'Whatever you send last, make it one nobody has to reply to.' },
  { id: 'landing-spot', title: 'Phone gets a landing spot', detail: 'Pick one place out of reach and put your phone there when the quiet period starts.' },
] as const;
export const QUIET_CLOCK = '22:30';

export const CHEERS = [
  { id: 'coffee', text: 'Coffee’s on me in spirit' },
  { id: 'long-day', text: 'Long day. You got through it' },
  { id: 'easy-one', text: 'Hope tonight is an easy one' },
  { id: 'bus', text: 'Safe travels, no reply needed' },
] as const;

/** Cheers go out between 9 am and 8 pm, once a day, so they never land at night. */
export function cheerStatus(m: Membership, now: number, zone: string): 'ok' | 'night' | 'sent' {
  if (m.cheers.some((c) => c.date === dateAt(now, zone))) return 'sent';
  const h = partsAt(now, zone).h;
  return h >= 9 && h < 20 ? 'ok' : 'night';
}

export const RECAP_AFTER = 3;
export const BADGES = [
  { id: 'showed-up', label: 'Showed up', need: 'Check in on three mornings, whatever the answer' },
  { id: 'quiet-keeper', label: 'Quiet keeper', need: 'Keep the quiet period on three nights' },
  { id: 'good-neighbor', label: 'Good neighbor', need: 'Send a cheer' },
] as const;
export type BadgeId = (typeof BADGES)[number]['id'];

export function earnedBadges(m: Membership): BadgeId[] {
  const c: CheckIn[] = Object.values(m.checkIns);
  const out: BadgeId[] = [];
  if (c.length >= RECAP_AFTER) out.push('showed-up');
  if (c.filter((x) => x === 'yes').length >= 3) out.push('quiet-keeper');
  if (m.cheers.length > 0) out.push('good-neighbor');
  return out;
}
/** Exactly what leaves the device. Nothing else is added. */
export const cardText = (alias: string, badge: BadgeId) => `${alias} · ${BADGES.find((b) => b.id === badge)!.label} · Daybreak`;

export const JOIN_CODES: Record<string, { name: string; mode: 'ranked' | 'shared'; peers: string[] }> = {
  'DAWN-24': { name: 'Library Closers', mode: 'ranked', peers: ['Saffron', 'Dex', 'Halfmoon', 'Bao', 'Clementine'] },
  'QUIET-7': { name: 'Third Floor West', mode: 'shared', peers: ['Wren', 'Marlowe', 'Tuck', 'Inez'] },
};
