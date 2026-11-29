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

See [docs/mouse-debugging.md](docs/mouse-debugging.md) for testing the mouse and debug mode.

## iPhone

The app is published on GitHub Pages: `https://sdx-bre.github.io/cat-racer/`. Safari on iOS has no Web Bluetooth, so use the free app Bluefy, which provides it.

### One-time setup

In the repo settings on GitHub, open **Settings → Pages** and set **Source** to **GitHub Actions**. After that, the workflow `.github/workflows/deploy-pages.yml` deploys on every push to `main` and on **Actions → Deploy to GitHub Pages → Run workflow**. It runs `pnpm check:js` first; a red check deploys nothing and the last published version stays online.

### Use

1. Install Bluefy from the App Store and allow Bluetooth.
2. Open `https://sdx-bre.github.io/cat-racer/` in Bluefy.
3. Tap **"Verbinden"** and pick `pets`. Drive with the pad as on the MacBook.

A reload loses the Bluetooth connection, so a reload of any page (for example `/cat-racer/controller`) lands on the connect page; connect again there.
