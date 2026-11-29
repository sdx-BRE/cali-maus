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

async function mountPanel(written: Uint8Array[] = [], storage = memoryStorage(), properties?: MouseCharacteristic['properties']) {
  const bluetooth: MouseBluetooth = { requestDevice: async () => workingDevice(written, properties) }
  resetMouseForTesting(some({ bluetooth: some(bluetooth), storage: some(storage) }))
  await useMouse().connect()
  await flushPromises()
  // Connecting writes the unlock frame; the tests look at what the panel sends afterwards.
  written.length = 0
  useMouse().clearLog()
  return mount(DebugPanel, { attachTo: document.body })
}

async function openWriteModes(wrapper: ReturnType<typeof mount>) {
  const trigger = wrapper.get('.write-mode-select').element
  trigger.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerType: 'mouse', ctrlKey: false }))
  await flushPromises()
  return [...document.body.querySelectorAll<HTMLElement>('[role="option"]')]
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

    expect(wrapper.get('.raw-error').text()).toContain('Das ist kein gültiges Hex.')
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

  it('keeps typed numbers when a log entry re-renders', async () => {
    const wrapper = await mountPanel()
    // Typing fires only `input`; `change` comes on blur or Enter.
    for (const [selector, text] of [['.interval-input', '250'], ['.extra-input', '7']] as const) {
      const field = wrapper.get(selector)
      ;(field.element as HTMLInputElement).value = text
      await field.trigger('input')
    }

    useMouse().sendOrdered(Uint8Array.from([1]))
    await flushPromises()

    expect(wrapper.findAll('.log-entry').length).toBeGreaterThan(0)
    expect((wrapper.get('.interval-input').element as HTMLInputElement).value).toBe('250')
    expect((wrapper.get('.extra-input').element as HTMLInputElement).value).toBe('7')
    expect(useMouse().settings.value.intervalMs).toBe(100)
  })

  it('saves a valid number and shows it', async () => {
    const wrapper = await mountPanel()

    await wrapper.get('.interval-input').setValue('250')

    expect(useMouse().settings.value.intervalMs).toBe(250)
    expect((wrapper.get('.interval-input').element as HTMLInputElement).value).toBe('250')
  })

  it('shows the saved number again for an invalid or out-of-range text', async () => {
    const wrapper = await mountPanel()

    await wrapper.get('.extra-input').setValue('300')

    expect(useMouse().settings.value.extraByte).not.toBe(300)
    expect((wrapper.get('.extra-input').element as HTMLInputElement).value).toBe(String(useMouse().settings.value.extraByte))
  })

  it('treats an empty interval as no number, not as 0', async () => {
    const wrapper = await mountPanel()

    await wrapper.get('.interval-input').setValue('')

    expect(useMouse().settings.value.intervalMs).toBe(100)
    expect((wrapper.get('.interval-input').element as HTMLInputElement).value).toBe('100')
  })

  it('renders no title heading, because the sheet shows the title', async () => {
    const wrapper = await mountPanel()

    expect(wrapper.find('h2').exists()).toBe(false)
    wrapper.unmount()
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
    const options = await openWriteModes(wrapper)
    expect(options[0]?.hasAttribute('data-disabled')).toBe(false)
    expect(options[1]?.hasAttribute('data-disabled')).toBe(true)
    wrapper.unmount()
  })

  it('shows the write mode that is really used when the setting is unsupported', async () => {
    const properties = { write: false, writeWithoutResponse: true, notify: false }
    resetMouseForTesting(some({ bluetooth: some({ requestDevice: async () => workingDevice([], properties) }), storage: some(memoryStorage()) }))
    await useMouse().connect()
    await flushPromises()
    const wrapper = mount(DebugPanel, { attachTo: document.body })

    expect(useMouse().settings.value.writeMode).toBe('with-response')
    await flushPromises()
    const options = await openWriteModes(wrapper)
    expect(options.map(option => option.getAttribute('data-state'))).toEqual(['unchecked', 'checked'])
    wrapper.unmount()
  })

  it('changes the write mode', async () => {
    const wrapper = await mountPanel([], memoryStorage(), { write: true, writeWithoutResponse: true, notify: true })

    const options = await openWriteModes(wrapper)
    options[1]!.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0, pointerType: 'mouse' }))
    await flushPromises()

    expect(useMouse().settings.value.writeMode).toBe('without-response')
    wrapper.unmount()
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
    expect((wrapper.get('.interval-input').element as HTMLInputElement).value).toBe('100')
    expect(wrapper.find('.storage-error').exists()).toBe(false)
  })

  it('shows a storage error when the settings cannot be saved', async () => {
    const wrapper = await mountPanel([], memoryStorage(true))

    await wrapper.get('.interval-input').setValue('250')

    expect(wrapper.get('.storage-error').text()).toContain('write')
  })
})
