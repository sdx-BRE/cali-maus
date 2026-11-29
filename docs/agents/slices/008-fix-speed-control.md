---
date: 2026-11-29
ticket: none
slice: open
---

# Fix speed control

## Goal
The controller page shows only the direction pad, its header (title and connection chip), the reconnect banner and, with debug on, the log ticker. The speed slider moves into the settings sheet, between "Pad-Layout" and "Debug-Modus", so the whole page fits on an iPhone 13 Pro without scrolling. Storage and drive behaviour stay as they are. Every page except the controller page gets a small footer with the Cali logo, a link to the info page, the GitHub repository and „Contributions welcome“ (GitHub issues). A new `CONTRIBUTING.md` explains how to contribute, including how to add a language.

Ticket: none

Builds on slice `007-ux-ui-refinements.md` (done, merged into `main`).

## Repos

| Repo | Branch | Target | Umbrella MR |
|---|---|---|---|
| `.` | `fix/fix-speed-control` | `main` | https://github.com/sdx-BRE/cali-maus/pull/30 |

## Flow
1. **Settings sheet** (`SettingsDialog`, `src/components/SettingsDialog.vue`): the gear button in `AppHeader` (`src/components/AppHeader.vue`) opens it on every page, inside `BottomSheet` (a Reka `Drawer` that the user can swipe down to close). Its sections are, in this order: palette, pad layout, **speed (new)**, debug switch, language. The speed section shows the label "Geschwindigkeit", the current value and the Reka slider (0–32, step 1). A change writes `mouse.updateSettings({ speed })`, the same way the debug switch writes `debug`.
2. **Storage** (unchanged): `speed` stays a field of `ControllerSettings`, which is stored as JSON under the localStorage key `cat-racer.controller-settings` (`src/settings/controller-settings.ts`).
3. **Drive loop** (unchanged, `src/composables/useDriveLoop.ts`): it reads `mouse.settings.value.speed` for every frame and sends a new frame at once when the speed changes while a direction is held. A change in the sheet therefore works the same as the old slider on the page.
4. **Controller page** (`ControllerView`, `src/pages/ControllerView.vue`): the `.speed` panel and its `onSpeed` handler are removed. Title, connection chip, reconnect banner, log ticker (debug only) and pad stay. On desktop (`lg`) the right column then holds only the ticker.
5. **Docs (speed)**: `docs/mouse-debugging.md` names the slider's new place, and the README screenshots (`docs/images/pad-*.png`, made by `pnpm screenshots`, `tests/screenshots/capture.ts`) are taken again without the slider.
6. **Repository links** (`src/repository.ts`, new): one module exports the repository URL and its issues URL. `InfoView` and `ShowcaseCard` use it instead of their own copies, and so does the footer.
7. **Footer** (`AppFooter`, `src/components/AppFooter.vue`, new): `App.vue` renders it below `<main>` inside the app shell on every route except `controller`, so the controller page stays pad-only. It shows the Cali logo and three links: Info (`RouterLink` to `/info`), GitHub (repository) and „Contributions welcome“ (issues).
8. **CONTRIBUTING.md** (new, repo root): setup, checks, branch and commit rules, and how to add a language. GitHub shows it when someone opens an issue or a pull request. The README's „Repository“ section links to it.

Out of scope: BLE protocol, drive loop, settings storage shape, pad, keyboard drive, a speed control outside the settings sheet, a footer on the controller page.

