import type { Option } from '@cat-racer/shared'
import { none, some } from '@cat-racer/shared'
import { DIRECTION } from '../ble/mouse-protocol'

const HELD_BITS = {
  forward: DIRECTION.forward,
  back: DIRECTION.back,
  left: DIRECTION.left,
  right: DIRECTION.right,
} as const

export type HeldDirection = keyof typeof HELD_BITS

// Radius (CSS px) of the stop circle in the pad centre: a finger inside it drives nothing.
export const PAD_STOP_RADIUS = 16

// The Pad-Sektor of a finger offset from the pad centre (screen coordinates, dy < 0 is up).
// The larger axis decides; on an exact diagonal the vertical direction wins.
export function padSector(dx: number, dy: number): Option<HeldDirection> {
  if (Math.hypot(dx, dy) < PAD_STOP_RADIUS)
    return none()
  if (Math.abs(dy) >= Math.abs(dx))
    return some(dy < 0 ? 'forward' : 'back')
  return some(dx < 0 ? 'left' : 'right')
}

// Held directions, oldest press first, without duplicates.
export function pressDirection(held: readonly HeldDirection[], direction: HeldDirection): readonly HeldDirection[] {
  return held.includes(direction) ? held : [...held, direction]
}

export function releaseDirection(held: readonly HeldDirection[], direction: HeldDirection): readonly HeldDirection[] {
  return held.filter(item => item !== direction)
}

// Only the most recently pressed held direction drives; nothing is combined.
export function resolveDirection(held: readonly HeldDirection[]): number {
  return held.reduce<number>((_, direction) => HELD_BITS[direction], DIRECTION.stop)
}

export type DirectionSource = 'pad' | 'keyboard'

// Pad and keyboard bits as one direction: the only held source, else the source pressed most recently.
export function combineSources(pad: number, keyboard: number, newest: DirectionSource): number {
  if (pad === DIRECTION.stop)
    return keyboard
  if (keyboard === DIRECTION.stop)
    return pad
  return newest === 'pad' ? pad : keyboard
}
