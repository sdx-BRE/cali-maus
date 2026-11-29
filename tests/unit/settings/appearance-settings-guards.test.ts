import { describe, expect, it } from 'vitest'
import {
  isAppearanceMode,
  isAppearanceSettings,
  isPadLayout,
  isPaletteId,
} from '@/settings/appearance-settings-guards'

const valid = { mode: 'dark', palette: 'siam', padLayout: 'paw' }

describe('field guards', () => {
  it('accepts the three modes and nothing else', () => {
    expect(['light', 'dark', 'system'].every(isAppearanceMode)).toBe(true)
    expect(['Dark', 'auto', 1, undefined].some(isAppearanceMode)).toBe(false)
  })

  it('accepts the four palette ids and nothing else', () => {
    expect(['katzenminze', 'wollknaeuel', 'siam', 'tigerkatze'].every(isPaletteId)).toBe(true)
    expect(['blue', 'SIAM', 0, undefined].some(isPaletteId)).toBe(false)
  })
})

describe('isPadLayout', () => {
  it('accepts cross and paw and nothing else', () => {
    expect(['cross', 'paw'].every(isPadLayout)).toBe(true)
    expect(['Paw', 'grid', 1, undefined].some(isPadLayout)).toBe(false)
  })
})

describe('isAppearanceSettings', () => {
  it('accepts a complete valid object', () => {
    expect(isAppearanceSettings(valid)).toBe(true)
  })

  it('rejects a partial object', () => {
    expect(isAppearanceSettings({ mode: 'dark' })).toBe(false)
    expect(isAppearanceSettings({})).toBe(false)
  })

  it('rejects an object with one invalid field', () => {
    expect(isAppearanceSettings({ ...valid, mode: 'auto' })).toBe(false)
    expect(isAppearanceSettings({ ...valid, palette: 'red' })).toBe(false)
    expect(isAppearanceSettings({ ...valid, padLayout: 'grid' })).toBe(false)
    expect(isAppearanceSettings({ mode: 'dark', palette: 'siam' })).toBe(false)
  })

  it('rejects values that are not records', () => {
    expect([null, undefined, 5, 'text'].some(isAppearanceSettings)).toBe(false)
  })
})