## Decisions
- Speed section in `SettingsDialog` between the pad layout section and the debug section, in its own `<section class="mb-5">`. Heading/label `settings.speed`: de „Geschwindigkeit“, en „Speed“. The value is shown as `<output class="speed-value">` labelled by the heading, like on today's page. The slider (`SliderRoot` with class `speed-input`, `SPEED_MIN`/`SPEED_MAX` from `@/ble/mouse-protocol`, step 1, thumb `aria-label` `settings.speed`) looks like today's controller slider.
- The slider root carries `data-reka-swipe-ignore`, so a touch drag on it never swipes the sheet closed. Confirmed in reka-ui 2.12.0 `dist/composables/useSwipeDismiss.js:406` (the touch path ignores only `[data-reka-swipe-ignore]` and native range inputs; `DrawerContentImpl.js:143` sets `ignoreSelectorWhenTouch: false`).
- The slider's handler ignores an `undefined` value, like today's `onSpeed` in `ControllerView` (`wrapOption(value?.[0])`).
- `ControllerView` loses the `.speed` panel, `onSpeed`, and the imports used only by them (`SliderRange`, `SliderRoot`, `SliderThumb`, `SliderTrack`, `SPEED_MAX`, `SPEED_MIN`, `wrapOption`). The i18n key `controller.speed` (de, en) loses its last use and is removed in the same task. The `lg` grid classes of the other elements stay as they are.
- Kept on the controller page (user decision): title „Steuerung“ with the connection chip, the reconnect banner, the log ticker with debug on.
- `docs/mouse-debugging.md`: line 22 says the speed slider „Geschwindigkeit“ (0 to 32, default 12) is in the settings sheet. Line 26 („Switch on the checkbox "Debug" on the controller page“) is out of date since slice 004 and is corrected to the „Debug-Modus“ switch in the settings sheet, in the same task.
- Screenshots: `pnpm screenshots` regenerates `docs/images/*.png`. Only the files whose image changes are committed.
- No glossary word: „Geschwindigkeit“ and „Footer“ are not new domain words.
- Repository links (user decision: one shared constant): `src/repository.ts` exports `REPOSITORY_URL = 'https://github.com/sdx-BRE/cali-maus'` and `REPOSITORY_ISSUES_URL` (`${REPOSITORY_URL}/issues`). The local constants in `src/pages/InfoView.vue:86` and `src/components/ShowcaseCard.vue:42` are removed. The test expectations keep the literal URLs.
- Footer pages (user decision): every route except `controller`, that is `connect`, `connection` and `info`. `App.vue` decides this from `route.name`.
- Footer look: a `<footer class="app-footer">` below `<main>`, same max width as `main`, `border-t border-line`, muted small text, wraps on narrow screens. The logo is `src/assets/brand/calimaus-small.svg` imported through Vite, 32 px high, decorative (`alt=""`, because the header already names the app). The links: `.footer-info` (`RouterLink` to `/info`), `.footer-github` (`REPOSITORY_URL`) and `.footer-contribute` (`REPOSITORY_ISSUES_URL`). The external links open in a new tab with `rel="noopener noreferrer"`, like the existing repository links. Every link is at least 44 px high (`min-h-11`). Exact look is the implementer's within these bounds; review point.
- Footer texts, new keys under `footer`: `footer.label` (the `aria-label` of the footer) de „Fußzeile“, en „Footer“; `footer.info` de „Info“, en „Info“; `footer.github` „GitHub“ in both; `footer.contribute` de „Mitmachen erwünscht“, en „Contributions welcome“. Review point for the wording.
- `CONTRIBUTING.md` in English like the README, with these sections: Setup (`pnpm install`, `pnpm dev`; pnpm only), Checks (`pnpm check:js` before a pull request), Branches and commits (the rules of `AGENTS.md` in short, with a link to it), Add a language (the same four steps as the info page, `info.languageStep1`–`4` in `src/i18n/locales/en.json`: fork, copy `src/i18n/locales/en.json` to `<BCP 47 code>.json` in the same folder, translate the values and keep the keys, open a pull request; plus: the language then shows up by itself in the settings language list and in browser language detection (`import.meta.glob` in `src/i18n/index.ts:25`), and `pnpm test` fails on a missing or extra key (`tests/unit/i18n/index.test.ts:204`)), Ideas and bugs (link to the issues).
- README: the „Repository“ section adds one line linking to `CONTRIBUTING.md`.

