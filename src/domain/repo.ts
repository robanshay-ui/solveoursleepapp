/** Versioned local repositories. One key per repository, separated by profile. */
import type { Data, RepoName, Settings } from './types.ts';

export interface KV {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}
export type ProfileKind = 'local' | 'demo';
export const VERSION = 1;
export const ACTIVE_KEY = 'daybreak:active';

const REPOS: RepoName[] = ['settings', 'plans', 'logs', 'tagDefs', 'tagLinks', 'experiments', 'leagues', 'memberships', 'slates', 'outcomes'];
export const keyFor = (kind: ProfileKind, repo: RepoName) => `daybreak:${kind}:${repo}`;

/** Upgrade steps by source version. Add one here whenever VERSION goes up. */
const migrations: Record<number, (repo: RepoName, data: unknown) => unknown> = {};

export function newSettings(zone: string, now: number, extra: Partial<Settings> = {}): Settings {
  return {
    zone, nickname: '', defaultWake: '07:30', inBedMin: 480, windDownMin: 30, textScale: 1, reduceMotion: false,
    demoNow: null, replays: 0, conceptInterest: null, health: null, createdAt: now, ...extra,
  };
}

const LABELS = ['Home', 'Away game', 'Early lift', 'Study night', 'Late shift', 'Travel'];
export const tagId = (label: string) => label.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-');

export function emptyData(settings: Settings): Data {
  return {
    settings, plans: {}, logs: {}, tagDefs: Object.fromEntries(LABELS.map((l) => [tagId(l), { id: tagId(l), label: l }])),
    tagLinks: {}, experiments: {}, leagues: {}, memberships: {}, slates: {}, outcomes: {},
  };
}

export type LoadResult = { data: Data | null; damaged: RepoName[]; tooNew: boolean };

export async function load(kv: KV, kind: ProfileKind): Promise<LoadResult> {
  const damaged: RepoName[] = [];
  let tooNew = false;
  const found: Partial<Record<RepoName, unknown>> = {};
  await Promise.all(
    REPOS.map(async (repo) => {
      const raw = await kv.getItem(keyFor(kind, repo));
      if (raw === null) return;
      try {
        const env = JSON.parse(raw) as { v: number; data: unknown };
        if (typeof env?.v !== 'number' || typeof env.data !== 'object' || env.data === null) throw new Error('shape');
        if (env.v > VERSION) {
          tooNew = true;
          return;
        }
        let data = env.data;
        for (let v = env.v; v < VERSION; v++) data = migrations[v]!(repo, data) as object;
        found[repo] = data;
      } catch {
        // Keep the unreadable copy so nothing is lost, then carry on without it.
        damaged.push(repo);
        await kv.setItem(`${keyFor(kind, repo)}:damaged`, raw);
      }
    }),
  );
  if (!found.settings && !damaged.includes('settings')) return { data: null, damaged, tooNew };
  const base = emptyData(newSettings('UTC', 0));
  const settings = { ...base.settings, ...(found.settings as Partial<Settings> | undefined) };
  return { data: { ...base, ...found, settings } as Data, damaged, tooNew };
}

/** Write only repositories whose reference changed. */
export async function save(kv: KV, kind: ProfileKind, prev: Data | null, next: Data): Promise<void> {
  for (const repo of REPOS)
    if (!prev || prev[repo] !== next[repo]) await kv.setItem(keyFor(kind, repo), JSON.stringify({ v: VERSION, data: next[repo] }));
}

export async function erase(kv: KV, kind: ProfileKind): Promise<void> {
  for (const repo of REPOS) {
    await kv.removeItem(keyFor(kind, repo));
    await kv.removeItem(`${keyFor(kind, repo)}:damaged`);
  }
}
