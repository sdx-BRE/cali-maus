import { DIRECTION } from '../ble/mouse-protocol'

const HELD_BITS = {
  forward: DIRECTION.forward,
  back: DIRECTION.back,
  left: DIRECTION.left,
  right: DIRECTION.right,
  forwardLeft: DIRECTION.forwardLeft,
  forwardRight: DIRECTION.forwardRight,
  backLeft: DIRECTION.backLeft,
  backRight: DIRECTION.backRight,
} as const

export type HeldDirection = keyof typeof HELD_BITS

const BASIC_DIRECTIONS: readonly HeldDirection[] = ['forward', 'back', 'left', 'right']

// Held directions, oldest press first, without duplicates.
export function pressDirection(held: readonly HeldDirection[], direction: HeldDirection): readonly HeldDirection[] {
  return held.includes(direction) ? held : [...held, direction]
}

export function releaseDirection(held: readonly HeldDirection[], direction: HeldDirection): readonly HeldDirection[] {
  return held.filter(item => item !== direction)
}

// Opposite bits held together cancel each other: forward+back and left+right.
function cancelOpposites(mask: number): number {
  let result = mask
  if ((result & DIRECTION.forward) !== 0 && (result & DIRECTION.back) !== 0)
    result &= ~(DIRECTION.forward | DIRECTION.back)
  if ((result & DIRECTION.left) !== 0 && (result & DIRECTION.right) !== 0)
    result &= ~(DIRECTION.left | DIRECTION.right)
  return result
}

// Diagonals off: only the most recently pressed basic direction drives; diagonals never drive.
function latestBasicBit(held: readonly HeldDirection[]): number {
  for (const direction of [...held].reverse()) {
    if (BASIC_DIRECTIONS.includes(direction))
      return HELD_BITS[direction]
  }
  return DIRECTION.stop
}

// Direction bits for the held inputs: the OR of all held bits, opposites cancelled.
export function resolveDirection(held: readonly HeldDirection[], diagonals: boolean): number {
  if (!diagonals)
    return latestBasicBit(held)
  return cancelOpposites(held.reduce((mask, direction) => mask | HELD_BITS[direction], 0))
}

// Merges direction bits of several sources (pad, keyboard): the OR of all bits, opposites cancelled.
export function combineDirections(...masks: readonly number[]): number {
  return cancelOpposites(masks.reduce((mask, next) => mask | next, DIRECTION.stop))
}

export type DirectionSource = 'pad' | 'keyboard'

// Pad and keyboard bits as one held direction. With diagonals off, two sources held at once
// never add up: the source pressed most recently wins.
export function combineSources(pad: number, keyboard: number, newest: DirectionSource, diagonals: boolean): number {
  if (diagonals || pad === DIRECTION.stop || keyboard === DIRECTION.stop)
    return combineDirections(pad, keyboard)
  return newest === 'pad' ? pad : keyboard
}
