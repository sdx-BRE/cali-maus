import { describe, expect, it } from 'vitest'
import { DIRECTION } from '@/ble/mouse-protocol'
import { combineDirections, combineSources, pressDirection, releaseDirection, resolveDirection } from '@/controller/direction'

describe('resolveDirection with diagonals on', () => {
  it('maps no held input to stop', () => {
    expect(resolveDirection([], true)).toBe(DIRECTION.stop)
  })

  it('maps each of the 8 directions to its bits', () => {
    expect(resolveDirection(['forward'], true)).toBe(DIRECTION.forward)
    expect(resolveDirection(['forwardRight'], true)).toBe(DIRECTION.forwardRight)
    expect(resolveDirection(['right'], true)).toBe(DIRECTION.right)
    expect(resolveDirection(['backRight'], true)).toBe(DIRECTION.backRight)
    expect(resolveDirection(['back'], true)).toBe(DIRECTION.back)
    expect(resolveDirection(['backLeft'], true)).toBe(DIRECTION.backLeft)
    expect(resolveDirection(['left'], true)).toBe(DIRECTION.left)
    expect(resolveDirection(['forwardLeft'], true)).toBe(DIRECTION.forwardLeft)
  })

  it('combines held basic directions into a diagonal', () => {
    expect(resolveDirection(['forward', 'left'], true)).toBe(5)
    expect(resolveDirection(['left', 'forward'], true)).toBe(5)
    expect(resolveDirection(['back', 'right'], true)).toBe(10)
  })

  it('cancels opposite bits held together', () => {
    expect(resolveDirection(['forward', 'back'], true)).toBe(DIRECTION.stop)
    expect(resolveDirection(['left', 'right'], true)).toBe(DIRECTION.stop)
  })

  it('keeps the other axis when one axis cancels', () => {
    expect(resolveDirection(['forward', 'back', 'left'], true)).toBe(DIRECTION.left)
    expect(resolveDirection(['forwardLeft', 'back'], true)).toBe(DIRECTION.left)
    expect(resolveDirection(['forwardRight', 'left', 'right'], true)).toBe(DIRECTION.forward)
  })
})

describe('resolveDirection with diagonals off', () => {
  it('maps no held input to stop', () => {
    expect(resolveDirection([], false)).toBe(DIRECTION.stop)
  })

  it('drives only the most recently pressed basic direction', () => {
    expect(resolveDirection(['forward', 'left'], false)).toBe(DIRECTION.left)
    expect(resolveDirection(['left', 'forward'], false)).toBe(DIRECTION.forward)
  })

  it('keeps the latest press when opposites are held', () => {
    expect(resolveDirection(['forward', 'back'], false)).toBe(DIRECTION.back)
    expect(resolveDirection(['left', 'right'], false)).toBe(DIRECTION.right)
  })

  it('ignores held diagonals', () => {
    expect(resolveDirection(['forwardLeft'], false)).toBe(DIRECTION.stop)
    expect(resolveDirection(['forward', 'forwardLeft'], false)).toBe(DIRECTION.forward)
  })
})

describe('pressDirection and releaseDirection', () => {
  it('appends a new press after the older ones', () => {
    expect(pressDirection(['forward'], 'left')).toEqual(['forward', 'left'])
  })

  it('does not duplicate a direction that is already held', () => {
    const held = ['forward', 'left'] as const
    expect(pressDirection(held, 'forward')).toEqual(['forward', 'left'])
  })

  it('removes a released direction and keeps the order of the rest', () => {
    expect(releaseDirection(['forward', 'left', 'back'], 'left')).toEqual(['forward', 'back'])
  })

  it('ignores a release of a direction that is not held', () => {
    expect(releaseDirection(['forward'], 'right')).toEqual(['forward'])
  })
})

describe('combineDirections', () => {
  it('returns stop without sources', () => {
    expect(combineDirections()).toBe(DIRECTION.stop)
    expect(combineDirections(0, 0)).toBe(DIRECTION.stop)
  })

  it('oRs the bits of different sources', () => {
    expect(combineDirections(DIRECTION.forward, DIRECTION.left)).toBe(DIRECTION.forwardLeft)
    expect(combineDirections(DIRECTION.forwardLeft, DIRECTION.stop)).toBe(DIRECTION.forwardLeft)
  })

  it('cancels opposites across sources', () => {
    expect(combineDirections(DIRECTION.forward, DIRECTION.back)).toBe(DIRECTION.stop)
    expect(combineDirections(DIRECTION.left, DIRECTION.right)).toBe(DIRECTION.stop)
    expect(combineDirections(DIRECTION.forwardLeft, DIRECTION.right)).toBe(DIRECTION.forward)
  })
})

describe('combineSources', () => {
  it('combines both sources with diagonals on', () => {
    expect(combineSources(DIRECTION.forward, DIRECTION.left, 'pad', true)).toBe(DIRECTION.forwardLeft)
  })

  it('uses the only held source with diagonals off', () => {
    expect(combineSources(DIRECTION.forward, DIRECTION.stop, 'keyboard', false)).toBe(DIRECTION.forward)
    expect(combineSources(DIRECTION.stop, DIRECTION.left, 'pad', false)).toBe(DIRECTION.left)
  })

  it('lets the newest source win with diagonals off', () => {
    expect(combineSources(DIRECTION.forward, DIRECTION.left, 'keyboard', false)).toBe(DIRECTION.left)
    expect(combineSources(DIRECTION.forward, DIRECTION.left, 'pad', false)).toBe(DIRECTION.forward)
  })
})
