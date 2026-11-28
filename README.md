# Cat Racer

Cat Racer steuert eine Bluetooth-Spielzeugmaus von deinem Handy oder Computer aus, damit deine Katze etwas zum Jagen hat. Die App läuft im Browser und braucht Web Bluetooth: Chrome oder Edge am Computer und auf Android, die App Bluefy auf dem iPhone. Die Info-Seite in der App (`/info`) erklärt das ebenfalls.

## Design

- **Modus**: Hell, Dunkel oder Automatisch (folgt der Einstellung des Systems). Umschalten mit dem Schalter in der Kopfzeile (Sonne, Mond, Auto). Die Wahl bleibt gespeichert.
- **Palette**: vier Farbthemen in den Einstellungen (Einstellungen-Button in der Kopfzeile):
  - Katzenminze (Standard, Catnip)
  - Wollknäuel (Yarn)
  - Siam (Siamese)
  - Tigerkatze (Tabby)
- Modus und Palette stehen zusammen in `localStorage` unter `cat-racer.appearance`. Eine fehlende oder kaputte Angabe fällt auf den Standard zurück.
- Die Farben sind nur CSS-Variablen in `src/assets/main.css`. Jede Palette hat eine helle und eine dunkle Variante.

## Sprachen

Die App gibt es auf Deutsch und Englisch. Beim ersten Start wird die erste passende Sprache aus `navigator.languages` gewählt, sonst Englisch. Die Wahl in den Einstellungen wird unter `cat-racer.locale` gespeichert.

Eine neue Sprache ist eine einzige Datei: `src/i18n/locales/<code>.json`, eine Kopie von `en.json` mit übersetzten Werten und unveränderten Schlüsseln. Der Test schlägt fehl, wenn ein Schlüssel fehlt oder übrig ist. Die Schritte stehen auch auf der Info-Seite der App (`/info`, Abschnitt „Sprache hinzufügen“).

## Project Setup

```sh
pnpm install
```

### Compile and Hot-Reload for Development

```sh
pnpm dev
```

### Type-Check, Compile and Minify for Production

```sh
pnpm build
```

### Lint with [ESLint](https://eslint.org/)

```sh
pnpm lint
```

## Mouse testen

Manual test of the Bluetooth mouse driver in Chrome. Debug mode shows every frame that is written and every notification that comes back.

### Start

1. `pnpm install`
2. `pnpm dev`
3. Open `http://localhost:5173` in Chrome on the MacBook. `localhost` is a secure context, so Web Bluetooth works without HTTPS. Other browsers show the hint "Dieser Browser kann kein Web Bluetooth – bitte Chrome oder Edge nutzen, auf dem iPhone die App Bluefy" and no button. For the iPhone, see "iPhone" below.

### Connect

1. Click **"Verbinden"**. Chrome opens its device chooser; pick the device named `pets` (the request filters on this name).
2. The app connects, starts notifications on `0xAE02`, sends the unlock frame and opens the controller page "Steuerung".
3. The connection chip in the header opens the connection page: "Status" shows the state, "Trennen" disconnects, "Neu verbinden" reconnects.

### Drive

- The "Richtungspad" (group) has four buttons: "Vorwärts" ↑, "Links" ←, "Rechts" →, "Rückwärts" ↓. Hold a button to drive; release to stop.
- Keyboard: `ArrowUp`/`w` forward, `ArrowDown`/`s` back, `ArrowLeft`/`a` left, `ArrowRight`/`d` right. Keys are ignored while focus is in a text input.
- One direction at a time: of several held buttons or keys, the one pressed most recently drives; when it is released, the next newest held one takes over. Pad and keyboard held together: the source pressed most recently wins.
- "Geschwindigkeit" is the speed slider (0 to 32, default 12).

### Debug mode

Switch on the checkbox "Debug" on the controller page. The panel shows:

- "Protokoll": the log with time, `TX` (written), `RX` (notification from `0xAE02`), `info` and `error`, the hex bytes, and the write duration in `ms` for TX. "Leeren" clears it. The log keeps the last 200 entries.
- "Rohbytes (Hex)" with "Senden": sends any hex bytes unchanged, for example `5a 01 0c 00 0d a5`. Raw frames are queued in order and never dropped.
- "Intervall (ms)": interval between repeated drive frames while a direction is held (0 to 2000, default 100). `0` sends one frame per press.
- "Zusatzbyte": third payload byte of every drive frame (0 to 255, default 0).
- "Schreibmodus": "Mit Antwort" or "Ohne Antwort". A mode the characteristic does not support is disabled.
- "Eigenschaften 0xAE01": `write`, `writeWithoutResponse` and `notify` of the write characteristic.
- "Zurücksetzen": restores all settings to their defaults.

Frame format (from `src/ble/mouse-protocol.ts`): `5A`, payload bytes, checksum, `A5`. The checksum is the sum of the payload bytes, low byte only. A drive frame has the payload `direction speed extraByte`, with direction bits forward `01`, back `02`, left `04`, right `08`. Raw hex frames under "Rohbytes (Hex)" can still send any direction byte.

Example: forward, speed 12, extra byte 0 is `5A 01 0C 00 0D A5` (`01 + 0C + 00 = 0D`). The stop frame for the same speed is `5A 00 0C 00 0C A5`.

Note: the log duration is the GATT write duration, not how long the mouse moves. Motion timing needs a stopwatch or video.

