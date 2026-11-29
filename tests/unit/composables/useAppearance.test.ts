import type { SystemSchemeQuery } from '@/composables/useAppearance'
import type { SettingsStorage } from '@/settings/controller-settings'
import { none, some } from '@cat-racer/shared'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { resetAppearanceForTesting, useAppearance } from '@/composables/useAppearance'
import { APPEARANCE_SETTINGS_KEY, loadAppearanceSettings } from '@/settings/appearance-settings'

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

// A fake `matchMedia` result whose `change` can be fired by the test, as the OS does when the scheme flips.
function createSystemScheme(dark: boolean) {
  const listeners: Array<() => void> = []
  const query: SystemSchemeQuery = {
    matches: dark,
    addEventListener: (_type, listener) => {
      listeners.push(listener)
    },
  }
  return {
    query,
    setDark: (next: boolean) => {
      query.matches = next
      listeners.forEach(listener => listener())
    },
    listenerCount: () => listeners.length,
  }
}

function setup(stored: Record<string, string> = {}, systemDark = false) {
  const storage = memoryStorage(stored)
  const scheme = createSystemScheme(systemDark)
  resetAppearanceForTesting(some({ storage: some(storage), systemScheme: some(scheme.query) }))
  return { storage, scheme, appearance: useAppearance() }
}

const root = document.documentElement

beforeEach(() => {
  root.classList.remove('dark')
  delete root.dataset.palette
  document.head.innerHTML = '<meta name="theme-color" content="#000000">'
})

afterEach(() => {
  resetAppearanceForTesting()
})

describe('useAppearance', () => {
  it('starts with the defaults and applies them to the document', () => {
    const { appearance } = setup()
    expect(appearance.settings.value).toEqual({ mode: 'system', palette: 'katzenminze', padLayout: 'cross' })
    expect(root.classList.contains('dark')).toBe(false)
    expect(root.dataset.palette).toBe('katzenminze')
  })

  it('reads the stored settings', () => {
    const { appearance } = setup({ [APPEARANCE_SETTINGS_KEY]: JSON.stringify({ mode: 'dark', palette: 'siam', padLayout: 'cross' }) })
    expect(appearance.settings.value).toEqual({ mode: 'dark', palette: 'siam', padLayout: 'cross' })
    expect(root.classList.contains('dark')).toBe(true)
    expect(root.dataset.palette).toBe('siam')
  })

  it('returns the same state on every call', () => {
    const { appearance } = setup()
    expect(useAppearance()).toBe(appearance)
  })

  it('light mode removes dark even when the system is dark', () => {
    const { appearance } = setup({}, true)
    expect(root.classList.contains('dark')).toBe(true)
    appearance.setMode('light')
    expect(root.classList.contains('dark')).toBe(false)
    expect(appearance.isDark.value).toBe(false)
  })

  it('dark mode sets dark even when the system is light', () => {
    const { appearance } = setup()
    appearance.setMode('dark')
    expect(root.classList.contains('dark')).toBe(true)
    expect(appearance.isDark.value).toBe(true)
  })

  it('system mode follows the system at start', () => {
    setup({}, true)
    expect(root.classList.contains('dark')).toBe(true)
  })

  it('follows a live system change while the mode is system', () => {
    const { appearance, scheme } = setup()
    scheme.setDark(true)
    expect(root.classList.contains('dark')).toBe(true)
    expect(appearance.isDark.value).toBe(true)
    scheme.setDark(false)
    expect(root.classList.contains('dark')).toBe(false)
  })

  it('ignores a live system change while the mode is dark', () => {
    const { appearance, scheme } = setup()
    appearance.setMode('dark')
    scheme.setDark(true)
    scheme.setDark(false)
    expect(root.classList.contains('dark')).toBe(true)
  })

  it('ignores a live system change while the mode is light', () => {
    const { appearance, scheme } = setup()
    appearance.setMode('light')
    scheme.setDark(true)
    expect(root.classList.contains('dark')).toBe(false)
  })

  it('uses the latest system value when switching back to system', () => {
    const { appearance, scheme } = setup()
    appearance.setMode('light')
    scheme.setDark(true)
    appearance.setMode('system')
    expect(root.classList.contains('dark')).toBe(true)
  })

  it('registers one system listener per singleton', () => {
    const { scheme } = setup()
    useAppearance()
    expect(scheme.listenerCount()).toBe(1)
  })

  it('changes the palette and keeps the mode', () => {
    const { appearance } = setup()
    appearance.setMode('dark')
    appearance.setPalette('tigerkatze')
    expect(root.dataset.palette).toBe('tigerkatze')
    expect(appearance.settings.value).toEqual({ mode: 'dark', palette: 'tigerkatze', padLayout: 'cross' })
  })

  it('saves each change and answers ok', () => {
    const { appearance, storage } = setup()
    expect(appearance.setMode('dark').ok).toBe(true)
    expect(appearance.setPalette('wollknaeuel').ok).toBe(true)
    expect(loadAppearanceSettings(some(storage))).toEqual({ mode: 'dark', palette: 'wollknaeuel', padLayout: 'cross' })
  })

  it('sets the pad layout, reads it back and saves it', () => {
    const { appearance, storage } = setup()
    expect(appearance.setPadLayout('paw').ok).toBe(true)
    expect(appearance.settings.value.padLayout).toBe('paw')
    expect(loadAppearanceSettings(some(storage)).padLayout).toBe('paw')
    expect(storage.getItem(APPEARANCE_SETTINGS_KEY)).toContain('"padLayout":"paw"')
  })

  it('applies the change and answers the error when storage is unavailable', () => {
    resetAppearanceForTesting(some({ storage: none(), systemScheme: none() }))
    const appearance = useAppearance()
    const result = appearance.setMode('dark')
    expect(result.ok).toBe(false)
    expect(root.classList.contains('dark')).toBe(true)
    expect(appearance.settings.value.mode).toBe('dark')
  })

  it('works without matchMedia and treats the system as light', () => {
    resetAppearanceForTesting(some({ storage: some(memoryStorage()), systemScheme: none() }))
    useAppearance()
    expect(root.classList.contains('dark')).toBe(false)
  })

  it('sets theme-color from the computed --app-bg', () => {
    const style = document.createElement('style')
    style.textContent = ':root { --app-bg: #eef3ee; } :root.dark { --app-bg: #0f1a14; }'
    document.head.append(style)
    const { appearance } = setup()
    const content = () => document.querySelector('meta[name="theme-color"]')?.getAttribute('content')
    expect(content()).toBe('#eef3ee')
    appearance.setMode('dark')
    expect(content()).toBe('#0f1a14')
  })

  it('keeps theme-color when the variable is not defined', () => {
    setup()
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe('#000000')
  })

  it('does not fail without a theme-color meta', () => {
    document.head.innerHTML = ''
    expect(() => setup()).not.toThrow()
  })
})
