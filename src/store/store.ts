import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { AppState as NativeAppState, Platform } from 'react-native';

import { advanceDemo, demoData } from '@/domain/demo.ts';
import { ACTIVE_KEY, emptyData, erase, load, newSettings, save, type ProfileKind } from '@/domain/repo.ts';
import type { Data, RepoName, Settings } from '@/domain/types.ts';
import { closeOf, closeWeek } from '@/domain/league.ts';
import { currentEvening, dateAt, isZone } from '@/domain/time.ts';

export type StoreState = {
  status: 'loading' | 'ready';
  kind: ProfileKind | null;
  data: Data | null;
  damaged: RepoName[];
  tooNew: boolean;
  saveFailed: boolean;
};

let state: StoreState = { status: 'loading', kind: null, data: null, damaged: [], tooNew: false, saveFailed: false };
const listeners = new Set<() => void>();
function set(next: Partial<StoreState>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

let queue: Promise<unknown> = Promise.resolve();
/** Writes run in order. A failure is shown, never swallowed. */
function enqueue(job: () => Promise<void>): Promise<boolean> {
  const run = queue.then(job).then(
    () => {
      if (state.saveFailed) set({ saveFailed: false });
      return true;
    },
    () => {
      set({ saveFailed: true });
      return false;
    },
  );
  queue = run;
  return run;
}

export function deviceZone(): string {
  const z = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return z && isZone(z) ? z : 'UTC';
}

export const nowOf = (s: Settings) => s.demoNow ?? Date.now();

/** Freeze results for any locked week whose close time has passed. */
function settle(data: Data): Data {
  const now = nowOf(data.settings);
  let outcomes = data.outcomes;
  for (const league of Object.values(data.leagues)) {
    const slate = data.slates[league.id];
    if (league.mode === 'shared' || !slate?.locked || outcomes[league.id] || now < closeOf(league)) continue;
    outcomes = { ...outcomes, [league.id]: closeWeek(data, league, slate, now) };
  }
  return outcomes === data.outcomes ? data : { ...data, outcomes };
}

export async function boot() {
  try {
    const kind = (await AsyncStorage.getItem(ACTIVE_KEY)) as ProfileKind | null;
    if (kind !== 'local' && kind !== 'demo') return set({ status: 'ready', kind: null, data: null });
    const r = await load(AsyncStorage, kind);
    if (!r.data) return set({ status: 'ready', kind: null, data: null, damaged: r.damaged, tooNew: r.tooNew });
    set({ status: 'ready', kind, data: settle(r.data), damaged: r.damaged, tooNew: r.tooNew });
  } catch {
    set({ status: 'ready', saveFailed: true });
  }
}

export function update(fn: (d: Data) => Data): Promise<boolean> {
  const { data, kind } = state;
  if (!data || !kind) return Promise.resolve(false);
  const next = settle(fn(data));
  if (next === data) return Promise.resolve(true);
  set({ data: next });
  // Never write over data from a newer version of the app.
  if (state.tooNew) return Promise.resolve(false);
  return enqueue(() => save(AsyncStorage, kind, data, next));
}

export async function openProfile(kind: ProfileKind, nickname = ''): Promise<void> {
  await queue;
  const r = await load(AsyncStorage, kind);
  const data = r.data ?? (kind === 'demo' ? demoData() : emptyData(newSettings(deviceZone(), Date.now(), { nickname })));
  set({ status: 'ready', kind, data: settle(data), damaged: r.damaged, tooNew: r.tooNew });
  await enqueue(async () => {
    if (!r.data && !r.tooNew) await save(AsyncStorage, kind, null, data);
    await AsyncStorage.setItem(ACTIVE_KEY, kind);
  });
}

export async function resetDemo(): Promise<void> {
  const data = demoData();
  if (state.kind === 'demo') set({ data, damaged: [], tooNew: false });
  await enqueue(async () => {
    await erase(AsyncStorage, 'demo');
    await save(AsyncStorage, 'demo', null, data);
  });
}

export async function deleteProfile(kind: ProfileKind): Promise<void> {
  set({ kind: null, data: null, damaged: [], tooNew: false });
  await enqueue(async () => {
    await erase(AsyncStorage, kind);
    await AsyncStorage.removeItem(ACTIVE_KEY);
  });
}

export const moveDemoClock = (to: number, fill: boolean) => update((d) => (d.settings.demoNow === null ? d : advanceDemo(d, to, fill)));

export const patchSettings = (patch: Partial<Settings>) => update((d) => ({ ...d, settings: { ...d.settings, ...patch } }));

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export const useStore = () => useSyncExternalStore(subscribe, () => state, () => state);

/** Screens below the profile gate always have data. */
export function useData(): Data {
  const { data } = useStore();
  if (!data) throw new Error('No profile is open');
  return data;
}

/** Current instant, today's local date and the evening being planned. Refreshes each minute. */
export function useClock() {
  const { settings } = useData();
  const [, tick] = useState(0);
  const live = settings.demoNow === null;
  useEffect(() => {
    if (!live) return;
    const bump = () => {
      tick((n) => n + 1);
      update((d) => d); // closes any league week whose time has passed
    };
    const id = setInterval(bump, 30_000);
    const sub = NativeAppState.addEventListener('change', (s) => s === 'active' && bump());
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [live]);
  const now = nowOf(settings);
  const tonight = currentEvening(now, settings.zone);
  return { now, today: dateAt(now, settings.zone), tonight, zone: settings.zone };
}

// Another browser tab changed the same storage: reload instead of overwriting it.
if (Platform.OS === 'web' && typeof window !== 'undefined')
  window.addEventListener('storage', (e) => {
    if (e.key === null || e.key.startsWith('daybreak:')) void boot();
  });
