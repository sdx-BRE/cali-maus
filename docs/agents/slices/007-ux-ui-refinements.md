---
date: 2026-11-29
ticket: none
slice: open
---

# UX UI refinements

## Goal
The direction pad becomes one large touch surface that can be driven without looking: the angle of the finger from the pad centre picks forward, left, right or back, a small stop point sits in the middle, and the finger keeps driving when it slides past the edge. The start page names the mouse, "MORE FOR Mouse Racer", in the subtitle and the showcase story (de and en), and the README spells it "MORE FOR".

Ticket: none

Builds on slices `004-ux-control.md` and `005-product-showcase.md` (both done, merged into `main`). Independent of the open slice `006-brand-calimaus.md`, but both edit `showcase.story` and README line 11 (see Decisions "Merge with 006").

## Repos

| Repo | Branch | Target | Umbrella MR |
|---|---|---|---|
| `.` | `feat/ux-ui-refinements` | `main` | https://github.com/sdx-BRE/cali-maus/pull/29 |

## Flow
1. **Touch**: a finger touches the pad (`DirectionPad`, `src/components/DirectionPad.vue`) anywhere on its surface. The pad root is the only pointer target. It captures the pointer (`setPointerCapture`), so it keeps getting `pointermove` events while the finger is outside the pad.
2. **Sector**: on `pointerdown` and every `pointermove` the pad measures the finger's offset from its centre (`getBoundingClientRect`) and asks **`padSector(dx, dy)`** (`src/controller/direction.ts`, new pure function) which **Pad-Sektor** that is: up = `forward`, left = `left`, right = `right`, down = `back`, or none inside the stop circle in the middle.
3. **Direction rule** (unchanged, `resolveDirection`): of the held fingers that sit in a sector, the one pressed most recently drives; nothing is combined. A finger in the stop circle drives nothing, so an older finger in a sector drives. The pad emits the direction bits through `v-model` as today.
4. **Controller page** (`ControllerView`, unchanged): `combineSources` merges pad and keyboard (newest source wins) and the drive loop sends the frame over BLE. Keyboard drive (arrow keys/WASD) stays the keyboard and screen-reader path.
5. **Feedback**: the sector under the newest driving finger lights up (`.held`). The pad draws the stored **Pad-Layout** as a look: cross (four arrow wedges) or paw (four toe beans around a small main bean). Both looks use the same surface and the same sector maths.
6. **Start page** (`ConnectView`, `ShowcaseCard`): the subtitle `connect.subtitle` and the story `showcase.story` come from `src/i18n/locales/de.json`/`en.json` and now name the mouse. There is no logic change and no Bluetooth change.

Out of scope: BLE protocol, drive loop, keyboard drive, settings storage, the device filter `pets`/0xAE00 (it stays one mouse), haptic feedback.

