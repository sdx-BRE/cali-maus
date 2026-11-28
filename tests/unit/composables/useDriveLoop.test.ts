import type { ConnectionState } from '@/ble/mouse-connection'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, ref, shallowRef } from 'vue'
import { controllerSettingsDefaults } from '@/settings/controller-settings'

const hoisted = vi.hoisted(() => ({ fake: {} }))

vi.mock('@/composables/useMouse', () => ({ useMouse: () => hoisted.fake }))

const { useDriveLoop } = await import('@/composables/useDriveLoop')

const DRIVE_FORWARD = [0x5A, 0x01, 12, 0, 13, 0xA5]
const STOP = [0x5A, 0x00, 12, 0, 12, 0xA5]

function setup(initial: ConnectionState = 'connected') {
  const state = shallowRef<ConnectionState>(initial)
  const settings = shallowRef(controllerSettingsDefaults())
  const sent: number[][] = []
  hoisted.fake = {
    state,
    settings,
    sendDrive: (bytes: Uint8Array) => sent.push([...bytes]),
  }
  const direction = ref(0)
  const scope = effectScope()
  scope.run(() => useDriveLoop({ direction: () => direction.value }))
  return { state, settings, sent, direction, scope }
}

describe('useDriveLoop', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('sends nothing while no direction is held', () => {
    const { sent } = setup()
    vi.advanceTimersByTime(1000)
    expect(sent).toEqual([])
  })

  it('sends at once on a change and repeats every interval', () => {
    const { sent, direction } = setup()
    direction.value = 1
    expect(sent).toEqual([DRIVE_FORWARD])
    vi.advanceTimersByTime(300)
    expect(sent).toHaveLength(4)
  })

  it('sends at once when the direction changes while held', () => {
    const { sent, direction } = setup()
    direction.value = 1
    direction.value = 5
    expect(sent).toHaveLength(2)
    expect(sent[1]?.[1]).toBe(5)
  })

  it('sends at once when the speed changes while held, not while released', () => {
    const { sent, settings, direction } = setup()
    settings.value = { ...settings.value, speed: 20 }
    expect(sent).toEqual([])
    direction.value = 1
    settings.value = { ...settings.value, speed: 30 }
    expect(sent).toHaveLength(2)
    expect(sent[1]?.[2]).toBe(30)
  })

  it('does not repeat with interval 0', () => {
    const { sent, settings, direction } = setup()
    settings.value = { ...settings.value, intervalMs: 0 }
    direction.value = 1
    vi.advanceTimersByTime(1000)
    expect(sent).toHaveLength(1)
  })

  it('uses a changed interval for the next repeats', () => {
    const { sent, settings, direction } = setup()
    direction.value = 1
    settings.value = { ...settings.value, intervalMs: 500 }
    sent.length = 0
    vi.advanceTimersByTime(1000)
    expect(sent).toHaveLength(2)
  })

  it('sends one stop on release and ends the repeat', () => {
    const { sent, direction } = setup()
    direction.value = 1
    direction.value = 0
    expect(sent.at(-1)).toEqual(STOP)
    const count = sent.length
    vi.advanceTimersByTime(1000)
    expect(sent).toHaveLength(count)
  })

  it('stops on window blur and stays stopped until the direction changes', () => {
    const { sent, direction } = setup()
    direction.value = 1
    globalThis.dispatchEvent(new Event('blur'))
    expect(sent.at(-1)).toEqual(STOP)
    const count = sent.length
    vi.advanceTimersByTime(1000)
    expect(sent).toHaveLength(count)
    direction.value = 0
    expect(sent).toHaveLength(count)
    direction.value = 1
    expect(sent.at(-1)).toEqual(DRIVE_FORWARD)
  })

  it('stops when the tab becomes hidden, not when it becomes visible', () => {
    const { sent, direction } = setup()
    direction.value = 1
    const visibility = vi.spyOn(globalThis.document, 'visibilityState', 'get')
    visibility.mockReturnValue('visible')
    globalThis.document.dispatchEvent(new Event('visibilitychange'))
    expect(sent).toHaveLength(1)
    visibility.mockReturnValue('hidden')
    globalThis.document.dispatchEvent(new Event('visibilitychange'))
    expect(sent.at(-1)).toEqual(STOP)
    vi.advanceTimersByTime(1000)
    expect(sent).toHaveLength(2)
  })

  it('stops with one frame on unmount and removes its listeners', () => {
    const { sent, direction, scope } = setup()
    direction.value = 1
    scope.stop()
    expect(sent.at(-1)).toEqual(STOP)
    const count = sent.length
    vi.advanceTimersByTime(1000)
    globalThis.dispatchEvent(new Event('blur'))
    direction.value = 5
    expect(sent).toHaveLength(count)
  })

  it('ends the repeat without a frame when the connection is lost, and does not resume by itself', () => {
    const { sent, state, direction } = setup()
    direction.value = 1
    state.value = 'reconnecting'
    const count = sent.length
    vi.advanceTimersByTime(1000)
    state.value = 'connected'
    vi.advanceTimersByTime(1000)
    expect(sent).toHaveLength(count)
    direction.value = 0
    direction.value = 1
    expect(sent).toHaveLength(count + 1)
  })

  it('sends nothing on blur or unmount when not connected', () => {
    const { sent, scope } = setup('idle')
    globalThis.dispatchEvent(new Event('blur'))
    scope.stop()
    expect(sent).toEqual([])
  })

  it('drives at once when it starts with a direction held while connected', () => {
    const state = shallowRef<ConnectionState>('connected')
    const sent: number[][] = []
    hoisted.fake = { state, settings: shallowRef(controllerSettingsDefaults()), sendDrive: (b: Uint8Array) => sent.push([...b]) }
    const scope = effectScope()
    scope.run(() => useDriveLoop({ direction: () => 1 }))
    expect(sent).toEqual([DRIVE_FORWARD])
    scope.stop()
  })
})
