import type { MouseBluetooth, MouseCharacteristic, MouseGatt } from '@/ble/mouse-connection'
import type { SettingsStorage } from '@/settings/controller-settings'
import { some } from '@cat-racer/shared'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { DIRECTION } from '@/ble/mouse-protocol'
import { resetMouseForTesting, useMouse } from '@/composables/useMouse'
import ControllerView from '@/pages/ControllerView.vue'

const storage: SettingsStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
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
  const wrapper = mount(ControllerView, { global: { plugins: [router] } })
  return { wrapper, router, device }
}

describe('controllerView', () => {
  beforeEach(() => {
    resetMouseForTesting()
  })

  afterEach(() => {
    resetMouseForTesting()
  })

  it('shows the pad, the speed slider and a link to the connection page', async () => {
    const { wrapper } = await mountController()

    expect(wrapper.find('.direction-pad').exists()).toBe(true)
    expect(wrapper.find('.speed-input').attributes('max')).toBe('32')
    expect(wrapper.find('.banner').exists()).toBe(false)
    expect(wrapper.get('.connection-link').attributes('href')).toBe('/connection')
  })

  it('stores the speed from the slider', async () => {
    const { wrapper } = await mountController()

    await wrapper.get('.speed-input').setValue('20')

    expect(useMouse().settings.value.speed).toBe(20)
  })

  it('shows and hides the debug panel with the debug switch', async () => {
    const { wrapper } = await mountController()
    expect(wrapper.find('.debug-panel').exists()).toBe(false)

    await wrapper.get('.debug-input').setValue(true)
    expect(useMouse().settings.value.debug).toBe(true)
    expect(wrapper.find('.debug-panel').exists()).toBe(true)

    await wrapper.get('.debug-input').setValue(false)
    expect(wrapper.find('.debug-panel').exists()).toBe(false)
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

  it('drives with the pad direction combined with the keyboard', async () => {
    const { wrapper, device } = await mountController()

    await wrapper.get('[data-direction="forward"]').trigger('pointerdown', { pointerId: 1 })
    globalThis.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }))
    await flushPromises()

    expect(device.writes.some(frame => frame[1] === DIRECTION.forwardLeft)).toBe(true)
  })

  it('does not drive a diagonal from pad and key with diagonals off, the newest source wins', async () => {
    const { wrapper, device } = await mountController()
    useMouse().updateSettings({ diagonals: false })

    await wrapper.get('[data-direction="forward"]').trigger('pointerdown', { pointerId: 1 })
    globalThis.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }))
    await flushPromises()
    expect(device.writes.some(frame => frame[1] === DIRECTION.forwardLeft)).toBe(false)
    expect(device.writes.at(-1)?.[1]).toBe(DIRECTION.left)

    globalThis.dispatchEvent(new KeyboardEvent('keyup', { key: 'a' }))
    await wrapper.get('[data-direction="forward"]').trigger('pointerup', { pointerId: 1 })
    globalThis.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }))
    await wrapper.get('[data-direction="forward"]').trigger('pointerdown', { pointerId: 2 })
    await flushPromises()
    expect(device.writes.at(-1)?.[1]).toBe(DIRECTION.forward)
  })
})
