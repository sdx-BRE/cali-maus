import type { Option, Result } from '@cat-racer/shared'
import type { Ref } from 'vue'
import type { AppearanceMode, AppearanceSettings, PadLayout, PaletteId } from '@/settings/appearance-settings'
import type { SettingsStorage, SettingsStorageError } from '@/settings/controller-settings'
import { none, some, wrapOption, wrapSafe } from '@cat-racer/shared'
import { readonly, shallowRef } from 'vue'
import { loadAppearanceSettings, saveAppearanceSettings } from '@/settings/appearance-settings'
import { defaultSettingsStorage } from '@/settings/controller-settings'

export interface UseAppearance {
  settings: Readonly<Ref<AppearanceSettings>>
  // What is shown now: `system` resolved through `prefers-color-scheme`.
  isDark: Readonly<Ref<boolean>>
  // Applies the change at once; the answer says whether it was stored.
  setMode: (mode: AppearanceMode) => Result<void, SettingsStorageError>
  setPalette: (palette: PaletteId) => Result<void, SettingsStorageError>
  setPadLayout: (padLayout: PadLayout) => Result<void, SettingsStorageError>
}

// The part of `MediaQueryList` the composable uses.
export interface SystemSchemeQuery {
  matches: boolean
  addEventListener: (type: 'change', listener: () => void) => void
}

// Test seam: what the singleton is built from instead of the browser.
export interface AppearanceOverrides {
  storage?: Option<SettingsStorage>
  systemScheme?: Option<SystemSchemeQuery>
  root?: HTMLElement
}

const DARK_QUERY = '(prefers-color-scheme: dark)'

let instance: Option<UseAppearance> = none()
let overrides: Option<AppearanceOverrides> = none()

function browserSystemScheme(): Option<SystemSchemeQuery> {
  const found = wrapSafe(() => globalThis.matchMedia(DARK_QUERY))
  return found.ok ? wrapOption<SystemSchemeQuery>(found.value) : none()
}

function buildAppearance(): UseAppearance {
  const custom = overrides.exist ? overrides.value : {}
  const storage = custom.storage ?? defaultSettingsStorage()
  const systemScheme = custom.systemScheme ?? browserSystemScheme()
  const root = custom.root ?? document.documentElement

  const settings = shallowRef(loadAppearanceSettings(storage))
  const systemDark = shallowRef(systemScheme.exist && systemScheme.value.matches)
  const isDark = shallowRef(false)

  function applyToDocument(): void {
    const { mode, palette } = settings.value
    isDark.value = mode === 'dark' || (mode === 'system' && systemDark.value)
    root.classList.toggle('dark', isDark.value)
    root.dataset.palette = palette

    const meta = wrapOption(document.querySelector('meta[name="theme-color"]'))
    if (meta.exist) {
      const background = getComputedStyle(root).getPropertyValue('--app-bg').trim()
      if (background !== '')
        meta.value.setAttribute('content', background)
    }
  }

  if (systemScheme.exist) {
    const query = systemScheme.value
    query.addEventListener('change', () => {
      systemDark.value = query.matches
      applyToDocument()
    })
  }

  function persist(next: AppearanceSettings): Result<void, SettingsStorageError> {
    settings.value = next
    applyToDocument()
    return saveAppearanceSettings(next, storage)
  }

  applyToDocument()

  return {
    settings: readonly(settings),
    isDark: readonly(isDark),
    setMode: mode => persist({ ...settings.value, mode }),
    setPalette: palette => persist({ ...settings.value, palette }),
    setPadLayout: padLayout => persist({ ...settings.value, padLayout }),
  }
}

// The one appearance state of the app, created on first use.
export function useAppearance(): UseAppearance {
  if (instance.exist)
    return instance.value
  const created = buildAppearance()
  instance = some(created)
  return created
}

// Drops the singleton so the next `useAppearance()` builds a new one; without arguments it reads the browser again.
export function resetAppearanceForTesting(next: Option<AppearanceOverrides> = none()): void {
  instance = none()
  overrides = next
}
