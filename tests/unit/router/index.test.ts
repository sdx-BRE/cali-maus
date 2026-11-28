import type { MouseBluetooth, MouseCharacteristic, MouseGatt } from '@/ble/mouse-connection'
import { none, some } from '@cat-racer/shared'
import { beforeEach, describe, expect, it } from 'vitest'
import { createMemoryHistory } from 'vue-router'
import { resetMouseForTesting, useMouse } from '@/composables/useMouse'
import router, { createAppRouter, guardTarget } from '@/router'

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

describe('guardTarget', () => {
  it('sends every page but connect to connect while idle', () => {
    expect(guardTarget('controller', 'idle')).toEqual(some('connect'))
    expect(guardTarget('connection', 'idle')).toEqual(some('connect'))
    expect(guardTarget(undefined, 'idle')).toEqual(some('connect'))
  })

  it('lets connect stay while idle or connecting', () => {
    expect(guardTarget('connect', 'idle')).toEqual(none())
    expect(guardTarget('connect', 'connecting')).toEqual(none())
  })

  it('sends connect to controller while connected or reconnecting', () => {
    expect(guardTarget('connect', 'connected')).toEqual(some('controller'))
    expect(guardTarget('connect', 'reconnecting')).toEqual(some('controller'))
  })

  it('lets other pages stay once the connection is not idle', () => {
    expect(guardTarget('controller', 'connecting')).toEqual(none())
    expect(guardTarget('connection', 'connected')).toEqual(none())
  })

  it('lets info open in every connection state', () => {
    for (const state of ['idle', 'connecting', 'connected', 'reconnecting'] as const)
      expect(guardTarget('info', state)).toEqual(none())
  })
})

describe('router', () => {
  beforeEach(() => {
    resetMouseForTesting(some({ bluetooth: some(connectableBluetooth()) }))
  })

  it('has the four named routes', () => {
    expect(router.getRoutes().map(route => [route.name, route.path])).toEqual([
      ['connect', '/'],
      ['controller', '/controller'],
      ['connection', '/connection'],
      ['info', '/info'],
    ])
  })

  it('redirects to connect while idle', async () => {
    const testRouter = createAppRouter(createMemoryHistory())
    await testRouter.push('/controller')
    expect(testRouter.currentRoute.value.name).toBe('connect')
  })

  it('redirects connect to controller while connected', async () => {
    const mouse = useMouse()
    await mouse.connect()
    const testRouter = createAppRouter(createMemoryHistory())
    await testRouter.push('/')
    expect(testRouter.currentRoute.value.name).toBe('controller')
    await testRouter.push('/connection')
    expect(testRouter.currentRoute.value.name).toBe('connection')
  })
})
