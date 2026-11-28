import type { AsyncResult, Option, Result } from '@cat-racer/shared'
import type { Ref } from 'vue'
import type { ByteLogEntry } from '@/ble/byte-log'
import type { CharacteristicProperties, ConnectError, ConnectionState, MouseBluetooth, MouseConnection } from '@/ble/mouse-connection'
import type { ControllerSettings, SettingsStorage, SettingsStorageError } from '@/settings/controller-settings'
import { err, none, ok, some, wrapOption, wrapSafe } from '@cat-racer/shared'
import { readonly, shallowRef } from 'vue'
import { createByteLog } from '@/ble/byte-log'
import { createMouseConnection } from '@/ble/mouse-connection'
import {
  controllerSettingsDefaults,
  defaultSettingsStorage,
  loadControllerSettings,
  resetControllerSettings,
  saveControllerSettings,
} from '@/settings/controller-settings'

export interface UseMouse {
  // False when the browser has no Web Bluetooth; the actions then do nothing or answer an error.
  supported: boolean
  state: Readonly<Ref<ConnectionState>>
  deviceName: Readonly<Ref<Option<string>>>
  characteristicProperties: Readonly<Ref<Option<CharacteristicProperties>>>
  logEntries: Readonly<Ref<readonly ByteLogEntry[]>>
  settings: Readonly<Ref<ControllerSettings>>
  connect: () => AsyncResult<void, ConnectError>
  reconnect: () => AsyncResult<void, ConnectError>
  disconnect: () => void
  sendDrive: (bytes: Uint8Array) => void
  sendOrdered: (bytes: Uint8Array) => void
  clearLog: () => void
  // Applies the change at once; the answer says whether it was stored.
  updateSettings: (changes: Partial<ControllerSettings>) => Result<void, SettingsStorageError>
  resetSettings: () => Result<void, SettingsStorageError>
}

// Test seam: what the singleton is built from instead of the browser.
export interface MouseOverrides {
  bluetooth: Option<MouseBluetooth>
  storage?: Option<SettingsStorage>
}

const unsupported: ConnectError = { kind: 'failed', step: 'bluetooth', message: 'Web Bluetooth is not supported' }

let instance: Option<UseMouse> = none()
let overrides: Option<MouseOverrides> = none()

function browserBluetooth(): Option<MouseBluetooth> {
  const found = wrapSafe(() => globalThis.navigator.bluetooth)
  return found.ok ? wrapOption<MouseBluetooth>(found.value) : none()
}

function buildMouse(): UseMouse {
  const bluetooth = overrides.exist ? overrides.value.bluetooth : browserBluetooth()
  const storage = overrides.exist && overrides.value.storage ? overrides.value.storage : defaultSettingsStorage()

  const settings = shallowRef(loadControllerSettings(storage))
  const state = shallowRef<ConnectionState>('idle')
  const deviceName = shallowRef<Option<string>>(none())
  const characteristicProperties = shallowRef<Option<CharacteristicProperties>>(none())
  const logEntries = shallowRef<readonly ByteLogEntry[]>([])

  // The byte log has no change event, so every append goes through this wrapper and refreshes the ref.
  const inner = createByteLog()
  const log = {
    ...inner,
    append: (input: Parameters<typeof inner.append>[0]) => {
      inner.append(input)
      logEntries.value = inner.entries()
    },
  }

  let connection: Option<MouseConnection> = none()
  if (bluetooth.exist) {
    const created = createMouseConnection({ bluetooth: bluetooth.value, writeMode: () => settings.value.writeMode, log })
    const sync = (): void => {
      state.value = created.state()
      deviceName.value = created.deviceName()
      characteristicProperties.value = created.characteristicProperties()
    }
    created.onChange(sync)
    connection = wrapOption(created)
  }

  function persist(next: ControllerSettings): Result<void, SettingsStorageError> {
    settings.value = next
    return saveControllerSettings(next, storage)
  }

  return {
    supported: bluetooth.exist,
    state: readonly(state),
    deviceName: readonly(deviceName),
    characteristicProperties: readonly(characteristicProperties),
    logEntries: readonly(logEntries),
    settings: readonly(settings),
    connect: async () => connection.exist ? connection.value.connect() : err(unsupported),
    reconnect: async () => connection.exist ? connection.value.reconnect() : err(unsupported),
    disconnect: () => {
      if (connection.exist)
        connection.value.disconnect()
    },
    sendDrive: (bytes) => {
      if (connection.exist)
        connection.value.sendDrive(bytes)
    },
    sendOrdered: (bytes) => {
      if (connection.exist)
        connection.value.sendOrdered(bytes)
    },
    clearLog: () => {
      inner.clear()
      logEntries.value = inner.entries()
    },
    updateSettings: changes => persist({ ...settings.value, ...changes }),
    resetSettings: () => {
      const reset = resetControllerSettings(storage)
      settings.value = controllerSettingsDefaults()
      return reset.ok ? ok() : reset
    },
  }
}

// The one connection, log and settings of the app, created on first use.
export function useMouse(): UseMouse {
  if (instance.exist)
    return instance.value
  const created = buildMouse()
  instance = some(created)
  return created
}

// Drops the singleton so the next `useMouse()` builds a new one; without arguments it reads the browser again.
export function resetMouseForTesting(next: Option<MouseOverrides> = none()): void {
  instance = none()
  overrides = next
}
