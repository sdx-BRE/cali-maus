import { describe, expect, it } from 'vitest'
import {
  isBoolean,
  isControllerSettings,
  isExtraByte,
  isIntervalMs,
  isSpeed,
  isWriteMode,
} from '@/settings/controller-settings-guards'

const valid = {
  speed: 12,
  intervalMs: 100,
  extraByte: 0,
  writeMode: 'without-response',
  diagonals: true,
  debug: false,
}

describe('field guards', () => {
  it('accepts speed only as an integer from 0 to 32', () => {
    expect([0, 12, 32].every(isSpeed)).toBe(true)
    expect([-1, 33, 1.5, Number.NaN, '5', undefined].some(isSpeed)).toBe(false)
  })

  it('accepts intervalMs only as a finite number from 0 to 2000', () => {
    expect([0, 100.5, 2000].every(isIntervalMs)).toBe(true)
    expect([-1, 2001, Number.NaN, Infinity, '5', undefined].some(isIntervalMs)).toBe(false)
  })

  it('accepts extraByte only as an integer from 0 to 255', () => {
    expect([0, 128, 255].every(isExtraByte)).toBe(true)
    expect([-1, 256, 0.5, Number.NaN, '1', undefined].some(isExtraByte)).toBe(false)
  })

  it('accepts the two write modes and nothing else', () => {
    expect(isWriteMode('with-response')).toBe(true)
    expect(isWriteMode('without-response')).toBe(true)
    expect(['other', 1, undefined].some(isWriteMode)).toBe(false)
  })

  it('accepts booleans only', () => {
    expect(isBoolean(true) && isBoolean(false)).toBe(true)
    expect([0, 'true', undefined].some(isBoolean)).toBe(false)
  })
})

describe('isControllerSettings', () => {
  it('accepts a complete valid object', () => {
    expect(isControllerSettings(valid)).toBe(true)
    expect(isControllerSettings({ ...valid, writeMode: 'with-response', debug: true })).toBe(true)
  })

  it('rejects a partial object', () => {
    const { speed: _speed, ...partial } = valid
    expect(isControllerSettings(partial)).toBe(false)
    expect(isControllerSettings({})).toBe(false)
  })

  it('rejects an object with one invalid field', () => {
    expect(isControllerSettings({ ...valid, speed: 33 })).toBe(false)
    expect(isControllerSettings({ ...valid, intervalMs: -1 })).toBe(false)
    expect(isControllerSettings({ ...valid, extraByte: 256 })).toBe(false)
    expect(isControllerSettings({ ...valid, writeMode: 'x' })).toBe(false)
    expect(isControllerSettings({ ...valid, diagonals: 1 })).toBe(false)
    expect(isControllerSettings({ ...valid, debug: 'no' })).toBe(false)
  })

  it('rejects values that are not records', () => {
    expect([null, undefined, 5, 'text'].some(isControllerSettings)).toBe(false)
  })
})
