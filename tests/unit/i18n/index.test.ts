import type { SettingsStorage } from '@/settings/controller-settings'
import { isRecord, none, some } from '@cat-racer/shared'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  availableLocales,
  currentLocale,
  detectLocale,
  FALLBACK_LOCALE,
  i18n,
  initLocale,
  LOCALE_STORAGE_KEY,
  localeName,
  matchLocale,
  setLocale,
} from '@/i18n'
import en from '@/i18n/locales/en.json'

const files = import.meta.glob<{ default: Record<string, unknown> }>('@/i18n/locales/*.json', { eager: true })

function memoryStorage(initial: Record<string, string> = {}): SettingsStorage {
  const data = new Map(Object.entries(initial))
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value)
    },
    removeItem: (key) => {
      data.delete(key)
    },
  }
}

function throwingStorage(): SettingsStorage {
  return {
    getItem: () => {
      throw new Error('blocked')
    },
    setItem: () => {
      throw new Error('blocked')
    },
    removeItem: () => {
      throw new Error('blocked')
    },
  }
}

function keysOf(value: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(value).flatMap(([key, entry]) => {
    const path = prefix === '' ? key : `${prefix}.${key}`
    return isRecord(entry) ? keysOf(entry, path) : [path]
  })
}

afterEach(async () => {
  await setLocale(FALLBACK_LOCALE, { storage: none() })
})

describe('available locales', () => {
  it('lists English first and finds the German file by glob', () => {
    expect(availableLocales()).toEqual(['en', 'de'])
  })
})

describe('detection', () => {
  it('takes the first language that matches', () => {
    expect(detectLocale(['fr', 'de', 'en'], ['en', 'de'])).toBe('de')
  })

  it('matches a region tag by its primary subtag', () => {
    expect(detectLocale(['de-AT'], ['en', 'de'])).toBe('de')
    expect(matchLocale('DE-ch', ['en', 'de'])).toEqual(some('de'))
  })

  it('falls back to English without a match', () => {
    expect(detectLocale(['fr', 'ja-JP'], ['en', 'de'])).toBe('en')
    expect(detectLocale([], ['en', 'de'])).toBe('en')
  })
})

describe('initLocale', () => {
  it('uses the browser language on first start without storing it', async () => {
    const storage = memoryStorage()
    const result = await initLocale({ storage: some(storage), languages: ['de-AT'] })
    expect(result).toEqual({ ok: true, value: 'de' })
    expect(currentLocale()).toBe('de')
    expect(storage.getItem(LOCALE_STORAGE_KEY)).toBeNull()
  })

  it('prefers the stored choice over the browser language', async () => {
    const storage = memoryStorage({ [LOCALE_STORAGE_KEY]: 'en' })
    const result = await initLocale({ storage: some(storage), languages: ['de'] })
    expect(result).toEqual({ ok: true, value: 'en' })
    expect(currentLocale()).toBe('en')
  })

  it('detects when the stored code is unknown', async () => {
    const storage = memoryStorage({ [LOCALE_STORAGE_KEY]: 'xx' })
    const result = await initLocale({ storage: some(storage), languages: ['de'] })
    expect(result).toEqual({ ok: true, value: 'de' })
  })

  it('detects when storage is missing or throws', async () => {
    expect(await initLocale({ storage: none(), languages: ['de'] })).toEqual({ ok: true, value: 'de' })
    expect(await initLocale({ storage: some(throwingStorage()), languages: ['en'] })).toEqual({ ok: true, value: 'en' })
  })

  it('reads navigator.languages by default', async () => {
    const result = await initLocale({ storage: none() })
    expect(result.ok).toBe(true)
  })
})

describe('initLocale when the chosen locale fails to load', () => {
  it('falls back to English in the texts and on the page, and reports the error', async () => {
    const previousLang = document.documentElement.lang
    vi.resetModules()
    vi.doMock('@/i18n/locales/de.json', () => {
      throw new Error('offline')
    })
    try {
      document.documentElement.lang = 'de'
      const fresh = await import('@/i18n')
      const result = await fresh.initLocale({ storage: none(), languages: ['de'] })
      expect(result.ok).toBe(false)
      expect(result).toMatchObject({ ok: false, error: { kind: 'load' } })
      expect(fresh.currentLocale()).toBe('en')
      expect(document.documentElement.lang).toBe('en')
    }
    finally {
      vi.doUnmock('@/i18n/locales/de.json')
      vi.resetModules()
      document.documentElement.lang = previousLang
    }
  })
})

describe('setLocale', () => {
  it('switches the texts, stores the code and sets <html lang>', async () => {
    const storage = memoryStorage()
    const result = await setLocale('de', { storage: some(storage) })
    expect(result.ok).toBe(true)
    expect(currentLocale()).toBe('de')
    expect(i18n.global.t('connect.button')).toBe('Verbinden')
    expect(storage.getItem(LOCALE_STORAGE_KEY)).toBe('de')
    expect(document.documentElement.lang).toBe('de')

    await setLocale('en', { storage: some(storage) })
    expect(i18n.global.t('connect.button')).toBe('Connect')
    expect(document.documentElement.lang).toBe('en')
  })

  it('keeps working when storage throws', async () => {
    const result = await setLocale('de', { storage: some(throwingStorage()) })
    expect(result.ok).toBe(true)
    expect(currentLocale()).toBe('de')
  })

  it('lets the last choice win when an older load finishes later', async () => {
    // A fresh module starts with English only, so `de` is a real lazy load that finishes after `en`.
    vi.resetModules()
    const fresh = await import('@/i18n')
    const storage = memoryStorage()
    const slow = fresh.setLocale('de', { storage: some(storage) })
    const last = await fresh.setLocale('en', { storage: some(storage) })
    expect(last.ok).toBe(true)
    expect(await slow).toEqual({ ok: false, error: { kind: 'superseded', code: 'de' } })
    expect(fresh.currentLocale()).toBe('en')
    expect(storage.getItem(LOCALE_STORAGE_KEY)).toBe('en')
    expect(document.documentElement.lang).toBe('en')
  })

  it('keeps a newer choice made while the start locale loads', async () => {
    // A fresh module starts with English only, so both `de` activations are real lazy loads.
    vi.resetModules()
    const fresh = await import('@/i18n')
    const storage = memoryStorage({ [LOCALE_STORAGE_KEY]: 'de' })
    const start = fresh.initLocale({ storage: some(storage) })
    const chosen = await fresh.setLocale('de', { storage: some(storage) })
    expect(chosen.ok).toBe(true)
    expect(await start).toEqual({ ok: false, error: { kind: 'superseded', code: 'de' } })
    expect(fresh.currentLocale()).toBe('de')
    expect(document.documentElement.lang).toBe('de')
  })

  it('refuses an unknown code and keeps the current locale', async () => {
    const result = await setLocale('xx', { storage: none() })
    expect(result).toEqual({ ok: false, error: { kind: 'unknown', code: 'xx' } })
    expect(currentLocale()).toBe('en')
  })
})

describe('localeName', () => {
  it('writes a language in itself', () => {
    expect(localeName('de')).toBe('Deutsch')
    expect(localeName('en')).toBe('English')
  })

  it('answers the code when the browser does not know it', () => {
    expect(localeName('not a code')).toBe('not a code')
  })
})

describe('locale files', () => {
  it('has exactly the keys of en.json in every locale', () => {
    const reference = keysOf(en).sort()
    const entries = Object.entries(files)
    expect(entries.length).toBeGreaterThanOrEqual(2)
    for (const [path, file] of entries)
      expect(keysOf(file.default).sort(), path).toEqual(reference)
  })
})
