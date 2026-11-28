import type { Option } from '@cat-racer/shared'
import { none, some, tryAsync } from '@cat-racer/shared'
import { onScopeDispose } from 'vue'

// Keeps the screen awake while the calling component (or effect scope) lives.
// Without Screen Wake Lock support, or when a request is rejected, it does nothing.
export function useWakeLock(): void {
  let sentinel: Option<WakeLockSentinel> = none()
  let disposed = false
  let requesting = false

  async function request(): Promise<void> {
    const wakeLock = 'wakeLock' in globalThis.navigator ? some(globalThis.navigator.wakeLock) : none()
    if (disposed || requesting || !wakeLock.exist || (sentinel.exist && !sentinel.value.released))
      return
    requesting = true
    const result = await tryAsync(async () => wakeLock.value.request('screen'))
    requesting = false
    if (!result.exist)
      return
    if (disposed) {
      await tryAsync(async () => result.value.release())
      return
    }
    sentinel = some(result.value)
  }

  function onVisibilityChange(): void {
    if (globalThis.document.visibilityState === 'visible')
      void request()
  }

  globalThis.document.addEventListener('visibilitychange', onVisibilityChange)
  void request()

  onScopeDispose(() => {
    disposed = true
    globalThis.document.removeEventListener('visibilitychange', onVisibilityChange)
    if (sentinel.exist) {
      const held = sentinel.value
      sentinel = none()
      void tryAsync(async () => held.release())
    }
  })
}
