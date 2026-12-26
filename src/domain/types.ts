export type Energy = 'drained' | 'okay' | 'rested';

export type Settings = {
  zone: string;
  nickname: string;
  defaultWake: string;
  inBedMin: number;
  windDownMin: number;
  textScale: 1 | 1.2 | 1.45;
  reduceMotion: boolean;
  /** Demo profile only: the simulated clock. */
  demoNow: number | null;
  /** Times a prior routine was reused. Gates the paid concept preview. */
  replays: number;
  conceptInterest: 'interested' | 'not-interested' | null;
  /** Last Apple Health import. Null until the first one. */
  health: { sourceId: string; importedAt: number } | null;
  createdAt: number;
};

export type Obligation = { label: string; clock: string; bufferMin: number };
export type LateEvent = { label: string; clock: string };

/** What the person typed. Instants are always derived from this plus the zone. */
export type PlanInput = {
  eveningId: string;
  zone: string;
  wakeClock: string;
  /** When set, wakeClock is derived from the obligation. */
  obligation: Obligation | null;
  inBedMin: number;
  windDownMin: number;
  lateEvent: LateEvent | null;
  /** For a repeated local time on a clock-change night. */
  useLaterWake?: boolean;
};

export type Plan = {
  id: string;
  input: PlanInput;
  status: 'draft' | 'saved' | 'cancelled';
  wakeAt: number;
  lightsOutAt: number;
  windDownAt: number;
  copiedFrom: string | null;
  createdAt: number;
  updatedAt: number;
};

export type TimeReport =
  | { kind: 'exact' | 'approx'; at: number }
  | { kind: 'unknown' };

export type SleepLog = {
  id: string;
  kind: 'overnight' | 'nap';
  eveningId: string;
  wakeDate: string;
  zone: string;
  /** Estimated sleep. Null means not recorded, never zero. */
  sleepMinutes: number | null;
  asleepAt: number | null;
  wokeAt: number | null;
  awakeMinutes: number | null;
  source: 'manual' | 'demo' | 'health';
  /** The app or device behind an Apple Health record. */
  sourceName?: string;
  /** When things were put away. */
  putAway: TimeReport | null;
  /** When they tried to sleep. This is not sleep onset. */
  attempt: TimeReport | null;
  energy: Energy | null;
  createdAt: number;
  updatedAt: number;
};

export type Tag = { id: string; label: string };

export type ExperimentNight = { eveningId: string; did: 'yes' | 'no' | null };
export type Experiment = {
  id: string;
  change: string;
  tagId: string;
  /** Kept so the record still reads if the label is deleted later. */
  tagLabel: string;
  nights: ExperimentNight[];
  /** Frozen at start so later nights never slip into the "before" group. */
  baselineBefore: string;
  status: 'running' | 'finished';
  verdict: 'keep' | 'adjust' | 'drop' | null;
  createdAt: number;
};

export type LeagueMode = 'ranked' | 'shared' | 'solo';
export type DemoScenario = 'typical' | 'tie' | 'one-missing' | 'none-finish';

export type League = {
  id: string;
  name: string;
  code: string | null;
  mode: LeagueMode;
  zone: string;
  /** Sunday evening that opens the week. */
  weekStart: string;
  /** Synthetic people in the demo. Always empty in a personal profile. */
  peers: string[];
  scenario: DemoScenario;
  previousId: string | null;
  createdAt: number;
};

export type CheckIn = 'yes' | 'no' | 'unsure';
export type Membership = {
  leagueId: string;
  alias: string;
  joinedAt: number;
  leftAt: number | null;
  /** Consent to publish alias and rank. Asked fresh for every league. */
  consent: boolean | null;
  withdrawnAt: number | null;
  vote: string | null;
  agreedQuiet: boolean;
  checkIns: Record<string, CheckIn>;
  cheers: { date: string; cheerId: string }[];
  recapOpenedAt: number | null;
  cardShared: string | null;
};

export type SlateNight = { night: string; target: number; zone: string };
export type SlateRow = { eveningId: string; lightsOutClock: string; wakeClock: string; zone: string };
export type Slate = {
  leagueId: string;
  rows: SlateRow[];
  locked: { at: number; nights: readonly SlateNight[]; planned: Record<string, number> } | null;
  /** Private disruption notes by evening. */
  notes: Record<string, string>;
};

export type BoardEntry = { alias: string; rank: number; me: boolean };
export type Outcome = {
  leagueId: string;
  closedAt: number;
  results: (number | null)[];
  total: number | null;
  /** Null until published. Kept null when too few people finished. */
  board: BoardEntry[] | null;
  status: 'private' | 'published' | 'too-few' | 'suppressed';
};

export type Data = {
  settings: Settings;
  plans: Record<string, Plan>;
  logs: Record<string, SleepLog>;
  tagDefs: Record<string, Tag>;
  tagLinks: Record<string, string[]>;
  experiments: Record<string, Experiment>;
  leagues: Record<string, League>;
  memberships: Record<string, Membership>;
  slates: Record<string, Slate>;
  outcomes: Record<string, Outcome>;
};
export type RepoName = keyof Data;
