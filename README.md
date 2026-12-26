# Daybreak

An iPhone-first sleep planner, private pattern finder and five-night league. Expo, React Native, TypeScript. The product specification is `reference/SPEC.md`. Current state and next steps are in `progress.md`.

## Browser preview

Needs Node 22.18 or newer.

```sh
git clone https://github.com/robanshay-ui/solveoursleepapp.git
cd solveoursleepapp
npm ci
npm run build:web
npm run preview        # http://localhost:4173
```

Choose **Explore the demo** for made-up data on a fixed clock (Thu, Dec 24, 2026, 8:10 am New York). The `Demo` pill at the top moves that clock or resets the demo. **Start my own** opens an empty personal profile that uses the real clock. The two never share storage.

For live reload, run `npm run web`.

## Shared preview

`npm run build:artifact` writes `dist-artifact/`, a copy that runs inside a claude.ai artifact. `npm run e2e:artifact` checks it in a locked-down frame. To update the shared preview, publish `index.html`, `route.js`, `app.js` and the four fonts to the artifact listed in `progress.md`. The `.png` files aren't needed.

Everyone who opens it gets their own data in their own browser. It has no offline cache, and export copies text instead of downloading a file.

## iPhone

```sh
npm run ios            # needs a Mac with Xcode
npm start              # or open in a development build on a phone
```

Apple Health needs a development build. Expo Go can't read it. From Windows, build in the cloud with a paid Apple Developer account and an Expo account:

```sh
npx eas-cli device:create                                  # register the iPhone
npx eas-cli build --platform ios --profile development
```

Neither has been run yet. See "Not verified" in `progress.md`.

## Checks

```sh
npm run check          # types, lint, unit tests, web build
npm run preview &      # then, in the same shell:
npm run e2e            # browser journeys and layouts
npm run e2e -- league  # only tests whose name contains "league"
SHOTS=/tmp/shots npm run e2e
```

`e2e` needs Playwright with Chromium. It isn't a dependency of this package. Install it globally and run with `NODE_PATH=$(npm root -g)`.

## Layout

| Path | What's there |
|---|---|
| `src/domain` | Time, scoring, statistics, league rules, storage format. Plain TypeScript, no React, fully unit tested |
| `src/store` | The one store: loads, saves in order, closes finished weeks |
| `src/ui` | Theme, text, controls, landscape, plots |
| `src/features` | Pieces shared by several screens |
| `src/app` | Screens (expo-router) |
| `e2e` | Browser tests |
| `reference` | The original specification, scoring code and fixture, unmodified |

## Working together

- Start a branch for each change and open a pull request into `main`.
- Run `npm run check` and `npm run e2e` before asking for review.
- Update `progress.md` when something is finished or decided, so nobody has to ask where things stand.
- This repository is public. Don't commit real sleep records, exports or keys.
