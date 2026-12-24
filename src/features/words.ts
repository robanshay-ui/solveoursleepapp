import type { Energy, SleepLog, TimeReport } from '@/domain/types.ts';
import { fmtClock } from '@/domain/time.ts';

export const ENERGY: { value: Energy; label: string }[] = [
  { value: 'drained', label: 'Drained' },
  { value: 'okay', label: 'Okay' },
  { value: 'rested', label: 'Rested' },
];
export const energyWord = (e: Energy | null) => ENERGY.find((x) => x.value === e)?.label ?? 'Not recorded';
export const sourceWord = (s: SleepLog['source']) => (s === 'demo' ? 'Synthetic demo record' : 'Entered by you');
export function reportWord(r: TimeReport | null, zone: string): string {
  if (!r) return 'Not recorded';
  if (r.kind === 'unknown') return 'Unknown';
  return `${r.kind === 'approx' ? 'About ' : ''}${fmtClock(r.at, zone)}`;
}
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
