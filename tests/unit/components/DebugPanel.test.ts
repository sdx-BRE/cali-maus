import type { MouseBluetooth, MouseCharacteristic, MouseGatt } from '@/ble/mouse-connection'
import type { SettingsStorage } from '@/settings/controller-settings'
import { some } from '@cat-racer/shared'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'
import DebugPanel from '@/components/DebugPanel.vue'
import { resetMouseForTesting, useMouse } from '@/composables/useMouse'

function memoryStorage(failWrites = false): SettingsStorage {
  return {
    getItem: () => null,
    setItem: () => {
      if (failWrites)
        throw new Error('full')
    },
    removeItem: () => {},
  }
}

function workingDevice(written: Uint8Array[], properties: MouseCharacteristic['properties'] = { write: true, writeWithoutResponse: false, notify: true }) {
  const characteristic: MouseCharacteristic = {
    properties,
    writeValueWithResponse: async (value) => {
      written.push(Uint8Array.from(value as Uint8Array))
    },
    writeValueWithoutResponse: async () => {},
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
  return { name: 'pets', gatt, addEventListener: () => {}, removeEventListener: () => {} }
}

async function mountPanel(written: Uint8Array[] = [], storage = memoryStorage()) {
  const bluetooth: MouseBluetooth = { requestDevice: async () => workingDevice(written) }
  resetMouseForTesting(some({ bluetooth: some(bluetooth), storage: some(storage) }))
  await useMouse().connect()
  await flushPromises()
  // Connecting writes the unlock frame; the tests look at what the panel sends afterwards.
  written.length = 0
  useMouse().clearLog()
  return mount(DebugPanel)
}

describe('debugPanel', () => {
  beforeEach(() => {
    resetMouseForTesting()
  })

  it('sends raw hex unframed and lists the TX entry', async () => {
    const written: Uint8Array[] = []
    const wrapper = await mountPanel(written)

    await wrapper.get('.raw-input').setValue('5a 01 0c')
    await wrapper.get('.raw').trigger('submit')
    await flushPromises()

    expect(Array.from(written[0] ?? [])).toEqual([0x5A, 0x01, 0x0C])
    const entry = wrapper.get('.log-entry')
    expect(entry.get('.log-kind').text()).toBe('TX')
    expect(entry.get('.log-bytes').text()).toBe('5A 01 0C')
    expect(entry.get('.log-time').text()).toMatch(/^\d{2}:\d{2}:\d{2}\.\d{3}$/)
    expect(wrapper.find('.raw-error').exists()).toBe(false)
  })

  it('accepts hex without spaces', async () => {
    const written: Uint8Array[] = []
    const wrapper = await mountPanel(written)

    await wrapper.get('.raw-input').setValue('5A010C')
    await wrapper.get('.raw').trigger('submit')
    await flushPromises()

    expect(Array.from(written[0] ?? [])).toEqual([0x5A, 0x01, 0x0C])
  })

  it('shows an error and sends nothing for invalid hex', async () => {
    const written: Uint8Array[] = []
    const wrapper = await mountPanel(written)

    await wrapper.get('.raw-input').setValue('5a 1')
    await wrapper.get('.raw').trigger('submit')
    await flushPromises()

    expect(wrapper.get('.raw-error').text()).toContain('Ungültige Hex-Eingabe')
    expect(written).toHaveLength(0)
    expect(wrapper.findAll('.log-entry')).toHaveLength(0)
  })

  it('clears the log with "Leeren"', async () => {
    const wrapper = await mountPanel()
    await wrapper.get('.raw-input').setValue('01')
    await wrapper.get('.raw').trigger('submit')
    await flushPromises()
    expect(wrapper.findAll('.log-entry').length).toBeGreaterThan(0)

    await wrapper.get('.clear-button').trigger('click')

    expect(wrapper.findAll('.log-entry')).toHaveLength(0)
  })

  it('updates the parameters and ignores out-of-range numbers', async () => {
    const wrapper = await mountPanel()
    const mouse = useMouse()

    await wrapper.get('.interval-input').setValue('250')
    await wrapper.get('.extra-input').setValue('7')
    await wrapper.get('.interval-input').setValue('5000')
    await wrapper.get('.extra-input').setValue('300')

    expect(mouse.settings.value.intervalMs).toBe(250)
    expect(mouse.settings.value.extraByte).toBe(7)
  })

  it('has no diagonals checkbox', async () => {
    const wrapper = await mountPanel()
    expect(wrapper.find('.diagonals-input').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('Diagonalen')
  })

  it('shows the characteristic properties and disables an unsupported write mode', async () => {
    const wrapper = await mountPanel()

    expect(wrapper.get('.properties').text()).toContain('writeWithoutResponse: nein')
    expect(wrapper.get('.properties').text()).toContain('notify: ja')
    const options = wrapper.findAll('option')
    expect(options[0]?.attributes('disabled')).toBeUndefined()
    expect(options[1]?.attributes('disabled')).toBeDefined()
  })

  it('shows the write mode that is really used when the setting is unsupported', async () => {
    const properties = { write: false, writeWithoutResponse: true, notify: false }
    resetMouseForTesting(some({ bluetooth: some({ requestDevice: async () => workingDevice([], properties) }), storage: some(memoryStorage()) }))
    await useMouse().connect()
    await flushPromises()
    const wrapper = mount(DebugPanel)

    expect(useMouse().settings.value.writeMode).toBe('with-response')
    expect((wrapper.get('.write-mode-select').element as HTMLSelectElement).value).toBe('without-response')
  })

  it('changes the write mode', async () => {
    const wrapper = await mountPanel()

    await wrapper.get('.write-mode-select').setValue('without-response')

    expect(useMouse().settings.value.writeMode).toBe('without-response')
  })

  it('shows unknown properties when not connected', () => {
    resetMouseForTesting(some({ bluetooth: some({ requestDevice: async () => workingDevice([]) }), storage: some(memoryStorage()) }))
    const wrapper = mount(DebugPanel)

    expect(wrapper.get('.properties').text()).toContain('unbekannt')
  })

  it('"Zurücksetzen" restores the defaults', async () => {
    const wrapper = await mountPanel()
    await wrapper.get('.interval-input').setValue('250')

    await wrapper.get('.reset-button').trigger('click')

    expect(useMouse().settings.value.intervalMs).toBe(100)
    expect(wrapper.find('.storage-error').exists()).toBe(false)
  })

  it('shows a storage error when the settings cannot be saved', async () => {
    const wrapper = await mountPanel([], memoryStorage(true))

    await wrapper.get('.interval-input').setValue('250')

    expect(wrapper.get('.storage-error').text()).toContain('write')
  })
})
