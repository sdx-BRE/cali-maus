import type { SettingsStorage } from '@/settings/controller-settings'
import { none, some } from '@cat-racer/shared'
import { describe, expect, it } from 'vitest'
import {
  CONTROLLER_SETTINGS_KEY,
  controllerSettingsDefaults,
  defaultSettingsStorage,
  loadControllerSettings,
  resetControllerSettings,
  saveControllerSettings,
} from '@/settings/controller-settings'

function memoryStorage(initial?: string): SettingsStorage & { items: Map<string, string> } {
  const items = new Map<string, string>()
  if (initial !== undefined)
    items.set(CONTROLLER_SETTINGS_KEY, initial)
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

const defaults = controllerSettingsDefaults()

describe('controller settings defaults', () => {
  it('are speed 12, interval 100, extra byte 0, with-response, debug off', () => {
    expect(defaults).toEqual({
      speed: 12,
      intervalMs: 100,
      extraByte: 0,
      writeMode: 'with-response',
      debug: false,
    })
  })

  it('returns a fresh object on every call', () => {
    const first = controllerSettingsDefaults()
    first.speed = 1
    expect(controllerSettingsDefaults().speed).toBe(12)
  })
})

describe('loadControllerSettings', () => {
  it('gives the defaults when nothing is stored', () => {
    expect(loadControllerSettings(some(memoryStorage()))).toEqual(defaults)
  })

  it('gives the defaults when storage is unavailable', () => {
    expect(loadControllerSettings(none())).toEqual(defaults)
  })

  it('gives the defaults when reading throws', () => {
    expect(loadControllerSettings(some(throwingStorage))).toEqual(defaults)
  })

  it('gives the defaults for corrupt JSON', () => {
    expect(loadControllerSettings(some(memoryStorage('{not json')))).toEqual(defaults)
  })

  it('gives the defaults for JSON that is not an object', () => {
    for (const text of ['[]', '5', '"speed"', 'null'])
      expect(loadControllerSettings(some(memoryStorage(text)))).toEqual(defaults)
  })

  it('reads a valid stored object', () => {
    const stored = { speed: 20, intervalMs: 250, extraByte: 7, writeMode: 'without-response', debug: true }
    expect(loadControllerSettings(some(memoryStorage(JSON.stringify(stored))))).toEqual(stored)
  })

  it('falls back per field and keeps the valid fields', () => {
    const partial = { speed: 99, intervalMs: 250, extraByte: 'x', writeMode: 'bogus', debug: true }
    expect(loadControllerSettings(some(memoryStorage(JSON.stringify(partial))))).toEqual({
      ...defaults,
      intervalMs: 250,
      debug: true,
    })
  })

  it('ignores an old stored diagonals field', () => {
    const old = { speed: 20, intervalMs: 250, extraByte: 7, writeMode: 'without-response', diagonals: false, debug: true }
    const loaded = loadControllerSettings(some(memoryStorage(JSON.stringify(old))))
    expect(loaded).toEqual({ speed: 20, intervalMs: 250, extraByte: 7, writeMode: 'without-response', debug: true })
    expect('diagonals' in loaded).toBe(false)
  })

  it('falls back when a field is missing', () => {
    expect(loadControllerSettings(some(memoryStorage('{"speed":5}')))).toEqual({ ...defaults, speed: 5 })
  })

  it('reads from localStorage by default', () => {
    expect(loadControllerSettings()).toEqual(defaults)
  })
})

describe('saveControllerSettings', () => {
  it('stores the settings as JSON under the key', () => {
    const storage = memoryStorage()
    const result = saveControllerSettings({ ...defaults, speed: 3 }, some(storage))
    expect(result.ok).toBe(true)
    expect(JSON.parse(storage.items.get(CONTROLLER_SETTINGS_KEY) ?? '')).toMatchObject({ speed: 3 })
    expect(loadControllerSettings(some(storage)).speed).toBe(3)
  })

  it('returns unavailable when there is no storage', () => {
    expect(saveControllerSettings(defaults, none())).toEqual({ ok: false, error: { kind: 'unavailable' } })
  })

  it('returns a write error when storing throws', () => {
    const result = saveControllerSettings(defaults, some(throwingStorage))
    expect(result.ok).toBe(false)
    if (!result.ok)
      expect(result.error.kind).toBe('write')
  })

  it('saves to localStorage by default', () => {
    expect(saveControllerSettings(defaults).ok).toBe(true)
  })
})

describe('resetControllerSettings', () => {
  it('removes the stored entry and returns the defaults', () => {
    const storage = memoryStorage('{"speed":5}')
    expect(resetControllerSettings(some(storage))).toEqual({ ok: true, value: defaults })
    expect(storage.items.has(CONTROLLER_SETTINGS_KEY)).toBe(false)
    expect(loadControllerSettings(some(storage))).toEqual(defaults)
  })

  it('returns unavailable when there is no storage', () => {
    expect(resetControllerSettings(none())).toEqual({ ok: false, error: { kind: 'unavailable' } })
  })

  it('returns a write error when removing throws', () => {
    const result = resetControllerSettings(some(throwingStorage))
    expect(result.ok).toBe(false)
    if (!result.ok)
      expect(result.error.kind).toBe('write')
  })

  it('resets localStorage by default', () => {
    expect(resetControllerSettings().ok).toBe(true)
  })
})

describe('defaultSettingsStorage', () => {
  it('returns localStorage when the environment has it', () => {
    expect(defaultSettingsStorage().exist).toBe(true)
  })
})
