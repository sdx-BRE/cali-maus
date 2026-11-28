---
date: 2026-11-28
ticket: none
slice: open
---

# UX control

## Goal
On the phone the direction pad sits always at the very bottom, in thumb reach, as a compact cross or, chosen in the settings, as a paw cluster. Settings and the debug panel open in one bottom sheet, debug is switched on in the settings, and while it is on a one-line log ticker above the pad opens the debug sheet. BLE, drive logic, routes and the desktop two-column layout keep their behaviour.

Ticket: none

Builds on slice `003-ui-ux.md` (done, merged into `main`).

## Repos

| Repo | Branch | Target | Umbrella MR |
|---|---|---|---|
| `.` | `feat/ux-control` | `main` https://github.com/sdx-BRE/cat-racer/pull/18 |

## Flow
1. **`BottomSheet`** (`src/components/BottomSheet.vue`, new): the one sheet component of the app, built on Reka `Drawer` (`DrawerRoot`, `DrawerPortal`, `DrawerOverlay`, `DrawerContent`, `DrawerHandle`, `DrawerTitle`, `DrawerClose`; present in `reka-ui` 2.12.0). It slides up from the bottom, has a grab handle, a title, a close button and a default slot, is opened and closed through `v-model:open`, and is dismissed by swiping down, the overlay or Escape. The settings and the debug panel both use it.
2. **Settings sheet** (`SettingsDialog`, opened by the settings button in `AppHeader` as today): its content moves from Reka `Dialog` into `BottomSheet`. It holds palette and language as today, plus the new **pad layout** tiles (cross, paw) and the **debug switch**, which moves here from the controller page.
3. **Storage**: the pad layout is a new field `padLayout` of the appearance settings (`src/settings/appearance-settings*.ts`, `localStorage` key `cat-racer.appearance`), read and set through `useAppearance`. Its per-field fallback gives existing users the default without a migration. Debug stays `ControllerSettings.debug`, set through `useMouse().updateSettings` as today.
4. **`DirectionPad`** draws the layout it gets as a prop from `ControllerView`: the compact cross or the paw cluster. Pointer handling, multi-touch and `resolveDirection` stay as they are.
5. **App shell** (`App.vue`): `main` becomes a flex column, so a page can fill the height between the header and the bottom safe area.
6. **`ControllerView`** on the phone, top to bottom: title and connection chip, speed, free space, the **log ticker** (only while debug is on), the pad at the bottom edge. Tapping the ticker opens **`DebugPanel`** in a `BottomSheet`. From 1024 px the page keeps two columns: pad left at the bottom, speed and ticker right. The debug switch container and the inline debug panel leave the page.
7. **`LogTicker`** (`src/components/LogTicker.vue`, new): one line with the newest entry of `useMouse().logEntries` (time, kind, bytes), or a hint while the log is empty; the whole line is a button that asks to open the debug sheet.

Out of scope: BLE protocol, drive loop, keyboard drive, routes, connect and connection pages.

