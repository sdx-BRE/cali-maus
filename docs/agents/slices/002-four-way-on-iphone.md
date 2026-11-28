---
date: 2026-11-28
ticket: none
slice: done
---

# Four-way on iPhone

## Goal
The controller drives only forward, back, left and right (the mouse cannot drive diagonally and cannot take two directions at once), and the app is published for free over HTTPS on GitHub Pages so it runs on the iPhone in Bluefy.

Ticket: none

Builds on slice `001-mouse-controller.md` (done, merged into `main`).

## Repos

| Repo | Branch | Target | Umbrella MR |
|---|---|---|---|
| `.` | `feat/four-way-on-iphone` | `main` | https://github.com/sdx-BRE/cat-racer/pull/7 |

## Flow
1. **Direction rule** (`src/controller/direction.ts`, pure functions): only the four basic directions exist. Of several held inputs, only the most recently pressed one drives; when pad and keyboard are held together, the source pressed most recently wins. Nothing is ever combined into a diagonal.
2. **Direction pad** (`DirectionPad`) shows 4 buttons ↑ ← → ↓ in the 3×3 grid (corners and centre empty). **Keyboard** (`useKeyboardDrive`) and the **controller page** (`ControllerView`) use the rule of step 1; the drive loop (`useDriveLoop`) is unchanged and keeps the 100 ms default interval, which the user confirmed on the real mouse.
3. **Debug panel** (`DebugPanel`) loses the "Diagonalen" checkbox. **Controller settings** lose the `diagonals` field; an old stored `diagonals` value in `localStorage` is ignored on load (`settingsFromRecord` reads only known fields) and dropped on the next save. **Protocol** (`src/ble/mouse-protocol.ts`) loses the four diagonal constants; raw hex frames can still send any byte.
4. **Connect page** (`ConnectView`): the unsupported-browser hint also names Bluefy for the iPhone (Safari on iOS has no Web Bluetooth).
5. **Deploy workflow** (`.github/workflows/deploy-pages.yml`, new top-level folder `.github/` approved by the user): on every push to `main` and on manual "Run workflow", a GitHub Actions job installs with pnpm, runs `pnpm check:js`, builds with `pnpm build-only --base=/cat-racer/`, copies `dist/index.html` to `dist/404.html`, and a second job deploys `dist/` to GitHub Pages. A red check deploys nothing; the last published version stays online. `pnpm dev` stays on `/`.
6. **iPhone**: the user opens `https://sdx-bre.github.io/cat-racer/` in Bluefy, which provides Web Bluetooth, and connects to `pets`. A reload of a deep link (`/cat-racer/controller`) gets `404.html`, which is the app, and the router guard sends it to the connect page because a reload loses the device anyway.
7. **README**: the drive and debug sections lose the diagonals, test question 4 records the result (no diagonal driving), and a new section "iPhone" explains Pages and Bluefy.

Out of scope: a PWA or home-screen install, a custom domain, PR preview deploys.

## Decisions
- Directions: `forward`, `back`, `left`, `right` only (bits `1`, `2`, `4`, `8`). `HeldDirection` has these four values; the diagonal values, `cancelOpposites` and `combineDirections` are removed with their tests.
- `resolveDirection(held)`: the most recently pressed held direction, `DIRECTION.stop` when none is held; no `diagonals` parameter.
- `combineSources(pad, keyboard, newest)`: the only held source when one is `stop`, else the source named by `newest`; no `diagonals` parameter.
- `DirectionPad`: 4 buttons "Vorwärts" ↑ (row 1, column 2), "Links" ← (row 2, column 1), "Rechts" → (row 2, column 3), "Rückwärts" ↓ (row 3, column 2); no `diagonals` prop; at least 72 × 72 CSS px stays.
- `useKeyboardDrive()` takes no `diagonals` input.
- `ControllerSettings` is `speed`, `intervalMs`, `extraByte`, `writeMode`, `debug`; `isControllerSettings` no longer checks `diagonals`; the `localStorage` key `cat-racer.controller-settings` stays; no migration step (an extra stored field is ignored).
- `DIRECTION` is `stop`, `forward`, `back`, `left`, `right`.
- Unsupported-browser hint: "Dieser Browser kann kein Web Bluetooth – bitte Chrome oder Edge nutzen, auf dem iPhone die App Bluefy".
- Hosting: GitHub Pages of the public repo `sdx-BRE/cat-racer`, URL `https://sdx-bre.github.io/cat-racer/`, Pages source "GitHub Actions" (set once by the user in the repo settings).
- Workflow `.github/workflows/deploy-pages.yml`: triggers `push` to `main` and `workflow_dispatch`; `permissions: contents: read, pages: write, id-token: write`; `concurrency: group: pages, cancel-in-progress: false`. Job `build`: `actions/checkout@v7`, `pnpm/action-setup@v6` with `version: 10.28.0` (the repo has no `packageManager` field), `actions/setup-node@v7` with `node-version: 24` and `cache: pnpm`, `pnpm install --frozen-lockfile`, `pnpm check:js`, `pnpm build-only --base=/cat-racer/`, `cp dist/index.html dist/404.html`, `actions/configure-pages@v6`, `actions/upload-pages-artifact@v5` with `path: dist`. Job `deploy`: `needs: build`, `environment: github-pages` with the page URL, `actions/deploy-pages@v5`. Versions verified with `git ls-remote --tags` on 2026-11-28.
- The base path `/cat-racer/` is passed only on the CLI in the workflow, not in `vite.config.ts`; the router already uses `import.meta.env.BASE_URL` (`src/router/index.ts`), and `vite build --base=/cat-racer/` was verified to prefix every asset path.
- Deep-link reload: `404.html` is a copy of `index.html` (GitHub answers it with status 404, the app still loads); history mode `createWebHistory` stays.

