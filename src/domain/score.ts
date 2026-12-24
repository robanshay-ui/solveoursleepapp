/** Typed equivalent of reference/targets.mjs. Parity is tested against that file. */
import type { SlateNight } from './types.ts';

export const BANDS = [
  { upTo: 15, points: 100 },
  { upTo: 30, points: 75 },
  { upTo: 45, points: 50 },
  { upTo: 60, points: 25 },
] as const;

export class RuleError extends Error {}
function must(ok: boolean, message: string): asserts ok {
  if (!ok) throw new RuleError(message);
}

export function lock(plans: SlateNight[], now: number): readonly SlateNight[] {
  must(plans.length === 5, 'Pick exactly five nights.');
  must(Number.isSafeInteger(now), 'The clock is not valid.');
  const sorted = plans
    .map(({ night, target, zone }) => {
      must(/^\d{4}-\d{2}-\d{2}$/.test(night), 'A night has no date.');
      must(Number.isSafeInteger(target) && target > now, 'Every target must still be ahead of you.');
      must(typeof zone === 'string' && zone.length > 0, 'A night has no time zone.');
      return Object.freeze({ night, target, zone });
    })
    .sort((a, b) => a.target - b.target);
  must(new Set(sorted.map((p) => p.night)).size === 5, 'Pick five different nights.');
  must(new Set(sorted.map((p) => p.target)).size === 5, 'Two nights share the same target.');
  return Object.freeze(sorted);
}

export function points(target: number, actual: number | null | undefined): number | null {
  must(Number.isSafeInteger(target), 'The target is not valid.');
  if (actual == null) return null;
  must(Number.isSafeInteger(actual), 'The attempt is not valid.');
  const late = Math.ceil((actual - target) / 60_000);
  return BANDS.find((b) => late <= b.upTo)?.points ?? 0;
}

export type Player = { id: string; optedIn: boolean; withdrawn?: boolean; results: (number | null)[] };
export type Ranked = { id: string; total: number; rank: number };

export function finish(players: Player[]): Ranked[] {
  must(new Set(players.map((p) => p.id)).size === players.length, 'Duplicate player.');
  const qualified: { id: string; total: number }[] = [];
  for (const p of players) {
    if (!p.optedIn || p.withdrawn) continue;
    must(p.results.length === 5, 'A slate has five nights.');
    must(p.results.every((n) => n === null || [0, 25, 50, 75, 100].includes(n)), 'Unknown score.');
    if (p.results.includes(null)) continue;
    qualified.push({ id: p.id, total: p.results.reduce<number>((s, x) => s + (x ?? 0), 0) });
  }
  if (qualified.length < 2) return [];
  qualified.sort((a, b) => b.total - a.total);
  let rank = 0;
  return qualified.map((p, i) => {
    if (i === 0 || p.total !== qualified[i - 1]!.total) rank = i + 1;
    return { ...p, rank };
  });
}
