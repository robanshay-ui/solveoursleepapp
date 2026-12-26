# Progress

Read this first when resuming. Last updated Dec 25, 2026.

## State

Every milestone that can be built without an Apple device or a server is built. All checks pass. Work happens in `solveoursleepapp`, on `main`. It was moved here from a side branch of another repository, which is no longer updated. The app isn't deployed. A shared preview is at https://claude.ai/artifact/MTY4rwJnHxKcPiPg7nzsow, private until its owner shares it.

| Area | Status |
|---|---|
| Time, scoring, statistics, league rules, storage | Done, unit tested, scoring matches `reference/targets.mjs` |
| Today, log, night detail | Done |
| Tonight: planner, conflicts, revisions, week strip | Done |
| Patterns: 7 and 28 nights, comparison, steadiness, adherence, energy, naps | Done |
| Five-night experiments | Done |
| League: slate, lock, play, close, publish, withdraw, rematch, solo week, shared challenge, recap card | Done, **simulated players only** |
| Personal and demo profiles, reset, export, damaged-storage recovery | Done |
| Plus concept | Copy only, no checkout |
| Apple Health import | Built, **never run on an iPhone**. Night logic is unit tested and the screen is browser tested with sample data. Next step is a development build on a real device |
| Accounts, real groups, server-side deadline | **Not started.** Needs a backend decision |

## Next task

1. Run on a physical iPhone and work through "Not verified" below. This comes before any new feature.
2. Prove the Apple Health import on that iPhone: permission prompt, refusal, no data, real sources, and entries added by hand in the Health app. An empty result must not be read as a denied permission.
3. Decide on a backend before promising real groups. The deadline lock and the everyone-consents rule only mean something on a server.

## Commands

See `README.md`. In short: `npm run check`, then `npm run preview` and `npm run e2e`.

## Verified

- 43 unit tests, including the reference tests: daylight-saving gaps and repeats, score boundaries, ties, missing players, consent, withdrawal, storage versions.
- 13 browser journeys against the production web build: plan and revise, patterns and deleted labels, offline restart, league from publish to rematch to close, experiment, shared group, midnight rollover, profile isolation, keyboard and drag, solo week, ties and missing players.
- Layout at 320, 390 and 430 px, plus the largest in-app text size at 320 and 390.
- Screens reviewed by eye, including less common states.
- The shared preview in a locked-down test frame (`npm run e2e:artifact`). Not checked on claude.ai itself.

## Not verified

- `src/features/health.ios.ts` against real HealthKit. It type-checks and bundles, and the generated iOS settings ask for sleep reading only. No native build has been made.
- iOS or Android at all: native fonts, safe areas, keyboard, share sheet, `Intl` time zones in Hermes.
- VoiceOver and TalkBack. Labels and roles exist and keyboard use is tested in a browser only.
- The phone's own text size setting. Only the in-app size is tested.
- `expo-doctor` passed 18 of 20 checks. The other two could not reach Expo's servers from the build machine.
- Whether anyone wants to use this. No person has tried it.

## Decisions to know about

- A night is stored by the evening it began. Patterns says "Into Thu, Dec 24" for the wake date. League and experiments use the evening. The night page shows both.
- The main comparison covers the 28 nights before last night, so its range is one day earlier than the 28-night average above it.
- Going to bed early scores the same as on time. There is no bonus for longer sleep.
- One withdrawn or missing consent hides the whole board, so nobody can be worked out by elimination.
- The demo's clock times, energy ratings and most plans were invented. The specification's fixture only gives wake date, label and duration for most nights.
- Apple Health import reads one source at a time, never counts time in bed as sleep, and leaves out naps and daytime sleep. A daytime sleeper gets nothing from it yet.
- Sleep entered by hand stays unless the person switches that night to the imported one.
- Import never fills in when someone tried to sleep, so league scores stay self-reported.
- Import runs only when asked. A deleted night is offered again next time.
- The solo week in personal profiles is an addition to the specification.
- Expo's servers were unreachable, so package versions are pinned from `expo/bundledNativeModules.json`. Run `npx expo install --check` when online.

## Known limits

- League scores are self-reported and easy to game.
- The deadline lock uses the device clock.
- At 320 px each night in the seven-night plot is about 33 px wide. The 44 px earlier and later buttons do the same job.
- Tests cover text that fits, not wording quality in other languages. English only.

## Log

- Extracted the specification and reference files, checked their arithmetic, ported the scoring with parity tests.
- Built storage, league and experiment rules, then all screens.
- Browser tests found and fixed: dead back button on opened links, Space key on radios and tabs, times breaking mid-word at large text, clipped rows at 320 px.
- Final visual pass fixed: Today's main button blending into the hill, grey flash when a tab first opens, the current week listed twice in League, ambiguous night dates, dates splitting across lines.
