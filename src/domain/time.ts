/**
 * Time rules for the whole app.
 *
 * - Instants are UTC epoch milliseconds.
 * - An evening ID is the local calendar date the evening began ("2026-12-23").
 *   The wake date is a separate value, normally the following date.
 * - Clock times are entered as "HH:MM" and resolved in an explicit IANA zone.
 *   Zone changes can make a clock time impossible or ambiguous, and callers must handle both.
 */
export const MIN = 60_000;
export const DAY = 86_400_000;

export type LocalParts = { y: number; mo: number; d: number; h: number; mi: number };

const formatters = new Map<string, Intl.DateTimeFormat>();
function formatter(zone: string): Intl.DateTimeFormat {
  let f = formatters.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
    formatters.set(zone, f);
  }
  return f;
}

export function isZone(zone: string): boolean {
  try {
    formatter(zone);
    return zone.length > 0;
  } catch {
    return false;
  }
}

export function partsAt(at: number, zone: string): LocalParts {
  // en-US numeric order is fixed: MM/DD/YYYY, HH:MM. Parsing digits avoids relying on
  // formatToParts, which has had gaps in some JS engines.
  const n = formatter(zone).format(at).match(/\d+/g)!.map(Number);
  return { mo: n[0]!, d: n[1]!, y: n[2]!, h: n[3]! % 24, mi: n[4]! };
}

const pad = (n: number) => String(n).padStart(2, '0');

export function dateAt(at: number, zone: string): string {
  const p = partsAt(at, zone);
  return `${p.y}-${pad(p.mo)}-${pad(p.d)}`;
}

export function clockAt(at: number, zone: string): string {
  const p = partsAt(at, zone);
  return `${pad(p.h)}:${pad(p.mi)}`;
}

function dateUTC(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y!, m! - 1, d!);
}

export function isDate(date: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && new Date(dateUTC(date)).toISOString().slice(0, 10) === date;
}

export function addDays(date: string, n: number): string {
  return new Date(dateUTC(date) + n * DAY).toISOString().slice(0, 10);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((dateUTC(b) - dateUTC(a)) / DAY);
}

/** 0 = Sunday. */
export function weekday(date: string): number {
  return new Date(dateUTC(date)).getUTCDay();
}

export function clockToMinutes(clock: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(clock);
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  return h < 24 && mi < 60 ? h * 60 + mi : null;
}

export function minutesToClock(total: number): string {
  const m = ((Math.round(total) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

export type Resolved =
  | { kind: 'ok'; at: number }
  | { kind: 'repeated'; at: number; later: number }
  | { kind: 'gap' }
  | { kind: 'invalid' };

/** Resolve a wall-clock time on a date in a zone, reporting DST gaps and repeats. */
export function resolveLocal(date: string, clock: string, zone: string): Resolved {
  const minutes = clockToMinutes(clock);
  if (minutes === null || !isDate(date) || !isZone(zone)) return { kind: 'invalid' };
  const wall = dateUTC(date) + minutes * MIN;
  const offsets = new Set<number>();
  for (const probe of [wall - DAY, wall, wall + DAY]) {
    const p = partsAt(probe, zone);
    offsets.add(Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi) - Math.floor(probe / MIN) * MIN);
  }
  const hits = [...offsets]
    .map((o) => wall - o)
    .filter((at) => dateAt(at, zone) === date && clockAt(at, zone) === minutesToClock(minutes))
    .sort((a, b) => a - b);
  if (hits.length === 0) return { kind: 'gap' };
  if (hits.length === 1) return { kind: 'ok', at: hits[0]! };
  return { kind: 'repeated', at: hits[0]!, later: hits[1]! };
}

/** The calendar date a clock time falls on for a given evening. Before noon means the next date. */
export function dateForEveningClock(eveningId: string, clock: string): string {
  const m = clockToMinutes(clock);
  return m !== null && m < 720 ? addDays(eveningId, 1) : eveningId;
}

export function resolveEvening(eveningId: string, clock: string, zone: string): Resolved {
  return resolveLocal(dateForEveningClock(eveningId, clock), clock, zone);
}

/** The evening in progress or ahead right now. Until 4 am, it is still last night. */
export function currentEvening(now: number, zone: string): string {
  const p = partsAt(now, zone);
  const today = dateAt(now, zone);
  return p.h < 4 ? addDays(today, -1) : today;
}

/** Signed shortest distance from a to b on a 24-hour clock, in minutes (-720..720). */
export function clockDistance(a: number, b: number): number {
  const d = (((b - a) % 1440) + 1440) % 1440;
  return d > 720 ? d - 1440 : d;
}

/**
 * Median of clock times. The circle is cut at the emptiest point so 11:50 pm and
 * 12:10 am average to midnight, and daytime sleepers work too.
 */
export function clockMedian(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = values.map((v) => ((v % 1440) + 1440) % 1440).sort((a, b) => a - b);
  let cut = 0;
  let widest = -1;
  sorted.forEach((v, i) => {
    const next = i + 1 < sorted.length ? sorted[i + 1]! : sorted[0]! + 1440;
    if (next - v > widest) {
      widest = next - v;
      cut = (i + 1) % sorted.length;
    }
  });
  const unwrapped = [...sorted.slice(cut), ...sorted.slice(0, cut).map((v) => v + 1440)];
  return ((median(unwrapped)! % 1440) + 1440) % 1440;
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

export function mean(values: number[]): number | null {
  return values.length ? values.reduce((s, v) => s + v, 0) / values.length : null;
}

/* ---------- Formatting ---------- */

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WDL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function fmtDuration(minutes: number): string {
  const m = Math.round(Math.abs(minutes));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0) return `${r}m`;
  return r === 0 ? `${h}h` : `${h}h ${pad(r)}m`;
}

/** For headlines: "38 minutes", "1h 05m". */
export function fmtGap(minutes: number): string {
  const m = Math.round(Math.abs(minutes));
  return m < 60 ? `${m} minute${m === 1 ? '' : 's'}` : fmtDuration(m);
}

/** Long form for screen readers. */
export function sayDuration(minutes: number): string {
  const m = Math.round(Math.abs(minutes));
  const h = Math.floor(m / 60);
  const r = m % 60;
  const hs = h ? `${h} hour${h === 1 ? '' : 's'}` : '';
  const ms = r || !h ? `${r} minute${r === 1 ? '' : 's'}` : '';
  return [hs, ms].filter(Boolean).join(' ');
}

export function fmtMinutesClock(total: number): string {
  const m = ((Math.round(total) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  return `${h % 12 || 12}:${pad(m % 60)}\u00a0${h < 12 ? 'am' : 'pm'}`;
}

export function fmtClock(at: number, zone: string): string {
  const p = partsAt(at, zone);
  return fmtMinutesClock(p.h * 60 + p.mi);
}

export const fmtWeekday = (date: string) => WD[weekday(date)]!;
export const fmtWeekdayLong = (date: string) => WDL[weekday(date)]!;
export function fmtDay(date: string): string {
  const [, m, d] = date.split('-').map(Number);
  return `${MO[m! - 1]}\u00a0${d}`;
}
export const fmtDate = (date: string) => `${fmtWeekday(date)}, ${fmtDay(date)}`;
export function fmtRange(a: string, b: string): string {
  return a.slice(0, 7) === b.slice(0, 7) ? `${fmtDay(a)} – ${Number(b.slice(8))}` : `${fmtDay(a)} – ${fmtDay(b)}`;
}
export const zoneCity = (zone: string) => zone.split('/').pop()!.replace(/_/g, ' ');
