---
date: 2026-11-29
ticket: none
slice: open
---

# Fix speed control

## Goal
The controller page shows only the direction pad, its header (title and connection chip), the reconnect banner and, with debug on, the log ticker. The speed slider moves into the settings sheet, between "Pad-Layout" and "Debug-Modus", so the whole page fits on an iPhone 13 Pro without scrolling. Storage and drive behaviour stay as they are.

Ticket: none

Builds on slice `007-ux-ui-refinements.md` (done, merged into `main`).

## Repos

| Repo | Branch | Target | Umbrella MR |
|---|---|---|---|
| `.` | `fix/fix-speed-control` | `main` | opened by slice-next |

## Flow
1. **Settings sheet** (`SettingsDialog`, `src/components/SettingsDialog.vue`): the gear button in `AppHeader` (`src/components/AppHeader.vue`) opens it on every page, inside `BottomSheet` (a Reka `Drawer` that the user can swipe down to close). Its sections are, in this order: palette, pad layout, **speed (new)**, debug switch, language. The speed section shows the label "Geschwindigkeit", the current value and the Reka slider (0–32, step 1). A change writes `mouse.updateSettings({ speed })`, the same way the debug switch writes `debug`.
2. **Storage** (unchanged): `speed` stays a field of `ControllerSettings`, which is stored as JSON under the localStorage key `cat-racer.controller-settings` (`src/settings/controller-settings.ts`).
3. **Drive loop** (unchanged, `src/composables/useDriveLoop.ts`): it reads `mouse.settings.value.speed` for every frame and sends a new frame at once when the speed changes while a direction is held. A change in the sheet therefore works the same as the old slider on the page.
4. **Controller page** (`ControllerView`, `src/pages/ControllerView.vue`): the `.speed` panel and its `onSpeed` handler are removed. Title, connection chip, reconnect banner, log ticker (debug only) and pad stay. On desktop (`lg`) the right column then holds only the ticker.
5. **Docs**: `docs/mouse-debugging.md` names the slider's new place, and the README screenshots (`docs/images/pad-*.png`, made by `pnpm screenshots`, `tests/screenshots/capture.ts`) are taken again without the slider.

Out of scope: BLE protocol, drive loop, settings storage shape, pad, keyboard drive, a speed control outside the settings sheet.

## Decisions
- Speed section in `SettingsDialog` between the pad layout section and the debug section, in its own `<section class="mb-5">`. Heading/label `settings.speed`: de „Geschwindigkeit“, en „Speed“. The value is shown as `<output class="speed-value">` labelled by the heading, like on today's page. The slider (`SliderRoot` with class `speed-input`, `SPEED_MIN`/`SPEED_MAX` from `@/ble/mouse-protocol`, step 1, thumb `aria-label` `settings.speed`) looks like today's controller slider.
- The slider root carries `data-reka-swipe-ignore`, so a touch drag on it never swipes the sheet closed. Confirmed in reka-ui 2.12.0 `dist/composables/useSwipeDismiss.js:406` (the touch path ignores only `[data-reka-swipe-ignore]` and native range inputs; `DrawerContentImpl.js:143` sets `ignoreSelectorWhenTouch: false`).
- The slider's handler ignores an `undefined` value, like today's `onSpeed` in `ControllerView` (`wrapOption(value?.[0])`).
- `ControllerView` loses the `.speed` panel, `onSpeed`, and the imports used only by them (`SliderRange`, `SliderRoot`, `SliderThumb`, `SliderTrack`, `SPEED_MAX`, `SPEED_MIN`, `wrapOption`). The i18n key `controller.speed` (de, en) loses its last use and is removed in the same task. The `lg` grid classes of the other elements stay as they are.
- Kept on the controller page (user decision): title „Steuerung“ with the connection chip, the reconnect banner, the log ticker with debug on.
- `docs/mouse-debugging.md`: line 22 says the speed slider „Geschwindigkeit“ (0 to 32, default 12) is in the settings sheet. Line 26 („Switch on the checkbox "Debug" on the controller page“) is out of date since slice 004 and is corrected to the „Debug-Modus“ switch in the settings sheet, in the same task.
- Screenshots: `pnpm screenshots` regenerates `docs/images/*.png`. Only the files whose image changes are committed.
- No glossary word: „Geschwindigkeit“ is not a new domain word.

## Tasks
- [ ] 1. `.`: speed section in the settings sheet between pad layout and debug, key `settings.speed` (de, en) (files: `src/components/SettingsDialog.vue`, `tests/unit/components/SettingsDialog.test.ts`, `src/i18n/locales/de.json`, `src/i18n/locales/en.json`) — done when: `SettingsDialog.test.ts` tests that the open sheet shows `.speed-value` with the stored speed, that `update:modelValue` `[20]` from the slider stores speed 20 and `undefined` changes nothing, that the speed section comes after the pad layout section and before `.debug-switch` in document order, and that `.speed-input` has `data-reka-swipe-ignore`; the tests and the i18n parity test pass
- [ ] 2. `.`: controller page without the speed panel, key `controller.speed` removed (de, en) (files: `src/pages/ControllerView.vue`, `tests/unit/pages/ControllerView.test.ts`, `src/i18n/locales/de.json`, `src/i18n/locales/en.json`) — done when: `ControllerView.test.ts` expects the pad and the connection chip and no `.speed-input`/`.speed-value`, the test „stores the speed from the slider“ is removed, and all `ControllerView` and i18n parity tests pass
- [ ] 3. `.`: debugging doc names the new place of speed and debug switch (files: `docs/mouse-debugging.md`) — done when: lines 22 and 26 name the settings sheet, and no line says the speed slider or a debug checkbox is on the controller page
- [ ] 4. `.`: README screenshots without the speed slider (files: `docs/images/*.png`) — done when: `pnpm screenshots` ran, the `pad-*.png` images show no slider, a Playwright check at 390×664 CSS px (Safari's visible area on an iPhone 13 Pro, inferred) shows the controller page with `document.documentElement.scrollHeight <= innerHeight`, and checks `section` pass; review point (iPhone 13 Pro in `pnpm dev`: page without scrolling, slider in the sheet drags without closing it)
