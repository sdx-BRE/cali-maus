import type { Option } from '@cat-racer/shared'
import { none, some } from '@cat-racer/shared'
import { onScopeDispose, watch } from 'vue'
import { buildDriveFrame, buildStopFrame } from '@/ble/mouse-protocol'
import { useMouse } from '@/composables/useMouse'

export interface DriveLoopInput {
  // Direction bits of the held inputs (0 = nothing held); read on every change, so it may be a ref getter.
  direction: () => number
}

// Sends drive frames while a direction is held and a stop frame as soon as driving must end.
// Call it inside a component setup or an effect scope: leaving that scope stops the loop.
export function useDriveLoop(input: DriveLoopInput): void {
  const mouse = useMouse()
  let timer: Option<ReturnType<typeof setInterval>> = none()
  let driving = false
  // After blur, hidden tab or lost connection the held direction stays ignored until it changes.
  let suspended = false

  const connected = (): boolean => mouse.state.value === 'connected'

  function clearTimer(): void {
    if (timer.exist)
      clearInterval(timer.value)
    timer = none()
  }

  function sendDrive(): void {
    const { speed, extraByte } = mouse.settings.value
    mouse.sendDrive(buildDriveFrame({ direction: input.direction(), speed: some(speed), extraByte: some(extraByte) }))
  }

  function sendStop(): void {
    const { speed, extraByte } = mouse.settings.value
    mouse.sendDrive(buildStopFrame(some(speed), some(extraByte)))
  }

  function reconcile(): void {
    clearTimer()
    if (!connected()) {
      driving = false
      return
    }
    if (suspended || input.direction() === 0) {
      if (driving)
        sendStop()
      driving = false
      return
    }
    driving = true
    sendDrive()
    const { intervalMs } = mouse.settings.value
    if (intervalMs > 0)
      timer = some(setInterval(sendDrive, intervalMs))
  }

  function halt(): void {
    suspended = true
    clearTimer()
    if (connected())
      sendStop()
    driving = false
  }

  const stopDirection = watch(input.direction, () => {
    suspended = false
    reconcile()
  }, { flush: 'sync' })
  const stopRest = watch(
    () => [mouse.settings.value.speed, mouse.settings.value.intervalMs, mouse.settings.value.extraByte] as const,
    reconcile,
    { flush: 'sync' },
  )
  const stopState = watch(connected, (isConnected) => {
    if (!isConnected)
      suspended = true
    reconcile()
  }, { flush: 'sync' })

  const onVisibility = (): void => {
    if (globalThis.document.visibilityState === 'hidden')
      halt()
  }
  globalThis.addEventListener('blur', halt)
  globalThis.document.addEventListener('visibilitychange', onVisibility)

  onScopeDispose(() => {
    stopDirection()
    stopRest()
    stopState()
    globalThis.removeEventListener('blur', halt)
    globalThis.document.removeEventListener('visibilitychange', onVisibility)
    halt()
  })

  reconcile()
}
