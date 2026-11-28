import type { SettingsStorage } from '@/settings/controller-settings'
import { none, some } from '@cat-racer/shared'
import { describe, expect, it } from 'vitest'
import {
  APPEARANCE_SETTINGS_KEY,
  appearanceSettingsDefaults,
  loadAppearanceSettings,
  saveAppearanceSettings,
} from '@/settings/appearance-settings'

function memoryStorage(initial?: string): SettingsStorage & { items: Map<string, string> } {
  const items = new Map<string, string>()
  if (initial !== undefined)
    items.set(APPEARANCE_SETTINGS_KEY, initial)
  return {
    items,
    getItem: key => items.get(key) ?? null,
    setItem: (key, value) => {
      items.set(key, value)
    },
    removeItem: (key) => {
      items.delete(key)
    },
  }
}

const throwingStorage: SettingsStorage = {
  getItem: () => {
    throw new Error('denied')
  },
  setItem: () => {
    throw new Error('denied')
  },
  removeItem: () => {
    throw new Error('denied')
  },
}

const defaults = appearanceSettingsDefaults()

describe('appearance settings defaults', () => {
  it('are mode system, palette katzenminze and pad layout cross', () => {
    expect(defaults).toEqual({ mode: 'system', palette: 'katzenminze', padLayout: 'cross' })
  })

  it('returns a fresh object on every call', () => {
    const first = appearanceSettingsDefaults()
    first.mode = 'dark'
    expect(appearanceSettingsDefaults().mode).toBe('system')
  })
})

describe('loadAppearanceSettings', () => {
  it('gives the defaults when nothing is stored', () => {
    expect(loadAppearanceSettings(some(memoryStorage()))).toEqual(defaults)
  })

  it('gives the defaults when storage is unavailable', () => {
    expect(loadAppearanceSettings(none())).toEqual(defaults)
  })

  it('gives the defaults when reading throws', () => {
    expect(loadAppearanceSettings(some(throwingStorage))).toEqual(defaults)
  })

  it('gives the defaults for corrupt JSON', () => {
    expect(loadAppearanceSettings(some(memoryStorage('{not json')))).toEqual(defaults)
  })

  it('gives the defaults for JSON that is not an object', () => {
    for (const text of ['[]', '5', '"dark"', 'null'])
      expect(loadAppearanceSettings(some(memoryStorage(text)))).toEqual(defaults)
  })

  it('reads a valid stored object', () => {
    const stored = { mode: 'dark', palette: 'siam', padLayout: 'paw' }
    expect(loadAppearanceSettings(some(memoryStorage(JSON.stringify(stored))))).toEqual(stored)
  })

  it('falls back per field and keeps the valid fields', () => {
    const partial = { mode: 'auto', palette: 'tigerkatze' }
    expect(loadAppearanceSettings(some(memoryStorage(JSON.stringify(partial))))).toEqual({
      ...defaults,
      palette: 'tigerkatze',
    })
  })

  it('falls back to cross for a missing padLayout and keeps the other fields', () => {
    const stored = { mode: 'dark', palette: 'siam' }
    expect(loadAppearanceSettings(some(memoryStorage(JSON.stringify(stored))))).toEqual({ ...stored, padLayout: 'cross' })
  })

  it('falls back to cross for an invalid padLayout and keeps the other fields', () => {
    const stored = { mode: 'dark', palette: 'siam', padLayout: 'grid' }
    expect(loadAppearanceSettings(some(memoryStorage(JSON.stringify(stored))))).toEqual({ ...stored, padLayout: 'cross' })
  })

  it('falls back when a field is missing', () => {
    expect(loadAppearanceSettings(some(memoryStorage('{"mode":"light"}')))).toEqual({ ...defaults, mode: 'light' })
  })

  it('reads from localStorage by default', () => {
    expect(loadAppearanceSettings()).toEqual(defaults)
  })
})

describe('saveAppearanceSettings', () => {
  it('stores the settings as JSON under the key and loads them back', () => {
    const storage = memoryStorage()
    const result = saveAppearanceSettings({ mode: 'dark', palette: 'wollknaeuel', padLayout: 'paw' }, some(storage))
    expect(result.ok).toBe(true)
    expect(JSON.parse(storage.items.get(APPEARANCE_SETTINGS_KEY) ?? '')).toEqual({ mode: 'dark', palette: 'wollknaeuel', padLayout: 'paw' })
    expect(loadAppearanceSettings(some(storage))).toEqual({ mode: 'dark', palette: 'wollknaeuel', padLayout: 'paw' })
  })

  it('returns unavailable when there is no storage', () => {
    expect(saveAppearanceSettings(defaults, none())).toEqual({ ok: false, error: { kind: 'unavailable' } })
  })

  it('returns a write error when storing throws', () => {
    const result = saveAppearanceSettings(defaults, some(throwingStorage))
    expect(result.ok).toBe(false)
    if (!result.ok)
      expect(result.error.kind).toBe('write')
  })

  it('saves to localStorage by default', () => {
    expect(saveAppearanceSettings(defaults).ok).toBe(true)
  })
})
