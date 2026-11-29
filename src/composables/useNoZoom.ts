import { none, wrapOption } from '@cat-racer/shared'
import { onScopeDispose } from 'vue'

// Two taps closer than this count as a double tap, which zooms on iOS Safari.
export const DOUBLE_TAP_MS = 350

const NO_ZOOM_VIEWPORT = 'maximum-scale=1, user-scalable=no'

// Blocks page zoom while the calling component (or effect scope) lives: fast taps on the pad
// would otherwise double-tap or pinch the page bigger, and every later tap would miss the pad.
// Each layer covers a browser the others miss; all of them are undone on dispose.
export function useNoZoom(): void {
  const document = globalThis.document
  const root = document.documentElement

  // Android Chrome honours the viewport; setting it also resets a zoom from an earlier page.
  const viewport = wrapOption(document.querySelector('meta[name="viewport"]'))
  const viewportContent = viewport.exist ? wrapOption(viewport.value.getAttribute('content')) : none()
  if (viewport.exist)
    viewport.value.setAttribute('content', viewportContent.exist ? `${viewportContent.value}, ${NO_ZOOM_VIEWPORT}` : NO_ZOOM_VIEWPORT)

  // Pan stays allowed; pinch and double-tap zoom do not (Chrome, Firefox, iOS Safari 13+).
  const touchAction = root.style.touchAction
  root.style.touchAction = 'pan-x pan-y'

  // iOS Safari ignores both for pinch, and sometimes for double taps, so the touches are stopped too.
  // The pad reads pointer events, which a prevented touch event does not cancel.
  let lastTouchEnd = Number.NEGATIVE_INFINITY

  function onMultiTouch(event: TouchEvent): void {
    if (event.touches.length > 1)
      event.preventDefault()
  }

  function onTouchEnd(event: TouchEvent): void {
    if (event.timeStamp - lastTouchEnd < DOUBLE_TAP_MS)
      event.preventDefault()
    lastTouchEnd = event.timeStamp
  }

  function onGesture(event: Event): void {
    event.preventDefault()
  }

  const active = { passive: false }
  document.addEventListener('touchstart', onMultiTouch, active)
  document.addEventListener('touchmove', onMultiTouch, active)
  document.addEventListener('touchend', onTouchEnd, active)
  document.addEventListener('gesturestart', onGesture, active)

  onScopeDispose(() => {
    document.removeEventListener('touchstart', onMultiTouch)
    document.removeEventListener('touchmove', onMultiTouch)
    document.removeEventListener('touchend', onTouchEnd)
    document.removeEventListener('gesturestart', onGesture)
    root.style.touchAction = touchAction
    if (viewport.exist) {
      if (viewportContent.exist)
        viewport.value.setAttribute('content', viewportContent.value)
      else
        viewport.value.removeAttribute('content')
    }
  })
}
