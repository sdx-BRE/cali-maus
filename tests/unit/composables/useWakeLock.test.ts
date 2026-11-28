import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { useWakeLock } from '@/composables/useWakeLock'

interface FakeSentinel {
  released: boolean
  release: ReturnType<typeof vi.fn>
}

function makeSentinel(): FakeSentinel {
  const sentinel: FakeSentinel = {
    released: false,
    release: vi.fn(async () => {
      sentinel.released = true
    }),
  }
  return sentinel
}

function setVisibility(state: DocumentVisibilityState): void {
  Object.defineProperty(globalThis.document, 'visibilityState', { configurable: true, value: state })
}

async function flush(): Promise<void> {
  await Promise.resolve()
  await Promise.resolve()
  await Promise.resolve()
}

describe('useWakeLock', () => {
  let request: ReturnType<typeof vi.fn>
  let sentinels: FakeSentinel[]

  beforeEach(() => {
    sentinels = []
    request = vi.fn(async () => {
      const sentinel = makeSentinel()
      sentinels.push(sentinel)
      return sentinel
    })
    Object.defineProperty(globalThis.navigator, 'wakeLock', { configurable: true, value: { request } })
    setVisibility('visible')
  })

  afterEach(() => {
    Reflect.deleteProperty(globalThis.navigator, 'wakeLock')
    setVisibility('visible')
  })

  it('requests a screen lock on mount', async () => {
    const scope = effectScope()
    scope.run(() => useWakeLock())
    await flush()
    expect(request).toHaveBeenCalledExactlyOnceWith('screen')
    scope.stop()
  })

  it('requests again when the page becomes visible after the lock was released', async () => {
    const scope = effectScope()
    scope.run(() => useWakeLock())
    await flush()
    sentinels[0]!.released = true
    setVisibility('hidden')
    globalThis.document.dispatchEvent(new Event('visibilitychange'))
    await flush()
    expect(request).toHaveBeenCalledTimes(1)
    setVisibility('visible')
    globalThis.document.dispatchEvent(new Event('visibilitychange'))
    await flush()
    expect(request).toHaveBeenCalledTimes(2)
    scope.stop()
  })

  it('does not request again while the lock is still held', async () => {
    const scope = effectScope()
    scope.run(() => useWakeLock())
    await flush()
    globalThis.document.dispatchEvent(new Event('visibilitychange'))
    await flush()
    expect(request).toHaveBeenCalledTimes(1)
    scope.stop()
  })

  it('releases the lock and stops listening on dispose', async () => {
    const scope = effectScope()
    scope.run(() => useWakeLock())
    await flush()
    scope.stop()
    await flush()
    expect(sentinels[0]!.release).toHaveBeenCalledTimes(1)
    sentinels[0]!.released = true
    globalThis.document.dispatchEvent(new Event('visibilitychange'))
    await flush()
    expect(request).toHaveBeenCalledTimes(1)
  })

  it('releases a lock that resolves after dispose', async () => {
    const scope = effectScope()
    scope.run(() => useWakeLock())
    scope.stop()
    await flush()
    expect(sentinels[0]!.release).toHaveBeenCalledTimes(1)
  })

  it('does nothing without wakeLock in navigator', async () => {
    Reflect.deleteProperty(globalThis.navigator, 'wakeLock')
    const scope = effectScope()
    expect(() => scope.run(() => useWakeLock())).not.toThrow()
    globalThis.document.dispatchEvent(new Event('visibilitychange'))
    await flush()
    expect(request).not.toHaveBeenCalled()
    scope.stop()
  })

  it('ignores a rejected request', async () => {
    request.mockRejectedValueOnce(new Error('denied'))
    const scope = effectScope()
    scope.run(() => useWakeLock())
    await flush()
    expect(request).toHaveBeenCalledTimes(1)
    scope.stop()
    await flush()
    expect(sentinels).toHaveLength(0)
  })
})
