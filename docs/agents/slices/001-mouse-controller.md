---
date: 2026-11-28
ticket: none
slice: open
---

# Mouse controller

## Goal
A Vue SPA, started with `pnpm dev`, that connects to the "MORE FOR Mouse Racer" toy mouse over Web Bluetooth (connect page as the entry, automatic reconnect), steers it smoothly with an 8-way direction pad and the keyboard, and has a debug mode (byte log, raw commands, tunable parameters) for testing the protocol on the real device.

Ticket: none

Builds on the tooling port, merged into `main` at `5317a02`: `@antfu/eslint-config` as the only linter/formatter, Result/Option/Guard from `@cat-racer/shared` (`packages/shared`), `.claude/rules/{typescript,vue,result-option}.md`, `docs/agents/conventions/*.md`, checks `pnpm lint`, `pnpm lint:types`, `pnpm type-check`, `pnpm test:coverage` (`pnpm check:js` runs all four).

## Repos

| Repo | Branch | Target | Umbrella MR |
|---|---|---|---|
| `.` | `feat/mouse-controller` | `main` | https://github.com/sdx-BRE/cat-racer/pull/2 |

## Flow
1. The user runs `pnpm dev` and opens the app in Chrome on the MacBook. `http://localhost` is a secure context, so Web Bluetooth works without HTTPS. Hosting, HTTPS, the iPhone (Bluefy needs an HTTPS URL) and a PWA are out of scope for this slice.
2. **Connect page** (`/`, `ConnectView`), the "login": without `navigator.bluetooth` it shows a hint ("Dieser Browser kann kein Web Bluetooth – bitte Chrome oder Edge nutzen") and no button. The "Verbinden" button calls `navigator.bluetooth.requestDevice` (browser chooser, needs the click), then GATT connect, primary service `0xAE00`, write characteristic `0xAE01`, notify characteristic `0xAE02`.
3. **Mouse connection** (`src/ble/mouse-connection.ts`, the one object that owns the Bluetooth device): after every successful connect it starts notifications on `0xAE02` (when the characteristic supports notify) and sends the unlock frame; only then is the state `connected` and the router moves to the controller. A router guard sends every page except the connect page back to `/` while the state is `idle` (never connected or disconnected by the user).
4. **Protocol** (`src/ble/mouse-protocol.ts`, pure functions, no Bluetooth): builds the frames `5A <payload> <sum> A5`: drive, stop, unlock. **Hex** (`src/ble/hex.ts`) turns bytes into text and back for the log and raw commands.
5. **Write queue** (`src/ble/write-queue.ts`): every frame goes through it; at most one GATT write is in flight. Drive and stop frames share one slot where the newest replaces an unsent older one, so key repeat never builds a backlog ("GATT operation already in progress" cannot happen). Unlock and raw frames queue in order and are never dropped. Each write is logged with its duration.
6. **Byte log** (`src/ble/byte-log.ts`): an in-memory list of the last 200 entries (time, kind TX/RX/info/error, hex bytes, write duration). TX comes from the queue, RX from `0xAE02` notifications, info/error from the connection.
7. **Controller page** (`/controller`, `ControllerView`): the 8-way **direction pad** (`DirectionPad`, thumb-sized, hold = drive) and the **keyboard** (arrow keys and WASD, keydown/keyup) produce a held direction; the speed slider (0–32) is always visible. The **drive loop** (`useDriveLoop`) sends the drive frame at once on every change, repeats it every `intervalMs` while a direction is held, and sends stop at once on release, window blur, hidden tab, leaving the page and on disconnect.
8. **Debug mode**: a switch on the controller page shows the `DebugPanel` (log, raw hex input with send, parameters, reset). **Controller settings** (`src/settings/controller-settings.ts`) hold the parameters and the debug switch and persist them in `localStorage`.
9. **Connection page** (`/connection`, `ConnectionView`), linked from the controller: shows the device name and state, "Trennen" (disconnect, no reconnect, back to `/`) and "Neu verbinden" (drop the GATT link and connect the same device again, then back to the controller).
10. **Connection lost** (`gattserverdisconnected` not caused by the user): the drive loop stops, the controller shows "Verbindung verloren – verbinde neu …", and the connection reconnects the same device without a chooser, with growing pauses, then unlocks again. "Abbrechen" on the banner disconnects and goes to `/`. A page reload loses the device; the user connects again.

