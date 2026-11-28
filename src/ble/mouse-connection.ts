import type { AsyncResult, Option, Result } from '@cat-racer/shared'
import type { ByteLog } from './byte-log'
import type { WritableCharacteristic, WriteQueue } from './write-queue'
import type { WriteMode } from '@/settings/controller-settings-types'
import { err, none, ok, safeAsync, some, wrapOption, wrapSafe } from '@cat-racer/shared'
import { buildUnlockFrame } from './mouse-protocol'
import { reconnectDelayMs } from './reconnect-delay'
import { createWriteQueue } from './write-queue'

// Full 128-bit strings: Bluefy on iOS rejects 16-bit numbers in `requestDevice` with a bare `2` before the chooser opens.
export const MOUSE_SERVICE = '0000ae00-0000-1000-8000-00805f9b34fb'
export const MOUSE_WRITE_CHARACTERISTIC = '0000ae01-0000-1000-8000-00805f9b34fb'
export const MOUSE_NOTIFY_CHARACTERISTIC = '0000ae02-0000-1000-8000-00805f9b34fb'
export const MOUSE_DEVICE_NAME = 'pets'

export type ConnectionState = 'idle' | 'connecting' | 'connected' | 'reconnecting'

// A failed Bluetooth step carries its name and message; `busy`, `no-device` and `cancelled` are decisions of the connection.
export type ConnectError
  = | { kind: 'busy' }
    | { kind: 'no-device' }
    | { kind: 'cancelled' }
    | { kind: 'failed', step: string, message: string }

// What the debug panel shows about 0xAE01.
export interface CharacteristicProperties {
  write: boolean
  writeWithoutResponse: boolean
  notify: boolean
}

// The parts of Web Bluetooth the connection uses; the real objects fit, a test fake implements just these.
export interface NotifyCharacteristic {
  properties: Pick<BluetoothCharacteristicProperties, 'notify'>
  value?: DataView
  startNotifications: () => Promise<unknown>
  addEventListener: (type: 'characteristicvaluechanged', listener: () => void) => void
  removeEventListener: (type: 'characteristicvaluechanged', listener: () => void) => void
}

export interface MouseCharacteristic extends WritableCharacteristic, NotifyCharacteristic {
  properties: CharacteristicProperties
}

export interface MouseService {
  getCharacteristic: (uuid: string) => Promise<MouseCharacteristic>
}

export interface MouseGatt {
  connected: boolean
  connect: () => Promise<MouseGatt>
  disconnect: () => void
  getPrimaryService: (uuid: string) => Promise<MouseService>
}

export interface MouseDevice {
  name?: string
  gatt?: MouseGatt
  addEventListener: (type: 'gattserverdisconnected', listener: () => void) => void
  removeEventListener: (type: 'gattserverdisconnected', listener: () => void) => void
}

export interface MouseBluetooth {
  requestDevice: (options: RequestDeviceOptions) => Promise<MouseDevice>
}

type TimerHandle = ReturnType<typeof setTimeout>

export interface MouseConnectionOptions {
  bluetooth: MouseBluetooth
  // Read at write time, so a settings change applies to the next write.
  writeMode: () => WriteMode
  log: ByteLog
  now?: () => number
  setTimeout?: (run: () => void, ms: number) => TimerHandle
  clearTimeout?: (handle: TimerHandle) => void
}

export interface MouseConnection {
  state: () => ConnectionState
  deviceName: () => Option<string>
  // Known once a link was opened; the last known value stays after a loss.
  characteristicProperties: () => Option<CharacteristicProperties>
  // Called after every change of the above; answers the function that unsubscribes.
  onChange: (listener: () => void) => () => void
  // Chooser, then link, notifications and unlock. Only from `idle`.
  connect: () => AsyncResult<void, ConnectError>
  // Drops the link and opens it again on the same device, without chooser. One attempt; on failure the state is `idle`.
  reconnect: () => AsyncResult<void, ConnectError>
  // User disconnect: ends the link, cancels an attempt or reconnect in flight, no reconnect.
  disconnect: () => void
  // Only sent while `connected`; otherwise ignored.
  sendDrive: (bytes: Uint8Array) => void
  sendOrdered: (bytes: Uint8Array) => void
}