### Open device questions

Each question lists the debug steps that answer it. Record the observations in the question's own notes; the app does not store results.

#### 1. Delay source

Question: is the delay between key press and movement caused by the repeat interval or by the device?

1. Set "Intervall (ms)" to `100` (default). Hold `ArrowUp` for about 2 s. Note the `TX` times in "Protokoll" and the time from key press to movement (stopwatch or video).
2. Set "Intervall (ms)" to `0`. Press and hold `ArrowUp` again. Expect one `TX` per press.
3. Compare the press-to-movement delay in both runs. If it stays the same at `0`, the delay does not come from the repeat interval.
4. Compare the first `TX` time with the key press time. The gap is app-side latency; the rest of the delay is the device.
5. Vary the interval (for example `0`, `50`, `100`, `500`) and note the `TX` spacing. With a busy write queue a drive frame may be replaced before it is sent, so count `TX` lines, not key repeats.

#### 2. Single command duration

Question: how long does the mouse move after one drive frame?

1. Set "Intervall (ms)" to `0`.
2. Enter `5a 01 0c 00 0d a5` under "Rohbytes (Hex)" and click "Senden". Start the stopwatch at the click.
3. Stop the movement with `5a 00 0c 00 0c a5` (stop frame) and click "Senden" again, or stop it when the movement ends and record that time.
4. Stop the stopwatch when the movement ends. Repeat five times and record the mean and spread.
5. Check the `TX` durations in "Protokoll" to confirm the frames were written; they do not show motion time.

Unknown: whether the mouse stops by itself after one frame. Check this in step 4 by watching for movement without sending the stop frame.

#### 3. Extra byte

Question: what does the third payload byte do?

1. Set "Zusatzbyte" to `0`, hold `ArrowUp` for 2 s, and record the movement and the `TX` bytes (third payload byte `00`).
2. Repeat for `1`, `16`, `128` and `255`. Check that each `TX` shows the chosen value in the third payload byte.
3. Test a raw frame with a changed byte and the checksum recalculated: `5a 01 0c 01 0e a5` (extra `01`), and `5a 01 0c ff 0c a5` (extra `ff`, sum `01 + 0c + ff = 10c`, low byte `0c`).
4. Keep the checksum correct. Whether the mouse rejects a wrong checksum is not known yet; test it only with a separate raw frame and record the result.

#### 4. Two directions at once

Question: can the mouse take two directions at once?

Result: no. The mouse cannot drive diagonally and cannot follow two directions at once, so the app sends only forward, back, left or right, and the most recently pressed input drives.

To check the app's behaviour:

1. Hold `ArrowLeft`, then `ArrowUp`. Expect `TX` direction `01` (the newest key). Release `ArrowUp`; expect `04` while `ArrowLeft` is still held.
2. Hold "Links" on the pad, then press `ArrowUp`. Expect `01`; the source pressed last wins.

#### 5. `0xAE02` content

Question: what does the mouse send back on `0xAE02`?

1. Connect and watch "Protokoll" from the start. After the unlock write (`TX`, payload `5f 06 db b9 2e 28`, frame `5a 5f 06 db b9 2e 28 4f a5`) note every `RX` line.
2. Leave the mouse idle for 30 s. Record any `RX` lines and their bytes.
3. Drive with the pad and the keyboard. Record the `RX` lines that appear during and after each movement and whether their bytes change with direction and speed.
4. Clear with "Leeren" before each step so the log only shows that step.

Unknown: the app logs `RX` bytes but does not decode them (inferred from `src/ble/byte-log.ts`, which only stores them). Record the bytes and their patterns; the meaning is not known yet.

#### 6. Write without response

Question: is "Ohne Antwort" faster and as reliable as "Mit Antwort"?

1. Check "Eigenschaften 0xAE01". Only modes the characteristic supports are selectable. If "writeWithoutResponse" says `nein`, this mode cannot be tested.
2. Set "Intervall (ms)" to `100`. Select "Mit Antwort" and hold `ArrowUp` for 20 presses of 1 s each. Record the `TX` durations in "Protokoll" and count how many presses moved the mouse.
3. Select "Ohne Antwort" and repeat step 2 with the same count.
4. Compare the mean `TX` duration (in `ms`) and the number of presses with movement. Note any `error` lines in "Protokoll".
5. Switch back to "Mit Antwort" and use "Zurücksetzen" if you changed other settings; the settings are stored in `localStorage`.

## iPhone

The app is published on GitHub Pages: `https://sdx-bre.github.io/cat-racer/`. Safari on iOS has no Web Bluetooth, so use the free app Bluefy, which provides it.

### One-time setup

In the repo settings on GitHub, open **Settings → Pages** and set **Source** to **GitHub Actions**. After that, the workflow `.github/workflows/deploy-pages.yml` deploys on every push to `main` and on **Actions → Deploy to GitHub Pages → Run workflow**. It runs `pnpm check:js` first; a red check deploys nothing and the last published version stays online.

### Use

1. Install Bluefy from the App Store and allow Bluetooth.
2. Open `https://sdx-bre.github.io/cat-racer/` in Bluefy.
3. Tap **"Verbinden"** and pick `pets`. Drive with the pad as on the MacBook.

A reload loses the Bluetooth connection, so a reload of any page (for example `/cat-racer/controller`) lands on the connect page; connect again there.