## Decisions
- `padSector(dx: number, dy: number): Option<HeldDirection>` in `src/controller/direction.ts`. Screen coordinates, so `dy < 0` is up. `none()` when `Math.hypot(dx, dy) < PAD_STOP_RADIUS`. Otherwise the larger of `|dx|` and `|dy|` decides. On an exact diagonal (`|dx| === |dy|`) the vertical direction wins (forward/back). Constant `PAD_STOP_RADIUS = 16` (CSS px) exported from the same file.
- A finger that starts inside the stop circle drives nothing until it moves out of it. A finger that moves back into it stops driving (its press order stays).
- Sliding past the pad's edge keeps driving: the pointer stays captured and the sector keeps following the angle. Only `pointerup`, `pointercancel` and `lostpointercapture` release a finger.
- Multi-touch: each pointer keeps its press order and its current sector. The held list passed to `resolveDirection` is the pointers in press order that are in a sector.
- `DirectionPad` surface: a square, `w-full max-w-[340px] aspect-square`, centred. The decorative centre is at most 64 px across and `aria-hidden`. `touch-none select-none`, `@contextmenu.prevent`.
- `DirectionPad` has no `button`s any more: the root keeps `role="group"` and `aria-label` `pad.label`. The four sectors are drawn as `aria-hidden` elements with class `.pad-sector`, `data-direction` and `.held` while driving. The hook class `.pad-button` is gone, and tests use `.pad-sector`/`data-direction`. Keyboard drive covers non-touch use. The i18n keys `pad.forward`, `pad.left`, `pad.right` and `pad.back` lose their last use and are removed (de and en) in the task that removes the buttons.
- Looks: `layout: PadLayout` prop and `data-layout` stay. Cross: four arrow wedges filling the quadrants of the square. Paw: four toe beans in the quadrants around a small main bean. Exact shapes are the implementer's within the bounds above; review point.
- Tests feed coordinates through `clientX`/`clientY` and stub `getBoundingClientRect` of the pad root in the spec that needs it (no shared helper).
- Mouse name, Du-Form, otherwise word for word as today:
  - de `connect.subtitle`: „Steuere den MORE FOR Mouse Racer für deine Katze.“
  - de `showcase.story` starts: „Viele Käuferinnen und Käufer können den MORE FOR Mouse Racer von Fressnapf nicht nutzen, weil die zugehörige App fehlt oder bei ihnen nicht funktioniert.“ The rest is unchanged.
  - en `connect.subtitle`: „Steer the MORE FOR Mouse Racer for your cat.“
  - en `showcase.story` starts: „Many buyers cannot use the MORE FOR Mouse Racer from Fressnapf because its companion app is missing or does not work for them.“ The rest is unchanged.
  - Unchanged: `showcase.imageAlt`, `info.what`, `showcase.productLink`. The finished slice files 003 and 005 are not touched. Nothing about the iOS app vanishing from the App Store, and no claim about other mice.
  - Spelling „MORE FOR“ in capitals everywhere, README included (`README.md:11`, today „more for – App-gesteuerter Mouse Racer“).
- Merge with 006: whichever of this slice and `006-brand-calimaus.md` merges second resolves the text conflict in `showcase.story` (de/en) and `README.md:11` by keeping both changes (mouse name from here, „CaliMaus“ from 006).
- Glossary: **Pad-Sektor** gets an entry (code `padSector`).

## Tasks
- [x] 1. `.`: glossary entry for Pad-Sektor (files: `docs/agents/glossary.md`) — done when: the line exists in the `**<word>**: <meaning>` format, naming code `padSector`
- [x] 2. `.`: `padSector` and `PAD_STOP_RADIUS` (files: `src/controller/direction.ts`, `tests/unit/controller/direction.test.ts`) — done when: tests cover each of the four directions, a point inside and one just outside the stop circle, both exact diagonals up and down (vertical wins), and a point far outside the pad, and they pass
- [x] 3. `.`: `DirectionPad` as one captured touch surface with the cross look: square up to 340 px, sectors from `padSector` on `pointerdown`/`pointermove`, drive past the edge, stop circle, multi-touch newest wins, no buttons, the `pad.<direction>` keys removed; `ControllerView` spec updated to press with coordinates (files: `src/components/DirectionPad.vue`, `tests/unit/components/DirectionPad.test.ts`, `tests/unit/pages/ControllerView.test.ts`, `src/i18n/locales/de.json`, `src/i18n/locales/en.json`) — done when: tests for each sector, moving between sectors, moving past the edge, the stop circle, release by pointerup/pointercancel/lostpointercapture, two fingers (newest wins, release falls back), `data-layout="cross"` and no `button` pass, `ControllerView` and i18n parity tests pass; review point (iPhone in `pnpm dev`: drive without looking)
- [x] 4. `.`: paw look on the same surface (files: `src/components/DirectionPad.vue`, `tests/unit/components/DirectionPad.test.ts`) — done when: with `layout="paw"` the sector and multi-touch tests pass, four `.pad-sector`s with their `data-direction` exist and the centre is `aria-hidden` and at most 64 px; review point
- [x] 5. `.`: mouse name in `connect.subtitle` and `showcase.story` (de, en) (files: `src/i18n/locales/de.json`, `src/i18n/locales/en.json`, `tests/unit/pages/ConnectView.test.ts`, `tests/unit/components/ShowcaseCard.test.ts`) — done when: `ConnectView.test.ts` expects the new de subtitle, `ShowcaseCard.test.ts` checks that `.story` contains „MORE FOR Mouse Racer“, both pass, and the i18n parity test passes
- [x] 6. `.`: README spells the mouse „MORE FOR“ (files: `README.md`) — done when: `README.md:11` reads „**MORE FOR – App-gesteuerter Mouse Racer**“ and checks `section` pass