## Tasks
### Section A: speed-in-settings — the speed slider moves from the controller page into the settings sheet
MR .: https://github.com/sdx-BRE/cali-maus/pull/31
- [x] 1. `.`: speed section in the settings sheet between pad layout and debug, key `settings.speed` (de, en) (files: `src/components/SettingsDialog.vue`, `tests/unit/components/SettingsDialog.test.ts`, `src/i18n/locales/de.json`, `src/i18n/locales/en.json`) — done when: `SettingsDialog.test.ts` tests that the open sheet shows `.speed-value` with the stored speed, that `update:modelValue` `[20]` from the slider stores speed 20 and `undefined` changes nothing, that the speed section comes after the pad layout section and before `.debug-switch` in document order, and that `.speed-input` has `data-reka-swipe-ignore`; the tests and the i18n parity test pass
- [x] 2. `.`: controller page without the speed panel, key `controller.speed` removed (de, en) (files: `src/pages/ControllerView.vue`, `tests/unit/pages/ControllerView.test.ts`, `src/i18n/locales/de.json`, `src/i18n/locales/en.json`) — done when: `ControllerView.test.ts` expects the pad and the connection chip and no `.speed-input`/`.speed-value`, the test „stores the speed from the slider“ is removed, and all `ControllerView` and i18n parity tests pass
- [x] 3. `.`: debugging doc names the new place of speed and debug switch (files: `docs/mouse-debugging.md`) — done when: lines 22 and 26 name the settings sheet, and no line says the speed slider or a debug checkbox is on the controller page
- [x] 4. `.`: README screenshots without the speed slider (files: `docs/images/*.png`) — done when: `pnpm screenshots` ran, the `pad-*.png` images show no slider, a Playwright check at 390×664 CSS px (Safari's visible area on an iPhone 13 Pro, inferred) shows the controller page with `document.documentElement.scrollHeight <= innerHeight`, and checks `section` pass; review point (iPhone 13 Pro in `pnpm dev`: page without scrolling, slider in the sheet drags without closing it)

### Section B: footer — a footer with logo, info, GitHub and contributions links, and a CONTRIBUTING.md
MR .: https://github.com/sdx-BRE/cali-maus/pull/32
- [x] 5. `.`: `src/repository.ts` with `REPOSITORY_URL` and `REPOSITORY_ISSUES_URL`; `InfoView` uses it (files: `src/repository.ts`, `src/pages/InfoView.vue`) — done when: `InfoView` has no own URL constant and `tests/unit/pages/InfoView.test.ts` passes unchanged
- [x] 6. `.`: `ShowcaseCard` uses `REPOSITORY_URL` (files: `src/components/ShowcaseCard.vue`) — done when: `ShowcaseCard` has no own URL constant and `tests/unit/components/ShowcaseCard.test.ts` passes unchanged
- [x] 7. `.`: `CONTRIBUTING.md` with setup, checks, branches and commits, add a language, ideas and bugs; README links it (files: `CONTRIBUTING.md`, `README.md`) — done when: the file has the five sections of Decisions, its language steps match `info.languageStep1`–`4`, every path and command it names exists (`pnpm check:js`, `src/i18n/locales/en.json`, `AGENTS.md`), and the README's „Repository“ section links it; review point (wording)
- [x] 8. `.`: `AppFooter` with logo and the three links, keys `footer.*` (de, en) (files: `src/components/AppFooter.vue`, `tests/unit/components/AppFooter.test.ts`, `src/i18n/locales/de.json`, `src/i18n/locales/en.json`) — done when: `AppFooter.test.ts` checks the footer's `aria-label`, the logo with `alt=""`, `.footer-info` routing to `/info`, `.footer-github` and `.footer-contribute` with the literal URLs, `target="_blank"` and `rel="noopener noreferrer"`, and the de texts; it and the i18n parity test pass
- [x] 9. `.`: `App.vue` shows the footer below `<main>` on every route except `controller` (files: `src/App.vue`, `tests/unit/App.test.ts`) — done when: `App.test.ts` checks that `.app-footer` follows `.app-main` on `connect`, `connection` and `info` and is missing on `controller`, and checks `section` pass; review point (iPhone in `pnpm dev`: start page footer, controller page still without scrolling)
