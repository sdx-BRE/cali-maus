import type { MouseBluetooth, MouseCharacteristic, MouseGatt } from '@/ble/mouse-connection'
import type { SettingsStorage } from '@/settings/controller-settings'
import { none, some } from '@cat-racer/shared'
import { beforeEach, describe, expect, it } from 'vitest'
import { buildUnlockFrame } from '@/ble/mouse-protocol'
import { resetMouseForTesting, useMouse } from '@/composables/useMouse'
import { CONTROLLER_SETTINGS_KEY, controllerSettingsDefaults, loadControllerSettings } from '@/settings/controller-settings'

function createFake() {
  const writes: number[][] = []
  const characteristic: MouseCharacteristic = {
    properties: { write: true, writeWithoutResponse: false, notify: true },
    writeValueWithResponse: async (value) => {
      writes.push([...new Uint8Array(value as Uint8Array)])
    },
    writeValueWithoutResponse: async (value) => {
      writes.push([...new Uint8Array(value as Uint8Array)])
    },
    startNotifications: async () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
  }
  const gatt: MouseGatt = {
    connected: false,
    connect: async () => {
      gatt.connected = true
      return gatt
    },
    disconnect: () => {
      gatt.connected = false
    },
    getPrimaryService: async () => ({ getCharacteristic: async () => characteristic }),
  }
  const bluetooth: MouseBluetooth = {
    requestDevice: async () => ({
      name: 'pets',
      gatt,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
  }
  return { writes, bluetooth }
}

function memoryStorage(): SettingsStorage & { items: Map<string, string> } {
  const items = new Map<string, string>()
  return {
    items,
    getItem: key => items.get(key) ?? null,
    setItem: (key, value) => {
      items.set(key, value)
    },
    removeItem: (key) => {
      items.delete(key)
    },
  }
}

function setup() {
  const fake = createFake()
  const storage = memoryStorage()
  resetMouseForTesting(some({ bluetooth: some(fake.bluetooth), storage: some(storage) }))
  return { fake, storage }
}

describe('useMouse', () => {
  beforeEach(() => {
    resetMouseForTesting()
  })

  it('gives every caller the same instance', () => {
    setup()
    expect(useMouse()).toBe(useMouse())
  })

  it('shares the connection and its state between two callers', async () => {
    const { fake } = setup()
    const first = useMouse()
    const second = useMouse()
    expect(second.state.value).toBe('idle')

    const result = await first.connect()

    expect(result.ok).toBe(true)
    expect(second.state.value).toBe('connected')
    expect(second.deviceName.value).toEqual(some('pets'))
    expect(second.characteristicProperties.value).toEqual(some({ write: true, writeWithoutResponse: false, notify: true }))
    expect(fake.writes).toEqual([[...buildUnlockFrame()]])

    second.disconnect()
    expect(first.state.value).toBe('idle')
  })

  it('refreshes the log entries when the connection appends and when it is cleared', async () => {
    setup()
    const mouse = useMouse()
    expect(mouse.logEntries.value).toEqual([])

    await mouse.connect()
    expect(mouse.logEntries.value.some(entry => entry.kind === 'TX')).toBe(true)

    mouse.clearLog()
    expect(useMouse().logEntries.value).toEqual([])
  })

  it('sends drive and ordered frames over the connection', async () => {
    const { fake } = setup()
    const mouse = useMouse()
    await mouse.connect()
    fake.writes.length = 0

    mouse.sendOrdered(Uint8Array.from([1]))
    mouse.sendDrive(Uint8Array.from([2]))
    await Promise.resolve()
    await new Promise(resolve => setTimeout(resolve, 0))

    expect(fake.writes).toEqual([[1], [2]])
  })

  it('reconnects through the shared connection', async () => {
    setup()
    const mouse = useMouse()
    await mouse.connect()
    const result = await mouse.reconnect()
    expect(result.ok).toBe(true)
    expect(useMouse().state.value).toBe('connected')
  })

  describe('settings', () => {
    it('loads the stored settings', () => {
      const fake = createFake()
      const storage = memoryStorage()
      storage.items.set(CONTROLLER_SETTINGS_KEY, JSON.stringify({ ...controllerSettingsDefaults(), debug: true }))
      resetMouseForTesting(some({ bluetooth: some(fake.bluetooth), storage: some(storage) }))
      expect(useMouse().settings.value.debug).toBe(true)
    })

    it('applies a change for every caller and persists it', () => {
      const { storage } = setup()
      const first = useMouse()
      const second = useMouse()

      const saved = first.updateSettings({ intervalMs: 250 })

      expect(saved.ok).toBe(true)
      expect(second.settings.value.intervalMs).toBe(250)
      expect(loadControllerSettings(some(storage)).intervalMs).toBe(250)
    })

    it('uses the current write mode for the next write', async () => {
      const fake = createFake()
      const modes: string[] = []
      const bluetooth: MouseBluetooth = {
        requestDevice: async (options) => {
          const device = await fake.bluetooth.requestDevice(options)
          const gatt = device.gatt as MouseGatt
          const service = await gatt.getPrimaryService(0)
          const characteristic = await service.getCharacteristic(0)
          characteristic.writeValueWithResponse = async () => {
            modes.push('with-response')
          }
          characteristic.writeValueWithoutResponse = async () => {
            modes.push('without-response')
          }
          return device
        },
      }
      resetMouseForTesting(some({ bluetooth: some(bluetooth), storage: some(memoryStorage()) }))
      const mouse = useMouse()
      mouse.updateSettings({ writeMode: 'without-response' })
      await mouse.connect()
      expect(modes).toEqual(['without-response'])
    })

    it('resets to the defaults and removes the stored entry', () => {
      const { storage } = setup()
      const mouse = useMouse()
      mouse.updateSettings({ debug: true })

      const reset = mouse.resetSettings()

      expect(reset.ok).toBe(true)
      expect(mouse.settings.value).toEqual(controllerSettingsDefaults())
      expect(storage.items.has(CONTROLLER_SETTINGS_KEY)).toBe(false)
    })

    it('still applies the settings when storage is unavailable', () => {
      resetMouseForTesting(some({ bluetooth: none(), storage: none() }))
      const mouse = useMouse()
      const saved = mouse.updateSettings({ debug: true })
      expect(saved).toEqual({ ok: false, error: { kind: 'unavailable' } })
      expect(mouse.settings.value.debug).toBe(true)
      expect(mouse.resetSettings().ok).toBe(false)
      expect(mouse.settings.value).toEqual(controllerSettingsDefaults())
    })
  })

  describe('without Web Bluetooth', () => {
    it('reports no support and never throws', async () => {
      resetMouseForTesting(some({ bluetooth: none() }))
      const mouse = useMouse()

      expect(mouse.supported).toBe(false)
      expect(mouse.state.value).toBe('idle')
      expect((await mouse.connect()).ok).toBe(false)
      expect((await mouse.reconnect()).ok).toBe(false)
      mouse.disconnect()
      mouse.sendDrive(Uint8Array.from([1]))
      mouse.sendOrdered(Uint8Array.from([1]))
      expect(mouse.logEntries.value).toEqual([])
    })

    it('reads the browser when nothing is injected', () => {
      expect(useMouse().supported).toBe(false)
    })
  })

  it('reports support when the browser has bluetooth', () => {
    const fake = createFake()
    Object.defineProperty(globalThis.navigator, 'bluetooth', { value: fake.bluetooth, configurable: true })
    try {
      resetMouseForTesting()
      expect(useMouse().supported).toBe(true)
    }
    finally {
      Reflect.deleteProperty(globalThis.navigator, 'bluetooth')
    }
  })
})
