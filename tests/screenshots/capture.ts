import type { AppearanceMode, PadLayout, PaletteId } from '../../src/settings/appearance-settings-types.ts'
import { mkdir } from 'node:fs/promises'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { createServer } from 'vite'

import { PALETTE_IDS } from '../../src/settings/appearance-settings-types.ts'

interface Look {
  name: string
  palette: PaletteId
  padLayout: PadLayout
}

interface Shot extends Look {
  file: string
  mode: AppearanceMode
}

interface FakeMouseIds {
  service: string
  write: string
  notify: string
}

interface CharacteristicProperties {
  write: boolean
  writeWithoutResponse: boolean
  notify: boolean
}

interface FakeMouseOptions {
  ids: FakeMouseIds
  name: string
}

// Node cannot resolve the extensionless imports of src/ble/mouse-connection.ts, so its constants are repeated here.
const MOUSE_IDS: FakeMouseIds = {
  service: '0000ae00-0000-1000-8000-00805f9b34fb',
  write: '0000ae01-0000-1000-8000-00805f9b34fb',
  notify: '0000ae02-0000-1000-8000-00805f9b34fb',
}
const MOUSE_DEVICE_NAME = 'pets'

const OUTPUT_DIR = fileURLToPath(new URL('../../docs/images/', import.meta.url))
const ROOT_DIR = fileURLToPath(new URL('../../', import.meta.url))

const looks: Look[] = [
  { name: 'pad-cross', palette: 'katzenminze', padLayout: 'cross' },
  { name: 'pad-paw', palette: 'katzenminze', padLayout: 'paw' },
  ...PALETTE_IDS.map((palette): Look => ({ name: `palette-${palette}`, palette, padLayout: 'cross' })),
]

// Light shots keep the plain name, dark shots get a `-dark` suffix.
const shots: Shot[] = looks.flatMap((look): Shot[] => [
  { ...look, mode: 'light', file: `${look.name}.png` },
  { ...look, mode: 'dark', file: `${look.name}-dark.png` },
])

// Runs in the page before any app script: a mouse that accepts every connect, write and notification.
function installFakeMouse({ ids, name }: FakeMouseOptions): void {
  const characteristic = (properties: CharacteristicProperties): object => ({
    properties,
    value: undefined,
    writeValue: async () => {},
    writeValueWithResponse: async () => {},
    writeValueWithoutResponse: async () => {},
    startNotifications: async () => characteristic(properties),
    stopNotifications: async () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
  })
  const characteristics: Record<string, object> = {
    [ids.write]: characteristic({ write: true, writeWithoutResponse: true, notify: true }),
    [ids.notify]: characteristic({ write: false, writeWithoutResponse: false, notify: true }),
  }
  const service = {
    getCharacteristic: async (uuid: string) => characteristics[uuid],
  }
  const gatt = {
    connected: false,
    connect: async () => {
      gatt.connected = true
      return gatt
    },
    disconnect: () => {
      gatt.connected = false
    },
    getPrimaryService: async () => service,
  }
  const device = {
    name,
    gatt,
    addEventListener: () => {},
    removeEventListener: () => {},
  }
  Object.defineProperty(navigator, 'bluetooth', {
    configurable: true,
    value: { requestDevice: async () => device },
  })
}

async function capture(baseUrl: string): Promise<void> {
  await mkdir(OUTPUT_DIR, { recursive: true })
  const browser = await chromium.launch()
  try {
    for (const shot of shots) {
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
      })
      try {
        await context.addInitScript(installFakeMouse, { ids: MOUSE_IDS, name: MOUSE_DEVICE_NAME })
        await context.addInitScript(
          ({ mode, palette, padLayout }) => {
            localStorage.setItem('cat-racer.locale', 'en')
            localStorage.setItem('cat-racer.appearance', JSON.stringify({ mode, palette, padLayout }))
          },
          { mode: shot.mode, palette: shot.palette, padLayout: shot.padLayout },
        )
        const page = await context.newPage()
        await page.goto(baseUrl)
        await page.getByRole('button', { name: 'Connect' }).click()
        await page.waitForURL('**/controller')
        await page.screenshot({ path: `${OUTPUT_DIR}${shot.file}` })
        process.stdout.write(`wrote docs/images/${shot.file}\n`)
      }
      finally {
        await context.close()
      }
    }
  }
  finally {
    await browser.close()
  }
}

async function main(): Promise<void> {
  const server = await createServer({ root: ROOT_DIR, server: { port: 0, host: '127.0.0.1' }, logLevel: 'warn' })
  try {
    await server.listen()
    const baseUrl = server.resolvedUrls?.local[0]
    if (baseUrl === undefined) {
      throw new Error('Vite dev server has no local URL')
    }
    await capture(baseUrl)
  }
  finally {
    await server.close()
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`screenshots failed: ${String(error)}\n`)
  process.exitCode = 1
})
