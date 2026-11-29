import type { Browser } from 'playwright'
import { Buffer } from 'node:buffer'
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const ROOT_DIR = fileURLToPath(new URL('../../', import.meta.url))
const PUBLIC_DIR = `${ROOT_DIR}public/`
const IMAGES_DIR = `${ROOT_DIR}docs/images/`
const LOGO_FILE = `${ROOT_DIR}src/assets/brand/calimaus.svg`
const LOGO_SMALL_FILE = `${ROOT_DIR}src/assets/brand/calimaus-small.svg`
const FONT_FILE = `${ROOT_DIR}node_modules/@fontsource-variable/fredoka/files/fredoka-latin-wght-normal.woff2`

// Katzenminze light, the `theme-color` of index.html.
const BACKGROUND = '#eef3ee'
const TAGLINE = 'Steer the toy mouse for your cat.'
interface IcoSize {
  size: number
  small: boolean
}

interface IcoImage {
  size: number
  png: Buffer
}

interface RenderOptions {
  width: number
  height: number
  html: string
  transparent: boolean
}

const ICO_SIZES: IcoSize[] = [
  { size: 16, small: true },
  { size: 32, small: false },
  { size: 48, small: false },
]

function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
}

async function renderPng(browser: Browser, options: RenderOptions): Promise<Buffer> {
  const context = await browser.newContext({ viewport: { width: options.width, height: options.height }, deviceScaleFactor: 1 })
  try {
    const page = await context.newPage()
    await page.setContent(`<!doctype html><html><body style="margin:0">${options.html}</body></html>`)
    await page.evaluate(async () => {
      await Promise.all(Array.from(document.images, async image => image.decode()))
      await document.fonts.ready
    })
    return await page.screenshot({ type: 'png', omitBackground: options.transparent })
  }
  finally {
    await context.close()
  }
}

// A transparent square holding only the logo.
async function renderLogo(browser: Browser, svg: string, size: number): Promise<Buffer> {
  const html = `<img src="${svgDataUrl(svg)}" width="${size}" height="${size}" style="display:block">`
  return renderPng(browser, { width: size, height: size, html, transparent: true })
}

// An opaque square with the logo centred at 75 % of the edge.
async function renderAppIcon(browser: Browser, svg: string, size: number): Promise<Buffer> {
  const logo = Math.round(size * 0.75)
  const html = `<div style="width:${size}px;height:${size}px;background:${BACKGROUND};display:flex;align-items:center;justify-content:center"><img src="${svgDataUrl(svg)}" width="${logo}" height="${logo}" style="display:block"></div>`
  return renderPng(browser, { width: size, height: size, html, transparent: false })
}

async function renderSocialPreview(browser: Browser, svg: string): Promise<Buffer> {
  const font = (await readFile(FONT_FILE)).toString('base64')
  // GitHub's safe area: keep everything 40 px inside the 1280 x 640 canvas.
  const html = `<style>
    @font-face { font-family: Fredoka; font-weight: 300 700; src: url(data:font/woff2;base64,${font}) format('woff2'); }
  </style>
  <div style="box-sizing:border-box;width:1280px;height:640px;padding:40px;background:${BACKGROUND};display:flex;align-items:center;gap:64px;font-family:Fredoka,sans-serif;color:#1d1816">
    <img src="${svgDataUrl(svg)}" width="440" height="440" style="display:block;flex:none;margin-left:40px">
    <div>
      <div style="font-size:112px;font-weight:600;line-height:1.1">CaliMaus</div>
      <div style="font-size:40px;font-weight:400;line-height:1.3;margin-top:16px;max-width:600px">${TAGLINE}</div>
    </div>
  </div>`
  return renderPng(browser, { width: 1280, height: 640, html, transparent: false })
}

// The ICO container: a 6 byte header, one 16 byte directory entry per image, then the PNG data.
function packIco(images: IcoImage[]): Buffer {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(images.length, 4)
  const directory = Buffer.alloc(16 * images.length)
  let offset = header.length + directory.length
  images.forEach((image, index) => {
    const entry = index * 16
    directory.writeUInt8(image.size >= 256 ? 0 : image.size, entry)
    directory.writeUInt8(image.size >= 256 ? 0 : image.size, entry + 1)
    directory.writeUInt8(0, entry + 2)
    directory.writeUInt8(0, entry + 3)
    directory.writeUInt16LE(1, entry + 4)
    directory.writeUInt16LE(32, entry + 6)
    directory.writeUInt32LE(image.png.length, entry + 8)
    directory.writeUInt32LE(offset, entry + 12)
    offset += image.png.length
  })
  return Buffer.concat([header, directory, ...images.map(image => image.png)])
}

async function write(name: string, path: string, data: Buffer | string): Promise<void> {
  await writeFile(path, data)
  process.stdout.write(`wrote ${name}\n`)
}

async function main(): Promise<void> {
  await mkdir(PUBLIC_DIR, { recursive: true })
  await mkdir(IMAGES_DIR, { recursive: true })
  const logo = await readFile(LOGO_FILE, 'utf8')
  const logoSmall = await readFile(LOGO_SMALL_FILE, 'utf8')

  await copyFile(LOGO_SMALL_FILE, `${PUBLIC_DIR}favicon.svg`)
  process.stdout.write('wrote public/favicon.svg\n')

  const browser = await chromium.launch()
  try {
    const frames = await Promise.all(ICO_SIZES.map(async ({ size, small }) => ({
      size,
      png: await renderLogo(browser, small ? logoSmall : logo, size),
    })))
    await write('public/favicon.ico', `${PUBLIC_DIR}favicon.ico`, packIco(frames))
    await write('public/apple-touch-icon.png', `${PUBLIC_DIR}apple-touch-icon.png`, await renderAppIcon(browser, logo, 180))
    await write('public/icon-192.png', `${PUBLIC_DIR}icon-192.png`, await renderAppIcon(browser, logo, 192))
    await write('public/icon-512.png', `${PUBLIC_DIR}icon-512.png`, await renderAppIcon(browser, logo, 512))
    await write('docs/images/social-preview.png', `${IMAGES_DIR}social-preview.png`, await renderSocialPreview(browser, logo))
  }
  finally {
    await browser.close()
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`icons failed: ${String(error)}\n`)
  process.exitCode = 1
})
