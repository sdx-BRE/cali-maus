import type { Guard, Option, Result } from '@cat-racer/shared'
import type { ControllerSettings } from './controller-settings-types'
import { err, isRecord, none, ok, safeParseJson, wrapOption, wrapSafe } from '@cat-racer/shared'
import { EXTRA_BYTE_DEFAULT, SPEED_DEFAULT } from '@/ble/mouse-protocol'
import { isBoolean, isExtraByte, isIntervalMs, isSpeed, isWriteMode } from './controller-settings-guards'

export type { ControllerSettings, WriteMode } from './controller-settings-types'

export const CONTROLLER_SETTINGS_KEY = 'cat-racer.controller-settings'

export type SettingsStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export type SettingsStorageError
  = | { kind: 'unavailable' }
    | { kind: 'write', cause: unknown }

export function controllerSettingsDefaults(): ControllerSettings {
  return {
    speed: SPEED_DEFAULT,
    intervalMs: 100,
    extraByte: EXTRA_BYTE_DEFAULT,
    writeMode: 'with-response',
    diagonals: true,
    debug: false,
  }
}

// Browsers can throw on access to localStorage (blocked site data, private mode), so the access is wrapped.
export function defaultSettingsStorage(): Option<SettingsStorage> {
  const storage = wrapSafe(() => globalThis.localStorage)
  return storage.ok ? wrapOption(storage.value) : none()
}

function pickField<T>(value: unknown, isValid: Guard<T>, fallback: T): T {
  return isValid(value) ? value : fallback
}

// Every field falls back to its default on its own, so one bad field keeps the valid ones.
function settingsFromRecord(record: Record<string, unknown>): ControllerSettings {
  const defaults = controllerSettingsDefaults()
  return {
    speed: pickField(record.speed, isSpeed, defaults.speed),
    intervalMs: pickField(record.intervalMs, isIntervalMs, defaults.intervalMs),
    extraByte: pickField(record.extraByte, isExtraByte, defaults.extraByte),
    writeMode: pickField(record.writeMode, isWriteMode, defaults.writeMode),
    diagonals: pickField(record.diagonals, isBoolean, defaults.diagonals),
    debug: pickField(record.debug, isBoolean, defaults.debug),
  }
}

function readStoredText(storage: Option<SettingsStorage>): Option<string> {
  if (!storage.exist)
    return none()
  const backend = storage.value
  const stored = wrapSafe(() => backend.getItem(CONTROLLER_SETTINGS_KEY))
  return stored.ok ? wrapOption(stored.value) : none()
}

// Never throws: missing storage, a throwing read, invalid JSON or a non-object all give the defaults.
export function loadControllerSettings(storage: Option<SettingsStorage> = defaultSettingsStorage()): ControllerSettings {
  const text = readStoredText(storage)
  if (!text.exist)
    return controllerSettingsDefaults()

  const parsed = safeParseJson(text.value, isRecord)
  return parsed.ok ? settingsFromRecord(parsed.value) : controllerSettingsDefaults()
}

export function saveControllerSettings(
  settings: ControllerSettings,
  storage: Option<SettingsStorage> = defaultSettingsStorage(),
): Result<void, SettingsStorageError> {
  if (!storage.exist)
    return err({ kind: 'unavailable' })
  const backend = storage.value
  const written = wrapSafe(() => backend.setItem(CONTROLLER_SETTINGS_KEY, JSON.stringify(settings)))
  return written.ok ? ok() : err({ kind: 'write', cause: written.error })
}

// Reset removes the stored entry, so the next load gives the defaults.
export function resetControllerSettings(
  storage: Option<SettingsStorage> = defaultSettingsStorage(),
): Result<ControllerSettings, SettingsStorageError> {
  if (!storage.exist)
    return err({ kind: 'unavailable' })
  const backend = storage.value
  const removed = wrapSafe(() => backend.removeItem(CONTROLLER_SETTINGS_KEY))
  return removed.ok ? ok(controllerSettingsDefaults()) : err({ kind: 'write', cause: removed.error })
}
