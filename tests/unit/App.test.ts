import type { MouseBluetooth, MouseCharacteristic, MouseGatt } from '@/ble/mouse-connection'
import { some } from '@cat-racer/shared'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory } from 'vue-router'
import App from '@/App.vue'
import { resetMouseForTesting, useMouse } from '@/composables/useMouse'
import { createAppRouter } from '@/router'

function connectableBluetooth(): MouseBluetooth {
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
  const device = { name: 'pets', gatt, addEventListener: () => {}, removeEventListener: () => {} }
  return { requestDevice: async () => device }
}

async function mountApp() {
  const router = createAppRouter(createMemoryHistory())
  await router.push('/')
  await router.isReady()
  const wrapper = mount(App, { global: { plugins: [router] } })
  await flushPromises()
  return { router, wrapper }
}

describe('app', () => {
  beforeEach(() => {
    resetMouseForTesting(some({ bluetooth: some(connectableBluetooth()) }))
  })

  it('shows the connect page while idle', async () => {
    const { router } = await mountApp()

    expect(router.currentRoute.value.name).toBe('connect')
  })

  it('shows the header above the page on every page', async () => {
    const { router, wrapper } = await mountApp()
    expect(wrapper.find('.app-header').exists()).toBe(true)

    await useMouse().connect()
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('controller'))
    expect(wrapper.find('.app-header').exists()).toBe(true)

    await router.push('/connection')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('connection')
    expect(wrapper.find('.app-header').exists()).toBe(true)
    expect(wrapper.find('.app-main').exists()).toBe(true)
  })

  it('shows the footer below the main area except on the controller page', async () => {
    const { router, wrapper } = await mountApp()
    const followsMain = (): boolean => wrapper.get('.app-main').element.nextElementSibling === wrapper.find('.app-footer').element

    expect(router.currentRoute.value.name).toBe('connect')
    expect(followsMain()).toBe(true)

    await useMouse().connect()
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('controller'))
    expect(wrapper.find('.app-footer').exists()).toBe(false)

    await router.push('/connection')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('connection')
    expect(followsMain()).toBe(true)

    await router.push('/info')
    await flushPromises()
    expect(router.currentRoute.value.name).toBe('info')
    expect(followsMain()).toBe(true)
  })

  it('lays the main area out as a flex column so a page can fill the height', async () => {
    const { wrapper } = await mountApp()

    expect(wrapper.get('.app-main').classes()).toEqual(expect.arrayContaining(['flex', 'flex-col']))
  })

  it('moves to the controller when the connection becomes connected', async () => {
    const { router } = await mountApp()

    await useMouse().connect()

    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('controller'))
  })

  it('moves back to connect when the connection becomes idle', async () => {
    const { router } = await mountApp()
    await useMouse().connect()
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('controller'))

    useMouse().disconnect()

    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('connect'))
  })
})
