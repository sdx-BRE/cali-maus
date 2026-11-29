import type { MouseBluetooth, MouseCharacteristic, MouseGatt } from '@/ble/mouse-connection'
import type { SettingsStorage } from '@/settings/controller-settings'
import { some } from '@cat-racer/shared'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { resetMouseForTesting, useMouse } from '@/composables/useMouse'
import ConnectionView from '@/pages/ConnectionView.vue'

const storage: SettingsStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
}

function workingDevice() {
  const characteristic: MouseCharacteristic = {
    properties: { write: true, writeWithoutResponse: false, notify: true },
    writeValueWithResponse: async () => {},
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

async function mountConnected(bluetooth: MouseBluetooth) {
  resetMouseForTesting(some({ bluetooth: some(bluetooth), storage: some(storage) }))
  await useMouse().connect()
  const stub = { template: '<div />' }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'connect', component: stub },
      { path: '/controller', name: 'controller', component: stub },
      { path: '/connection', name: 'connection', component: ConnectionView },
    ],
  })
  await router.push({ name: 'connection' })
  const wrapper = mount(ConnectionView, { global: { plugins: [router] } })
  return { wrapper, router }
}

describe('connectionView', () => {
  beforeEach(() => {
    resetMouseForTesting()
  })

  it('shows the device name and the state', async () => {
    const { wrapper } = await mountConnected({ requestDevice: async () => workingDevice() })

    expect(wrapper.get('.device').text()).toBe('Gerät: pets')
    expect(wrapper.get('.connection-chip').text()).toBe('Verbunden')
    expect(wrapper.get('.connection-chip').element.tagName).toBe('SPAN')
  })

  it('"Trennen" disconnects without reconnecting and goes back to the connect page', async () => {
    const { wrapper, router } = await mountConnected({ requestDevice: async () => workingDevice() })

    await wrapper.get('.disconnect-button').trigger('click')
    await flushPromises()

    expect(useMouse().state.value).toBe('idle')
    expect(router.currentRoute.value.name).toBe('connect')
    expect(wrapper.get('.connection-chip').text()).toBe('Getrennt')
  })

  it('"Neu verbinden" reconnects the same device and goes to the controller', async () => {
    let requests = 0
    const { wrapper, router } = await mountConnected({
      requestDevice: async () => {
        requests += 1
        return workingDevice()
      },
    })

    await wrapper.get('.reconnect-button').trigger('click')
    await flushPromises()

    expect(requests).toBe(1)
    expect(useMouse().state.value).toBe('connected')
    expect(router.currentRoute.value.name).toBe('controller')
  })

  it('shows an error and stays on the page when reconnecting fails', async () => {
    const device = workingDevice()
    const { wrapper, router } = await mountConnected({ requestDevice: async () => device })
    device.gatt.connect = async () => {
      throw new Error('boom')
    }

    await wrapper.get('.reconnect-button').trigger('click')
    await flushPromises()

    expect(wrapper.get('.error').text()).toBe('Das hat leider nicht geklappt. Schalte die Maus kurz aus und wieder ein, dann versuch es nochmal.')
    expect(wrapper.get('.details').text()).toContain('boom')
    expect(router.currentRoute.value.name).toBe('connection')
  })
})