interface Link {
  queue: WriteQueue
  properties: CharacteristicProperties
  release: () => void
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

// The configured mode when 0xAE01 supports it, else the mode it does support. Without either the configured mode stays.
export function supportedWriteMode(requested: WriteMode, properties: CharacteristicProperties): WriteMode {
  const supports = (mode: WriteMode): boolean => mode === 'with-response' ? properties.write : properties.writeWithoutResponse
  if (supports(requested)) {
    return requested
  }
  const other: WriteMode = requested === 'with-response' ? 'without-response' : 'with-response'
  return supports(other) ? other : requested
}

async function step<T>(name: string, run: () => Promise<T>): AsyncResult<T, ConnectError> {
  return safeAsync(
    run,
    (cause): ConnectError => ({ kind: 'failed', step: name, message: errorMessage(cause) }),
    { method: 'mouse-connection', message: `${name} failed`, kind: 'error' },
  )
}

export function createMouseConnection(options: MouseConnectionOptions): MouseConnection {
  const { bluetooth, writeMode, log, now = () => Date.now() } = options
  const schedule = options.setTimeout ?? ((run, ms) => setTimeout(run, ms))
  const cancel = options.clearTimeout ?? (handle => clearTimeout(handle))

  let state: ConnectionState = 'idle'
  let device: Option<MouseDevice> = none()
  let link: Option<Link> = none()
  let properties: Option<CharacteristicProperties> = none()
  let timer: Option<TimerHandle> = none()
  // Counts connection runs; an attempt whose number is no longer current was cancelled or superseded.
  let epoch = 0
  const listeners = new Set<() => void>()

  function emit(): void {
    listeners.forEach(listener => listener())
  }

  function setState(next: ConnectionState): void {
    if (state !== next) {
      state = next
      emit()
    }
  }

  function note(kind: 'info' | 'error', message: string): void {
    log.append({ kind, bytes: new Uint8Array(), durationMs: none(), message: some(message) })
  }

  function describe(error: ConnectError): string {
    return error.kind === 'failed' ? `${error.step} failed: ${error.message}` : error.kind
  }

  // Starts a new run: everything of an older run becomes stale.
  function beginRun(): number {
    epoch += 1
    if (timer.exist) {
      cancel(timer.value)
      timer = none()
    }
    return epoch
  }

  function dropLink(): void {
    if (link.exist) {
      link.value.release()
      link = none()
    }
    const gatt = device.exist ? wrapOption(device.value.gatt) : none()
    if (gatt.exist) {
      wrapSafe(() => gatt.value.disconnect())
    }
  }

  function onGattDisconnected(): void {
    // Only a link that was up counts as lost; our own disconnects happen in other states.
    if (state !== 'connected') {
      return
    }
    note('error', 'connection lost')
    const id = beginRun()
    if (link.exist) {
      link.value.release()
      link = none()
    }
    setState('reconnecting')
    scheduleRetry(id, 1)
  }

  function adoptDevice(next: MouseDevice): void {
    if (device.exist) {
      device.value.removeEventListener('gattserverdisconnected', onGattDisconnected)
    }
    device = some(next)
    next.addEventListener('gattserverdisconnected', onGattDisconnected)
    emit()
  }

  async function startNotifications(characteristic: MouseCharacteristic): AsyncResult<() => void, ConnectError> {
    const onValue = (): void => {
      const value = wrapOption(characteristic.value)
      if (value.exist) {
        const bytes = new Uint8Array(value.value.buffer, value.value.byteOffset, value.value.byteLength)
        log.append({ kind: 'RX', bytes, durationMs: none(), message: none() })
      }
    }
    const release = (): void => characteristic.removeEventListener('characteristicvaluechanged', onValue)
    characteristic.addEventListener('characteristicvaluechanged', onValue)
    const started = await step('notifications', async () => characteristic.startNotifications())
    if (started.ok) {
      return ok(release)
    }
    release()
    return started
  }

  // Link, notifications and unlock; the caller decides what a stale or failed result means.
  async function openLink(gatt: MouseGatt): AsyncResult<Link, ConnectError> {
    const server = await step('connect', async () => gatt.connect())
    if (!server.ok) {
      return server
    }
    const service = await step('service', async () => gatt.getPrimaryService(MOUSE_SERVICE))
    if (!service.ok) {
      return service
    }
    const writeCharacteristic = await step('write characteristic', async () => service.value.getCharacteristic(MOUSE_WRITE_CHARACTERISTIC))
    if (!writeCharacteristic.ok) {
      return writeCharacteristic
    }
    const notifyCharacteristic = await step('notify characteristic', async () => service.value.getCharacteristic(MOUSE_NOTIFY_CHARACTERISTIC))
    let release = (): void => {}
    if (notifyCharacteristic.ok && notifyCharacteristic.value.properties.notify) {
      const started = await startNotifications(notifyCharacteristic.value)
      if (!started.ok) {
        return started
      }
      release = started.value
    }
    else if (!notifyCharacteristic.ok) {
      note('error', describe(notifyCharacteristic.error))
    }
    const characteristic = writeCharacteristic.value
    const { write, writeWithoutResponse, notify } = characteristic.properties
    const linkProperties = { write, writeWithoutResponse, notify }
    note('info', `0xAE01 properties: write ${write}, writeWithoutResponse ${writeWithoutResponse}, notify ${notify}`)
    const requested = writeMode()
    const effective = supportedWriteMode(requested, linkProperties)
    if (effective !== requested) {
      note('info', `0xAE01 does not support ${requested}; writing ${effective}`)
    }
    const queue = createWriteQueue({ characteristic, writeMode: () => supportedWriteMode(writeMode(), linkProperties), log, now })
    queue.sendOrdered(buildUnlockFrame())
    await queue.whenIdle()
    if (!gatt.connected) {
      release()
      return err({ kind: 'failed', step: 'unlock', message: 'link dropped before unlock was sent' })
    }
    return ok({ queue, properties: linkProperties, release })
  }

  // One attempt on the known device; sets `connected` when it is still the current run.
  async function attempt(id: number): AsyncResult<void, ConnectError> {
    const gatt = device.exist ? wrapOption(device.value.gatt) : none()
    if (!gatt.exist) {
      return err({ kind: 'failed', step: 'connect', message: 'device has no GATT server' })
    }
    const opened = await openLink(gatt.value)
    if (id !== epoch) {
      if (opened.ok) {
        opened.value.release()
        if (state === 'idle') {
          wrapSafe(() => gatt.value.disconnect())
        }
      }
      return err({ kind: 'cancelled' })
    }
    if (!opened.ok) {
      return opened
    }
    link = some(opened.value)
    properties = some(opened.value.properties)
    const name = device.exist ? wrapOption(device.value.name) : none()
    note('info', name.exist ? `connected to ${name.value}` : 'connected')
    setState('connected')
    return ok()
  }

  // Result of a user-started attempt: a failure that is still current ends in `idle`.
  async function settle(id: number, result: Result<void, ConnectError>): AsyncResult<void, ConnectError> {
    if (!result.ok && id === epoch) {
      note('error', describe(result.error))
      setState('idle')
    }
    return result
  }

  function scheduleRetry(id: number, attemptNumber: number): void {
    const delay = reconnectDelayMs(attemptNumber)
    note('info', `reconnect attempt ${attemptNumber} in ${delay} ms`)
    timer = some(schedule(() => {
      timer = none()
      void attempt(id).then((result) => {
        if (id === epoch && !result.ok) {
          note('error', describe(result.error))
          scheduleRetry(id, attemptNumber + 1)
        }
      })
    }, delay))
  }

  return {
    state: () => state,
    deviceName: () => device.exist ? wrapOption(device.value.name) : none(),
    characteristicProperties: () => properties,
    onChange(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    async connect() {
      if (state !== 'idle') {
        return err({ kind: 'busy' })
      }
      const id = beginRun()
      setState('connecting')
      const chosen = await step('chooser', async () => bluetooth.requestDevice({
        filters: [{ name: MOUSE_DEVICE_NAME }],
        optionalServices: [MOUSE_SERVICE],
      }))
      if (id !== epoch) {
        return err({ kind: 'cancelled' })
      }
      if (!chosen.ok) {
        return settle(id, chosen)
      }
      adoptDevice(chosen.value)
      return settle(id, await attempt(id))
    },
    async reconnect() {
      if (state === 'connecting') {
        return err({ kind: 'busy' })
      }
      if (!device.exist) {
        return err({ kind: 'no-device' })
      }
      const id = beginRun()
      // Set before dropping the link, so the resulting disconnect event is not taken for a loss.
      setState('connecting')
      dropLink()
      return settle(id, await attempt(id))
    },
    disconnect() {
      beginRun()
      setState('idle')
      dropLink()
      note('info', 'disconnected')
    },
    sendDrive(bytes) {
      if (state === 'connected' && link.exist) {
        link.value.queue.sendDrive(bytes)
      }
    },
    sendOrdered(bytes) {
      if (state === 'connected' && link.exist) {
        link.value.queue.sendOrdered(bytes)
      }
    },
  }
}
