import type { VueWrapper } from '@vue/test-utils'
import type { MouseBluetooth, MouseCharacteristic, MouseGatt } from '@/ble/mouse-connection'
import type { SettingsStorage } from '@/settings/controller-settings'
import { none, some } from '@cat-racer/shared'
import { flushPromises, mount } from '@vue/test-utils'
import { SliderRoot } from 'reka-ui'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { DIRECTION } from '@/ble/mouse-protocol'
import { resetAppearanceForTesting, useAppearance } from '@/composables/useAppearance'
import { resetMouseForTesting, useMouse } from '@/composables/useMouse'
import ControllerView from '@/pages/ControllerView.vue'

const storage: SettingsStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
}

// jsdom lays out nothing, so the pad centre is (0, 0): a finger 100 px above it drives forward.
async function pressPad(wrapper: VueWrapper, pointerId: number): Promise<void> {
  await wrapper.get('.direction-pad').trigger('pointerdown', { pointerId, clientX: 0, clientY: -100 })
}

function workingDevice() {
  const disconnectListeners: (() => void)[] = []
  const writes: number[][] = []
  const characteristic: MouseCharacteristic = {
    properties: { write: true, writeWithoutResponse: false, notify: true },
    writeValueWithResponse: async (value) => {
      writes.push([...new Uint8Array(value instanceof ArrayBuffer ? value : value.buffer)])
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
  return {
    name: 'pets',
    gatt,
    writes,
    addEventListener: (_type: string, listener: () => void) => {
      disconnectListeners.push(listener)
    },
    removeEventListener: () => {},
    lose: () => {
      gatt.connected = false
      for (const listener of disconnectListeners)
        listener()
    },
  }
}

async function mountController() {
  const device = workingDevice()
  const bluetooth: MouseBluetooth = { requestDevice: async () => device }
  resetMouseForTesting(some({ bluetooth: some(bluetooth), storage: some(storage) }))
  await useMouse().connect()
  const stub = { template: '<div />' }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'connect', component: stub },
      { path: '/controller', name: 'controller', component: ControllerView },
      { path: '/connection', name: 'connection', component: stub },
    ],
  })
  await router.push({ name: 'controller' })
  const wrapper = mount(ControllerView, { global: { plugins: [router] }, attachTo: document.body })
  return { wrapper, router, device }
}

describe('controllerView', () => {
  beforeEach(() => {
    resetMouseForTesting()
    resetAppearanceForTesting(some({ storage: some(storage), systemScheme: none() }))
  })

  afterEach(() => {
    document.body.innerHTML = ''
    document.documentElement.style.touchAction = ''
    resetMouseForTesting()
    resetAppearanceForTesting()
  })

  it('shows the pad, the speed slider and the connection chip', async () => {
    const { wrapper } = await mountController()

    expect(wrapper.find('.direction-pad').exists()).toBe(true)
    expect(wrapper.find('.speed-input').exists()).toBe(true)
    expect(wrapper.get('.speed-value').text()).toBe(String(useMouse().settings.value.speed))
    expect(wrapper.find('.banner').exists()).toBe(false)
    expect(wrapper.get('.connection-chip').attributes('href')).toBe('/connection')
    expect(wrapper.get('.connection-chip').text()).toBe('Verbunden')
  })

  it('stores the speed from the slider', async () => {
    const { wrapper } = await mountController()

    wrapper.getComponent(SliderRoot).vm.$emit('update:modelValue', [20])
    await flushPromises()

    expect(useMouse().settings.value.speed).toBe(20)
  })

  it('gives the pad the stored layout', async () => {
    const { wrapper } = await mountController()
    expect(wrapper.get('.direction-pad').attributes('data-layout')).toBe('cross')

    useAppearance().setPadLayout('paw')
    await flushPromises()
    expect(wrapper.get('.direction-pad').attributes('data-layout')).toBe('paw')
  })

  it('has no debug switch and shows the ticker only with debug on', async () => {
    const { wrapper } = await mountController()
    expect(wrapper.find('.debug-input').exists()).toBe(false)
    expect(wrapper.find('.log-ticker').exists()).toBe(false)

    useMouse().updateSettings({ debug: true })
    await flushPromises()
    expect(wrapper.find('.log-ticker').exists()).toBe(true)
    expect(wrapper.find('.debug-input').exists()).toBe(false)
    expect(wrapper.find('.debug-panel').exists()).toBe(false)
  })

  it('keeps the pad as the last element of the page', async () => {
    const { wrapper } = await mountController()
    useMouse().updateSettings({ debug: true })
    await flushPromises()

    expect(wrapper.get('.bottom').element.lastElementChild).toBe(wrapper.get('.direction-pad').element)
  })

  it('pulls the page 8 px into the 24 px bottom padding of main, so the pad ends 16 px above the safe area', async () => {
    const { wrapper } = await mountController()
    const classes = wrapper.get('.controller').classes()

    expect(classes).toContain('-mb-2')
    expect(classes).toEqual(expect.arrayContaining(['lg:mb-0', 'lg:pb-4']))
    expect(classes.some(name => /^p[by]-/.test(name))).toBe(false)
  })

  it('opens the debug panel in a sheet from the ticker and closes it when debug goes off', async () => {
    const { wrapper } = await mountController()
    useMouse().updateSettings({ debug: true })
    await flushPromises()
    expect(document.querySelector('.debug-panel')).toBeNull()

    await wrapper.get('.log-ticker').trigger('click')
    await flushPromises()
    expect(document.querySelector('.bottom-sheet .debug-panel')).not.toBeNull()
    expect(wrapper.find('.debug-panel').exists()).toBe(false)

    useMouse().updateSettings({ debug: false })
    await flushPromises()
    expect(wrapper.find('.log-ticker').exists()).toBe(false)
    expect(document.querySelector('.debug-panel')).toBeNull()
  })

  it('shows the reconnect banner while reconnecting and "Abbrechen" disconnects and leaves', async () => {
    const { wrapper, router, device } = await mountController()
    device.lose()
    await flushPromises()

    expect(useMouse().state.value).toBe('reconnecting')
    expect(wrapper.get('.banner').text()).toContain('Verbindung verloren – verbinde neu …')

    await wrapper.get('.cancel-button').trigger('click')
    await flushPromises()

    expect(useMouse().state.value).toBe('idle')
    expect(router.currentRoute.value.name).toBe('connect')
  })

  it('never combines pad and key held together, the newest source wins', async () => {
    const { wrapper, device } = await mountController()

    await pressPad(wrapper, 1)
    globalThis.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }))
    await flushPromises()
    expect(device.writes.some(frame => frame[1] === (DIRECTION.forward | DIRECTION.left))).toBe(false)
    expect(device.writes.at(-1)?.[1]).toBe(DIRECTION.left)

    globalThis.dispatchEvent(new KeyboardEvent('keyup', { key: 'a' }))
    await wrapper.get('.direction-pad').trigger('pointerup', { pointerId: 1 })
    globalThis.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }))
    await pressPad(wrapper, 2)
    await flushPromises()
    expect(device.writes.at(-1)?.[1]).toBe(DIRECTION.forward)
  })

  it('blocks page zoom only while the controller is shown', async () => {
    const { wrapper } = await mountController()
    expect(document.documentElement.style.touchAction).toBe('pan-x pan-y')

    wrapper.unmount()
    expect(document.documentElement.style.touchAction).toBe('')
  })
})