## Decisions
- Pad layout values: `PAD_LAYOUTS = ['cross', 'paw'] as const`, type `PadLayout`, guard `isPadLayout`, field `AppearanceSettings.padLayout`, default `'cross'`; a missing or invalid stored value falls back to `'cross'` and keeps the other fields (same `pickField` path as `mode` and `palette`).
- `useAppearance` gets `setPadLayout(padLayout: PadLayout): Result<void, SettingsStorageError>`, same as `setMode`/`setPalette`. The inline theme script in `index.html` does not read `padLayout` (nothing visible before mount depends on it).
- `DirectionPad` takes a prop `layout: PadLayout` (default `'cross'`) and sets `data-layout` on its root; `ControllerView` passes `useAppearance().settings.value.padLayout`. `DirectionPad` does not read settings itself.
- Cross layout: a 3 × 3 grid of fixed 88 px cells with 6 px gaps (276 px wide), centred; keys keep the toe-bean shape, depth and held state of slice 003; the centre paw stays `aria-hidden`.
- Paw layout: a larger non-interactive centre pad (the paw's main bean, `aria-hidden`) with the four keys hugging it as toe beans at 4 px distance: forward above, back below, left and right at the sides, each at least 88 × 88 px, arrows pointing straight in their direction, total width at most 300 px. Exact curve and offsets are the implementer's within these bounds; review point.
- Pad position: on the phone the pad is the last element of the controller page and its bottom edge sits 16 px above the bottom safe area when the content fits the viewport; when it does not fit (for example iPhone SE with the ticker), the page scrolls and the pad stays the last element. Never `position: fixed` (the pad must not cover the speed slider or ticker).
- Phone order in `ControllerView`: reconnect banner (as today), title + `ConnectionChip`, speed panel, flexible space, `LogTicker` (debug on only), `DirectionPad`. Desktop (`lg`, from 1024 px): two columns as today, pad in the left column aligned to the bottom, speed and ticker in the right column.
- Debug switch: a Reka `Switch` in the settings sheet, label `settings.debug`, bound to `useMouse().settings.value.debug` and `updateSettings({ debug })`; the hook class `.debug-input` moves with it.
- Debug sheet: `ControllerView` owns `debugOpen`; the ticker's `open` event sets it; the sheet title is the debug title (`debug.title`); `DebugPanel` inside it drops its own card frame and `h2` title, keeps log, clear and raw-send with their hook classes. Switching debug off closes the sheet and hides the ticker.
- `LogTicker` emits `open`; it shows the newest entry as `formatLogTime(time)`, `kind`, `formatHex(bytes)` on one line, truncated with an ellipsis; with an empty log it shows the `ticker.empty` text; it is a `button` with `aria-label` from `ticker.open`, min height 44 px, class `.log-ticker`.
- `BottomSheet` API: props `title: string`, `v-model:open`; default slot for the content. Width full on the phone, at most 32 rem and centred from `sm` up; max height `calc(100dvh - 2rem)` with the content scrolling inside; bottom padding includes `env(safe-area-inset-bottom)`; top corners use the 20 px panel radius; slide motion only under `motion-safe`. Root class `.bottom-sheet`, content class `.bottom-sheet-content`.
- New i18n keys (in `en.json` and `de.json`, same task): `settings.padLayout` (Pad layout / Pad-Layout), `padLayout.cross` (Cross / Kreuz), `padLayout.paw` (Paw / Pfote), `settings.debug` (Debug mode / Debug-Modus), `ticker.empty` (No bytes yet / Noch keine Bytes), `ticker.open` (Open debug log / Debug-Log öffnen). Existing keys that lose their last use are removed in the task that removes the use.
- Glossary: **Pad-Layout** and **Log-Ticker** get entries; "bottom sheet" does not.
- Tests keep their hook classes (`.pad-button`, `.held`, `data-direction`, `.speed-input`, `.debug-input`, `.debug-panel`, `.banner`, `.log-entry`, …); a test asserting a moved element is updated in the task that moves it.

## Tasks
### Section A: pad-layout-setting — the stored pad layout choice and its texts
MR .: https://github.com/sdx-BRE/cat-racer/pull/19
- [x] 1. `.`: glossary entries for Pad-Layout and Log-Ticker (files: `docs/agents/glossary.md`) — done when: both lines exist in the `**<word>**: <meaning>` format, naming code `padLayout` and `LogTicker`
- [x] 2. `.`: `padLayout` field in the appearance settings: `PAD_LAYOUTS`, `PadLayout`, `isPadLayout`, the field in `AppearanceSettings` and `isAppearanceSettings`, default and per-field fallback in the loader (files: `src/settings/appearance-settings-types.ts`, `src/settings/appearance-settings-guards.ts`, `src/settings/appearance-settings.ts`, `tests/unit/settings/appearance-settings-guards.test.ts`, `tests/unit/settings/appearance-settings.test.ts`) — done when: tests cover a valid stored `paw`, a missing field and an invalid value falling back to `cross` with the other fields kept, and they pass
- [x] 3. `.`: `setPadLayout` in `useAppearance` (files: `src/composables/useAppearance.ts`, `tests/unit/composables/useAppearance.test.ts`) — done when: a test sets `paw`, reads it back from `settings` and from storage, and passes
- [x] 4. `.`: the new i18n keys in English and German (files: `src/i18n/locales/en.json`, `src/i18n/locales/de.json`) — done when: `tests/unit/i18n/index.test.ts` passes (same keys in every locale)

### Section B: bottom-sheet — settings in a bottom sheet with pad layout and debug
MR .: https://github.com/sdx-BRE/cat-racer/pull/20
- [x] 5. `.`: `BottomSheet` component on Reka Drawer (files: `src/components/BottomSheet.vue`, `tests/unit/components/BottomSheet.test.ts`) — done when: tests for open/close through `v-model:open`, title rendering, slot content and the close button pass; review point (look and swipe on the phone)
- [x] 6. `.`: `SettingsDialog` content inside `BottomSheet` instead of Reka Dialog, palette and language unchanged (files: `src/components/SettingsDialog.vue`, `tests/unit/components/SettingsDialog.test.ts`) — done when: the existing palette and language tests pass against the sheet and `AppHeader` tests still pass
- [x] 7. `.`: pad layout tiles (Reka RadioGroup, cross and paw with a small inline SVG each) in the settings sheet calling `setPadLayout` (files: `src/components/SettingsDialog.vue`, `tests/unit/components/SettingsDialog.test.ts`) — done when: a test selects `paw` and sees `useAppearance().settings.value.padLayout === 'paw'`; review point
- [x] 8. `.`: debug switch in the settings sheet bound to `useMouse` settings (files: `src/components/SettingsDialog.vue`, `tests/unit/components/SettingsDialog.test.ts`) — done when: a test toggles `.debug-input` in the sheet and sees `useMouse().settings.value.debug` flip both ways

### Section C: pad-at-the-bottom — compact pad, paw cluster, ticker and the new controller layout
MR .: https://github.com/sdx-BRE/cat-racer/pull/21
- [x] 9. `.`: `DirectionPad` `layout` prop with the compact cross (fixed 88 px cells, 6 px gaps) and `data-layout` (files: `src/components/DirectionPad.vue`, `tests/unit/components/DirectionPad.test.ts`) — done when: existing pad behaviour tests pass and a test sees `data-layout="cross"` by default
- [ ] 10. `.`: paw cluster layout of `DirectionPad` (files: `src/components/DirectionPad.vue`, `tests/unit/components/DirectionPad.test.ts`) — done when: with `layout="paw"` the four `.pad-button`s keep their directions and multi-touch behaviour in tests, the centre pad is `aria-hidden` and not a button; review point
- [ ] 11. `.`: `LogTicker` component (files: `src/components/LogTicker.vue`, `tests/unit/components/LogTicker.test.ts`) — done when: tests show the newest entry, the empty text, and the `open` emit on click
- [ ] 12. `.`: `DebugPanel` without its own card frame and title, for use inside the sheet (files: `src/components/DebugPanel.vue`, `tests/unit/components/DebugPanel.test.ts`) — done when: its log, clear and raw-send tests pass and no `h2` is rendered
- [ ] 13. `.`: `main` in `App.vue` as a flex column so pages can fill the height (files: `src/App.vue`, `tests/unit/App.test.ts`) — done when: `App` tests pass and the other pages look unchanged in `pnpm dev`
- [ ] 14. `.`: `ControllerView` phone layout with the pad at the bottom, `layout` from `useAppearance`, `LogTicker` and the debug sheet while debug is on, no debug switch container, desktop two columns kept (files: `src/pages/ControllerView.vue`, `tests/unit/pages/ControllerView.test.ts`) — done when: tests cover the pad getting the stored layout, the ticker present only with debug on, the ticker opening the sheet with `.debug-panel`, and no `.debug-input` on the page, and they pass; review point (iPhone 15 and SE in `pnpm dev`: pad bottom edge 16 px above the safe area)
