import type { Guard, Option, Result } from '@cat-racer/shared'
import type { AppearanceSettings } from './appearance-settings-types'
import type { SettingsStorage, SettingsStorageError } from './controller-settings'
import { err, isRecord, none, ok, safeParseJson, wrapOption, wrapSafe } from '@cat-racer/shared'
import { isAppearanceMode, isPadLayout, isPaletteId } from './appearance-settings-guards'
import { defaultSettingsStorage } from './controller-settings'

export type { AppearanceMode, AppearanceSettings, PadLayout, PaletteId } from './appearance-settings-types'
export { APPEARANCE_MODES, PAD_LAYOUTS, PALETTE_IDS } from './appearance-settings-types'

export const APPEARANCE_SETTINGS_KEY = 'cat-racer.appearance'

export function appearanceSettingsDefaults(): AppearanceSettings {
  return {
    mode: 'system',
    palette: 'katzenminze',
    padLayout: 'cross',
  }
}

function pickField<T>(value: unknown, isValid: Guard<T>, fallback: T): T {
  return isValid(value) ? value : fallback
}

// Every field falls back to its default on its own, so one bad field keeps the valid ones.
function settingsFromRecord(record: Record<string, unknown>): AppearanceSettings {
  const defaults = appearanceSettingsDefaults()
  return {
    mode: pickField(record.mode, isAppearanceMode, defaults.mode),
    palette: pickField(record.palette, isPaletteId, defaults.palette),
    padLayout: pickField(record.padLayout, isPadLayout, defaults.padLayout),
  }
}

function readStoredText(storage: Option<SettingsStorage>): Option<string> {
  if (!storage.exist)
    return none()
  const backend = storage.value
  const stored = wrapSafe(() => backend.getItem(APPEARANCE_SETTINGS_KEY))
  return stored.ok ? wrapOption(stored.value) : none()
}

// Never throws: missing storage, a throwing read, invalid JSON or a non-object all give the defaults.
export function loadAppearanceSettings(storage: Option<SettingsStorage> = defaultSettingsStorage()): AppearanceSettings {
  const text = readStoredText(storage)
  if (!text.exist)
    return appearanceSettingsDefaults()

  const parsed = safeParseJson(text.value, isRecord)
  return parsed.ok ? settingsFromRecord(parsed.value) : appearanceSettingsDefaults()
}

export function saveAppearanceSettings(
  settings: AppearanceSettings,
  storage: Option<SettingsStorage> = defaultSettingsStorage(),
): Result<void, SettingsStorageError> {
  if (!storage.exist)
    return err({ kind: 'unavailable' })
  const backend = storage.value
  const written = wrapSafe(() => backend.setItem(APPEARANCE_SETTINGS_KEY, JSON.stringify(settings)))
  return written.ok ? ok() : err({ kind: 'write', cause: written.error })
}
