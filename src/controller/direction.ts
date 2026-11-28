import { DIRECTION } from '../ble/mouse-protocol'

const HELD_BITS = {
  forward: DIRECTION.forward,
  back: DIRECTION.back,
  left: DIRECTION.left,
  right: DIRECTION.right,
} as const

export type HeldDirection = keyof typeof HELD_BITS

// Held directions, oldest press first, without duplicates.
export function pressDirection(held: readonly HeldDirection[], direction: HeldDirection): readonly HeldDirection[] {
  return held.includes(direction) ? held : [...held, direction]
}

export function releaseDirection(held: readonly HeldDirection[], direction: HeldDirection): readonly HeldDirection[] {
  return held.filter(item => item !== direction)
}

// Only the most recently pressed held direction drives; nothing is combined.
export function resolveDirection(held: readonly HeldDirection[]): number {
  const newest = held.at(-1)
  return newest === undefined ? DIRECTION.stop : HELD_BITS[newest]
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
