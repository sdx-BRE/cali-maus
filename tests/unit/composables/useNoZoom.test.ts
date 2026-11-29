import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { effectScope } from 'vue'
import { DOUBLE_TAP_MS, useNoZoom } from '@/composables/useNoZoom'

const VIEWPORT = 'width=device-width, initial-scale=1.0'

interface TouchInit {
  touches: number
  timeStamp: number
}

// jsdom builds no real touch lists, so the event carries only what the composable reads.
function touch(type: string, init: TouchInit): Event {
  const event = new Event(type, { cancelable: true })
  Object.defineProperty(event, 'touches', { value: { length: init.touches } })
  Object.defineProperty(event, 'timeStamp', { value: init.timeStamp })
  globalThis.document.dispatchEvent(event)
  return event
}

function viewportContent(): string | null {
  return globalThis.document.querySelector('meta[name="viewport"]')?.getAttribute('content') ?? null
}

function run(): () => void {
  const scope = effectScope()
  scope.run(() => useNoZoom())
  return () => scope.stop()
}

describe('useNoZoom', () => {
  beforeEach(() => {
    const meta = globalThis.document.createElement('meta')
    meta.name = 'viewport'
    meta.content = VIEWPORT
    globalThis.document.head.append(meta)
  })

  afterEach(() => {
    globalThis.document.head.innerHTML = ''
    globalThis.document.documentElement.style.touchAction = ''
  })

  it('locks the viewport scale and restores it on dispose', () => {
    const stop = run()
    expect(viewportContent()).toBe(`${VIEWPORT}, maximum-scale=1, user-scalable=no`)
    stop()
    expect(viewportContent()).toBe(VIEWPORT)
  })

  it('locks a viewport without content and removes it again', () => {
    globalThis.document.querySelector('meta[name="viewport"]')?.removeAttribute('content')
    const stop = run()
    expect(viewportContent()).toBe('maximum-scale=1, user-scalable=no')
    stop()
    expect(viewportContent()).toBeNull()
  })

  it('works without a viewport tag', () => {
    globalThis.document.head.innerHTML = ''
    const stop = run()
    expect(globalThis.document.documentElement.style.touchAction).toBe('pan-x pan-y')
    stop()
  })

  it('allows only panning on the page while active', () => {
    globalThis.document.documentElement.style.touchAction = 'auto'
    const stop = run()
    expect(globalThis.document.documentElement.style.touchAction).toBe('pan-x pan-y')
    stop()
    expect(globalThis.document.documentElement.style.touchAction).toBe('auto')
  })

  it('stops a second tap that comes fast enough to zoom', () => {
    const stop = run()
    expect(touch('touchend', { touches: 0, timeStamp: 1000 }).defaultPrevented).toBe(false)
    expect(touch('touchend', { touches: 0, timeStamp: 1000 + DOUBLE_TAP_MS - 1 }).defaultPrevented).toBe(true)
    expect(touch('touchend', { touches: 0, timeStamp: 1000 + DOUBLE_TAP_MS * 3 }).defaultPrevented).toBe(false)
    stop()
  })

  it('stops pinches but not single fingers', () => {
    const stop = run()
    expect(touch('touchstart', { touches: 1, timeStamp: 0 }).defaultPrevented).toBe(false)
    expect(touch('touchstart', { touches: 2, timeStamp: 0 }).defaultPrevented).toBe(true)
    expect(touch('touchmove', { touches: 2, timeStamp: 0 }).defaultPrevented).toBe(true)
    expect(touch('gesturestart', { touches: 2, timeStamp: 0 }).defaultPrevented).toBe(true)
    stop()
  })

  it('lets every touch through after dispose', () => {
    run()()
    expect(touch('touchstart', { touches: 2, timeStamp: 0 }).defaultPrevented).toBe(false)
    expect(touch('gesturestart', { touches: 2, timeStamp: 0 }).defaultPrevented).toBe(false)
    touch('touchend', { touches: 0, timeStamp: 0 })
    expect(touch('touchend', { touches: 0, timeStamp: 1 }).defaultPrevented).toBe(false)
  })
})
