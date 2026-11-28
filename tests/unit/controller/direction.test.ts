import { describe, expect, it } from 'vitest'
import { DIRECTION } from '@/ble/mouse-protocol'
import { combineSources, pressDirection, releaseDirection, resolveDirection } from '@/controller/direction'

describe('resolveDirection', () => {
  it('maps no held input to stop', () => {
    expect(resolveDirection([])).toBe(DIRECTION.stop)
  })

  it('maps each of the 4 directions to its bit', () => {
    expect(resolveDirection(['forward'])).toBe(DIRECTION.forward)
    expect(resolveDirection(['back'])).toBe(DIRECTION.back)
    expect(resolveDirection(['left'])).toBe(DIRECTION.left)
    expect(resolveDirection(['right'])).toBe(DIRECTION.right)
  })

  it('drives only the most recently pressed of two held directions', () => {
    expect(resolveDirection(['forward', 'left'])).toBe(DIRECTION.left)
    expect(resolveDirection(['left', 'forward'])).toBe(DIRECTION.forward)
  })

  it('keeps the latest press when opposites are held', () => {
    expect(resolveDirection(['forward', 'back'])).toBe(DIRECTION.back)
    expect(resolveDirection(['right', 'left'])).toBe(DIRECTION.left)
  })

  it('falls back to the older direction when the newest is released', () => {
    const held = releaseDirection(pressDirection(['forward'], 'right'), 'right')
    expect(resolveDirection(held)).toBe(DIRECTION.forward)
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

describe('combineSources', () => {
  it('returns stop when neither source is held', () => {
    expect(combineSources(DIRECTION.stop, DIRECTION.stop, 'pad')).toBe(DIRECTION.stop)
  })

  it('uses the only held source', () => {
    expect(combineSources(DIRECTION.forward, DIRECTION.stop, 'keyboard')).toBe(DIRECTION.forward)
    expect(combineSources(DIRECTION.stop, DIRECTION.left, 'pad')).toBe(DIRECTION.left)
  })

  it('lets the newest source win when both are held', () => {
    expect(combineSources(DIRECTION.forward, DIRECTION.left, 'keyboard')).toBe(DIRECTION.left)
    expect(combineSources(DIRECTION.forward, DIRECTION.left, 'pad')).toBe(DIRECTION.forward)
  })
})
