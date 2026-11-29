<img src="src/assets/brand/calimaus.svg" alt="CaliMaus logo" width="96">

# CaliMaus

![A cat watching the grey toy mouse](src/assets/hero-cat-and-mouse.webp)

CaliMaus drives a Bluetooth toy mouse from your phone or computer, so your cat has something to chase. It is free, open source and runs in the browser: no install on Android or desktop.

Named after Cali, our calico cat. We often call her “CaliMaus” (German for Cali mouse), and a mouse is what she loves to chase most.

Live app: <https://sdx-bre.github.io/cali-maus/>

## The mouse

CaliMaus is built for the **MORE FOR – App-gesteuerter Mouse Racer**, sold by Fressnapf ([product page](https://www.fressnapf.de/p/more-app-gesteuerter-mouse-racer-1298037/)). It shows up as `pets` in the Bluetooth chooser. Nothing is claimed about other mice.

## Why it exists

Many buyers cannot use the toy mouse because its companion app is missing or does not work for them (see the reviews on the product page). So CaliMaus was built: free, open source and in the browser, with no install on Android or desktop. On the iPhone you need the free app Bluefy, because Safari has no Web Bluetooth.

## Screenshots

Two pad layouts, `cross` and `paw`, in light and dark mode:

<p>
  <img src="docs/images/pad-cross.png" alt="Controller with the cross pad, light mode" width="180">
  <img src="docs/images/pad-cross-dark.png" alt="Controller with the cross pad, dark mode" width="180">
  <img src="docs/images/pad-paw.png" alt="Controller with the paw pad, light mode" width="180">
  <img src="docs/images/pad-paw-dark.png" alt="Controller with the paw pad, dark mode" width="180">
</p>

The four palettes in light mode:

<p>
  <img src="docs/images/palette-katzenminze.png" alt="Palette Catnip, light mode" width="150">
  <img src="docs/images/palette-wollknaeuel.png" alt="Palette Yarn, light mode" width="150">
  <img src="docs/images/palette-siam.png" alt="Palette Siamese, light mode" width="150">
  <img src="docs/images/palette-tigerkatze.png" alt="Palette Tabby, light mode" width="150">
</p>

And in dark mode:

<p>
  <img src="docs/images/palette-katzenminze-dark.png" alt="Palette Catnip, dark mode" width="150">
  <img src="docs/images/palette-wollknaeuel-dark.png" alt="Palette Yarn, dark mode" width="150">
  <img src="docs/images/palette-siam-dark.png" alt="Palette Siamese, dark mode" width="150">
  <img src="docs/images/palette-tigerkatze-dark.png" alt="Palette Tabby, dark mode" width="150">
</p>

## Social preview

The GitHub social preview image is `docs/images/social-preview.png`. Upload it under GitHub **Settings → Social preview**. `pnpm icons` regenerates it together with the favicon and the app icons from `src/assets/brand/calimaus.svg`.

## How to use

The app needs Web Bluetooth:

- Desktop and Android: Chrome or Edge.
- iPhone: Safari has no Web Bluetooth, so use the free app Bluefy (search for "Bluefy" in the App Store).

Steps:

1. Open <https://sdx-bre.github.io/cali-maus/> (on the iPhone, in Bluefy and with Bluetooth allowed).
2. Tap **Connect** and pick `pets` in the Bluetooth chooser.
3. Drive with the pad. On a computer the arrow keys or `W`, `A`, `S`, `D` work too.

A reload loses the Bluetooth connection, so reloading any page (for example `/cali-maus/controller`) lands on the connect page; connect again there.

## Languages and palettes

- Languages: German and English. On the first start the first matching language from `navigator.languages` is used, otherwise English. The choice is stored in `localStorage` under `cat-racer.locale`.
- A new language is one file: `src/i18n/locales/<code>.json`, a copy of `en.json` with translated values and unchanged keys. The test fails when a key is missing or left over.
- Mode: light, dark or automatic (follows the system).
- Palettes: four colour themes in the settings: Catnip (default), Yarn, Siamese and Tabby. Mode and palette are stored under `cat-racer.appearance`.

## Development

```sh
pnpm install
pnpm dev
```

Checks:

```sh
pnpm lint
pnpm type-check
```

To test the mouse and use the debug mode, see [docs/mouse-debugging.md](docs/mouse-debugging.md).

## Deployment

The app is published on GitHub Pages at <https://sdx-bre.github.io/cali-maus/>.

One-time setup: in the repository settings on GitHub, open **Settings → Pages** and set **Source** to **GitHub Actions**. After that, the workflow `.github/workflows/deploy-pages.yml` deploys on every push to `main` and on **Actions → Deploy to GitHub Pages → Run workflow**. It runs `pnpm check:js` first; a red check deploys nothing and the last published version stays online.

## Repository

<https://github.com/sdx-BRE/cali-maus>

Want to help? See [CONTRIBUTING.md](CONTRIBUTING.md).