## Decisions
- UI text is German; code, comments and docs are English.
- Routes: `/` `connect` → `ConnectView`, `/controller` `controller` → `ControllerView`, `/connection` `connection` → `ConnectionView`; `createWebHistory`. Guard: any route except `connect` redirects to `connect` while the connection state is `idle`; `connect` redirects to `controller` while the state is `connected` or `reconnecting`.
- Connection states: `idle`, `connecting`, `connected`, `reconnecting`. Only `connected` sends drive frames.
- `requestDevice({ filters: [{ name: 'pets' }], optionalServices: [0xae00] })`; write characteristic `0xae01`, notify characteristic `0xae02`.
- Frame: `[0x5a, ...payload, sum & 0xff, 0xa5]`, `sum` = sum of the payload bytes. Drive payload `[direction, speed, extraByte]`; stop = direction `0` with the current speed and extra byte and a correct checksum (the original's wrong stop checksum is not copied). Unlock = `5A 5F 06 DB B9 2E 28 4F A5` exactly; a test asserts that building it from payload `5F 06 DB B9 2E 28` gives these bytes.
- Direction bits: forward `1`, back `2`, left `4`, right `8`; a diagonal is the OR of two (forward-left `5`, forward-right `9`, back-left `6`, back-right `10`). Opposite bits held together cancel each other (forward+back → neither).
- Speed is clamped to 0–32, default 12. Extra byte (third payload byte) 0–255, default 0.
- Unlock is sent after every successful connect and reconnect, before the state becomes `connected`.
- Write queue: one write in flight; one replaceable drive slot (drive and stop); unlock and raw frames FIFO, never dropped, sent before a waiting drive frame. A failed write is logged as error and does not stop the queue.
- Write mode setting `with-response` (default) | `without-response`, calling `writeValueWithResponse` / `writeValueWithoutResponse`. The debug panel shows the `0xAE01` properties (`write`, `writeWithoutResponse`, `notify`) and disables a mode the characteristic does not support.
- Drive loop: send on every change of direction or speed; repeat every `intervalMs` (default 100, 0 = no repeat, range 0–2000) while a direction is held; release, blur, `visibilitychange` to hidden, route leave and leaving `connected` send one stop frame at once (when still connected) and end the repeat.
- Keyboard: `ArrowUp`/`w` forward, `ArrowDown`/`s` back, `ArrowLeft`/`a` left, `ArrowRight`/`d` right; `keydown` with `repeat: true` is ignored; held keys combine to diagonals. Keys are ignored while focus is in a text input.
- Direction pad: 8 buttons in a 3×3 grid (centre empty), pointer events with pointer capture (`pointerdown` holds, `pointerup`/`pointercancel`/`lostpointercapture` release), `touch-action: none`, no text selection; each button at least 72 × 72 CSS px. The pad direction and keyboard direction are combined into one held direction.
- Diagonals setting (default on): off hides the 4 diagonal pad buttons, and a held key combination drives only the most recently pressed direction.
- Reconnect: delays 1 s, 2 s, 4 s, 8 s, then 10 s per attempt, without limit, until connected or the user cancels/disconnects. "Trennen" sets the state to `idle` and does not reconnect.
- Controller settings (one object): `speed`, `intervalMs`, `extraByte`, `writeMode`, `diagonals`, `debug`. Stored as JSON under the `localStorage` key `cat-racer.controller-settings`; read through a guard, every missing or invalid field falls back to its default; "Zurücksetzen" restores all defaults.
- Byte log keeps the last 200 entries; "Leeren" clears it; times shown as `HH:MM:SS.mmm`, bytes as upper-case hex separated by spaces.
- Raw command input accepts hex bytes separated by spaces or not (`5a 01 0c`, `5A010C`); invalid text shows an error and sends nothing. It is sent as is (no framing) through the FIFO part of the queue.
- Dependencies: dev `@types/web-bluetooth@0.0.22` (added to `compilerOptions.types` of `tsconfig.app.json`); dev `vitest@5.0.5`, `@vitest/coverage-v8@5.0.5`, `happy-dom@21.0.4`, `@vue/test-utils@2.6.0` for the app tests.
- App tests: new top-level folder `tests/unit/` mirroring `src/` (`tests/unit/ble/hex.test.ts` tests `src/ble/hex.ts`); root `vitest.config.ts` merges `vite.config.ts`, environment `happy-dom`, v8 coverage over `src/**` with 95 % lines, only `src/main.ts` excluded. Root `pnpm test` and `pnpm test:coverage` run the app tests and the `@cat-racer/shared` tests; `tests/` is linted and type-checked like `src/`.
- Every component gets a component test; logic lives in tested `.ts` files.
- Code uses `Result`/`Option` from `@cat-racer/shared` and never throws (`.claude/rules/result-option.md`); Web Bluetooth calls that reject are wrapped with its helpers; guards live in `*-guards.ts` files.

## Tasks
### Section A: protocol-and-settings — the app test setup, then the pure protocol, hex, settings and direction rules with their tests
  MR .: https://github.com/sdx-BRE/cat-racer/pull/1
- [x] 1. `.`: app test runner: dev deps, root `vitest.config.ts`, `tests/unit/` with a first test of `src/App.vue`, root `test`/`test:coverage` over app and shared, lint and type-check include `tests/` (files: `package.json`, `pnpm-lock.yaml`, `vitest.config.ts`, `tsconfig.vitest.json` or the tsconfig the repo uses, `tests/unit/App.test.ts`) — done when: `pnpm test:coverage` runs app and shared tests green and `pnpm check:js` passes
- [x] 2. `.`: frame builder, drive, stop and unlock frames and direction bit constants (files: `src/ble/mouse-protocol.ts`) — done when: its unit tests pass, including the unlock-bytes test and a stop frame with a correct checksum
- [x] 3. `.`: hex formatting and parsing of byte text (files: `src/ble/hex.ts`) — done when: unit tests pass for both input forms, odd length and non-hex input
- [x] 4. `.`: guard for stored controller settings (files: the settings guards file under `src/settings/`) — done when: unit tests pass for valid, partial and invalid objects
- [x] 5. `.`: controller settings type, defaults, load with per-field fallback, save and reset (files: `src/settings/controller-settings.ts`) — done when: unit tests pass for missing, corrupt and valid `localStorage` content
- [x] 6. `.`: held inputs to direction bits: combining, opposite cancel, diagonals off keeps the latest (files: `src/controller/direction.ts`) — done when: unit tests pass for all 8 directions, cancel and diagonals-off cases

### Section B: bluetooth-connection — connection, write queue, log and reconnect, tested against a fake device
  MR .: https://github.com/sdx-BRE/cat-racer/pull/3
- [x] 7. `.`: add `@types/web-bluetooth@0.0.22` and register it in `tsconfig.app.json` (files: `package.json`, `pnpm-lock.yaml`, `tsconfig.app.json`) — done when: `pnpm type-check` passes with a `navigator.bluetooth` reference in the code
- [x] 8. `.`: byte log with 200-entry limit and clear (files: `src/ble/byte-log.ts`) — done when: unit tests pass for append, limit and clear
- [x] 9. `.`: reconnect delay schedule 1, 2, 4, 8, then 10 s (files: `src/ble/reconnect-delay.ts`) — done when: unit tests pass for attempts 1 to 7
- [x] 10. `.`: write queue with one write in flight, replaceable drive slot, FIFO for unlock/raw, write mode, logging with duration (files: `src/ble/write-queue.ts`) — done when: unit tests with a fake characteristic pass for coalescing, order, failure and both write modes
- [x] 11. `.`: mouse connection: connect, notifications, unlock, states, disconnect, reconnect same device, auto-reconnect on loss (files: `src/ble/mouse-connection.ts`) — done when: unit tests with a fake Bluetooth device and fake timers pass for connect, user disconnect, loss with reconnect and cancel
- [x] 12. `.`: app-wide access to the one mouse connection, log and settings as reactive state (files: `src/composables/useMouse.ts`) — done when: unit tests pass that two callers share one connection and see state changes

### Section C: screens — connect, controller with pad, keyboard and debug, connection page, routing
  MR .: https://github.com/sdx-BRE/cat-racer/pull/4
- [ ] 13. `.`: connect page with unsupported-browser hint, "Verbinden", connecting state and error text (files: `src/pages/ConnectView.vue`) — done when: its component test passes for supported, unsupported and failed connect
- [ ] 14. `.`: connection page with device name, state, "Trennen" and "Neu verbinden" (files: `src/pages/ConnectionView.vue`) — done when: its component test passes for both buttons
- [ ] 15. `.`: drive loop: send on change, repeat every `intervalMs`, stop on release, blur, hidden tab, unmount and disconnect (files: `src/composables/useDriveLoop.ts`) — done when: unit tests with fake timers pass for each stop trigger and interval 0
- [ ] 16. `.`: 8-way direction pad with pointer capture and hidden diagonals (files: `src/components/DirectionPad.vue`) — done when: its component test passes for hold, release, pointercancel and diagonals off
- [ ] 17. `.`: keyboard input for arrows and WASD, ignoring repeat and text inputs (files: `src/composables/useKeyboardDrive.ts`) — done when: unit tests pass for single keys, combinations, repeat and focus in an input
- [ ] 18. `.`: debug panel: log list, raw hex send, parameters, characteristic properties, reset, clear (files: `src/components/DebugPanel.vue`) — done when: its component test passes for raw send, invalid hex and reset
- [ ] 19. `.`: controller page: pad, keyboard, speed slider, debug switch, reconnect banner with "Abbrechen", link to the connection page (files: `src/pages/ControllerView.vue`) — done when: its component test passes for the banner and the debug switch
- [ ] 20. `.`: routes, guard and `RouterView` in `App.vue` (files: `src/router/index.ts`, `src/App.vue`) — done when: unit tests of the guard pass and `pnpm dev` shows the connect page at `/`; review point: the user connects and drives the real mouse in Chrome on the MacBook
- [ ] 21. `.`: README section "Mouse testen": how to start, connect, and use debug mode to answer the open device questions (delay source, single command duration, extra byte, diagonals, `0xAE02` content, write without response) (files: `README.md`) — done when: the section lists each question with the debug steps that answer it; review point