## Tasks
### Section A: four-directions — only forward, back, left, right; newest input wins; no diagonals setting
MR .: https://github.com/sdx-BRE/cat-racer/pull/8
- [x] 1. `.`: four directions only, newest held direction wins, newest source wins between pad and keyboard; remove diagonal values, `cancelOpposites` and `combineDirections` (files: `src/controller/direction.ts`, `tests/unit/controller/direction.test.ts`) — done when: its unit tests pass for each direction, two held directions in both orders, release of the newest, and both sources held; type-check of the callers may stay red until tasks 2 to 4 (later-task rule)
- [x] 2. `.`: direction pad with 4 buttons and no `diagonals` prop (files: `src/components/DirectionPad.vue`, `tests/unit/components/DirectionPad.test.ts`) — done when: its component test passes for 4 labelled buttons, hold, release, pointercancel and two buttons held (newest wins)
- [x] 3. `.`: keyboard drive without `diagonals` input, newest held key wins (files: `src/composables/useKeyboardDrive.ts`, `tests/unit/composables/useKeyboardDrive.test.ts`) — done when: its unit tests pass for single keys, two held keys in both orders, repeat and focus in an input
- [x] 4. `.`: controller page without diagonals: pad without the prop, keyboard without the input, `combineSources` without the flag (files: `src/pages/ControllerView.vue`, `tests/unit/pages/ControllerView.test.ts`) — done when: its component test passes for pad and key held together (newest source wins, no diagonal frame) and `pnpm type-check` passes
- [x] 5. `.`: debug panel without the "Diagonalen" checkbox (files: `src/components/DebugPanel.vue`, `tests/unit/components/DebugPanel.test.ts`) — done when: its component test passes and asserts the checkbox is gone
- [x] 6. `.`: controller settings without `diagonals` in type, defaults, loader and guard (files: `src/settings/controller-settings-types.ts`, `src/settings/controller-settings.ts`, `src/settings/controller-settings-guards.ts`, their tests) — done when: unit tests pass, including a stored object with an old `diagonals` field that loads without it
- [x] 7. `.`: remove the four diagonal constants from `DIRECTION` (files: `src/ble/mouse-protocol.ts`, `tests/unit/ble/mouse-protocol.test.ts`) — done when: its unit tests pass and checks `section` pass (`pnpm lint`, `pnpm lint:types`, `pnpm type-check`, `pnpm test`, `pnpm build-only`) with no `diagonal` left in `src` and `tests` (`grep -rni diagonal src tests` is empty)

### Section B: iphone-pages — Bluefy hint, GitHub Pages deploy, README
MR .: https://github.com/sdx-BRE/cat-racer/pull/9
- [x] 8. `.`: unsupported-browser hint names Bluefy (files: `src/pages/ConnectView.vue`, `tests/unit/pages/ConnectView.test.ts`) — done when: its component test asserts the exact new hint text
- [x] 9. `.`: GitHub Pages workflow (files: `.github/workflows/deploy-pages.yml`) — done when: the workflow matches the Decisions, and locally `pnpm build-only --base=/cat-racer/ && cp dist/index.html dist/404.html` gives `dist/404.html` with `/cat-racer/assets/` paths; review point: after the merge to `main` the user switches Pages to "GitHub Actions", the run is green and `https://sdx-bre.github.io/cat-racer/` opens in Bluefy
- [x] 10. `.`: README: drive and debug sections without diagonals, test question 4 with its result, new section "iPhone" (Pages URL, one-time Pages setting, Bluefy, reload lands on the connect page) (files: `README.md`) — done when: `grep -ni diagonal README.md` shows only the result of question 4 and checks `section` pass; review point
