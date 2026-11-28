import type { MouseCharacteristic, MouseDevice, MouseGatt } from '@/ble/mouse-connection'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createByteLog } from '@/ble/byte-log'
import { createMouseConnection, MOUSE_NOTIFY_CHARACTERISTIC, supportedWriteMode } from '@/ble/mouse-connection'
import { buildUnlockFrame } from '@/ble/mouse-protocol'

type Listener = () => void

interface Gate {
  promise: Promise<void>
  open: () => void
}

function gate(): Gate {
  let open = (): void => {}
  const promise = new Promise<void>((resolve) => {
    open = resolve
  })
  return { promise, open }
}

interface FakeOptions {
  notify?: boolean
  withoutNotifyCharacteristic?: boolean
  noGatt?: boolean
  writeProperties?: Pick<MouseCharacteristic['properties'], 'write' | 'writeWithoutResponse'>
}

function createFake(options: FakeOptions = {}) {
  const { notify = true } = options
  const writes: number[][] = []
  const writeMethods: string[] = []
  const deviceListeners = new Set<Listener>()
  const valueListeners = new Set<Listener>()
  const behavior = {
    connectFails: 0,
    connectGate: undefined as Gate | undefined,
    startNotificationsFails: false,
    serviceFails: false,
    writeFails: false,
    chooserFails: false,
    chooserGate: undefined as Gate | undefined,
    dropOnWrite: false,
  }
  const counts = { connect: 0, disconnect: 0, startNotifications: 0, requestDevice: 0 }
  const requests: RequestDeviceOptions[] = []

  const notifyCharacteristic: MouseCharacteristic = {
    properties: { write: false, writeWithoutResponse: false, notify },
    value: undefined as DataView | undefined,
    writeValueWithResponse: async () => {},
    writeValueWithoutResponse: async () => {},
    startNotifications: async () => {
      counts.startNotifications += 1
      if (behavior.startNotificationsFails) {
        throw new Error('notify refused')
      }
    },
    addEventListener: (_type: 'characteristicvaluechanged', listener: Listener) => valueListeners.add(listener),
    removeEventListener: (_type: 'characteristicvaluechanged', listener: Listener) => valueListeners.delete(listener),
  }
  let breakLink = (): void => {}
  const writeCharacteristic: MouseCharacteristic = {
    ...notifyCharacteristic,
    value: undefined,
    properties: { write: true, writeWithoutResponse: false, ...options.writeProperties, notify },
    writeValueWithResponse: async (value) => {
      writeMethods.push('with-response')
      writes.push([...new Uint8Array(value as Uint8Array)])
      if (behavior.dropOnWrite) {
        breakLink()
      }
    },
    writeValueWithoutResponse: async (value) => {
      writeMethods.push('without-response')
      writes.push([...new Uint8Array(value as Uint8Array)])
    },
  }
  const gatt: MouseGatt = {
    connected: false,
    connect: async () => {
      counts.connect += 1
      if (behavior.connectGate !== undefined) {
        await behavior.connectGate.promise
      }
      if (behavior.connectFails > 0) {
        behavior.connectFails -= 1
        throw new Error('connect failed')
      }
      gatt.connected = true
      return gatt
    },
    // Like the browser: a link that was up reports its end to the device listeners, later.
    disconnect: () => {
      counts.disconnect += 1
      const wasConnected = gatt.connected
      gatt.connected = false
      if (wasConnected) {
        queueMicrotask(() => deviceListeners.forEach(listener => listener()))
      }
    },
    getPrimaryService: async () => {
      if (behavior.serviceFails) {
        throw new Error('no service')
      }
      return {
        getCharacteristic: async (uuid: string) => {
          if (uuid === MOUSE_NOTIFY_CHARACTERISTIC) {
            if (options.withoutNotifyCharacteristic === true) {
              throw new Error('no notify characteristic')
            }
            return notifyCharacteristic
          }
          return writeCharacteristic
        },
      }
    },
  }
  breakLink = () => {
    gatt.connected = false
  }
  const device: MouseDevice = {
    name: 'pets',
    gatt: options.noGatt === true ? undefined : gatt,
    addEventListener: (_type, listener) => deviceListeners.add(listener),
    removeEventListener: (_type, listener) => deviceListeners.delete(listener),
  }
  return {
    writes,
    writeMethods,
    behavior,
    counts,
    requests,
    gatt,
    device,
    deviceListeners,
    valueListeners,
    notifyCharacteristic,
    bluetooth: {
      requestDevice: async (request: RequestDeviceOptions) => {
        counts.requestDevice += 1
        requests.push(request)
        if (behavior.chooserGate !== undefined) {
          await behavior.chooserGate.promise
        }
        if (behavior.chooserFails) {
          throw new Error('User cancelled the requestDevice() chooser.')
        }
        return device
      },
    },
    // The browser drops the link and tells the listeners.
    lose: () => {
      gatt.connected = false
      deviceListeners.forEach(listener => listener())
    },
  }
}

function setup(options: FakeOptions = {}) {
  const fake = createFake(options)
  const log = createByteLog(() => 0)
  const connection = createMouseConnection({
    bluetooth: fake.bluetooth,
    writeMode: () => 'with-response',
    log,
    now: () => 0,
  })
  const states: string[] = []
  connection.onChange(() => states.push(connection.state()))
  return { fake, log, connection, states }
}

const UNLOCK = [...buildUnlockFrame()]

describe('createMouseConnection', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('connect', () => {
    it('opens the link, starts notifications, unlocks, then becomes connected', async () => {
      const { fake, connection, states } = setup()
      expect(connection.state()).toBe('idle')
      const result = await connection.connect()
      expect(result.ok).toBe(true)
      expect(connection.state()).toBe('connected')
      // The second `connecting` is the change notice for the chosen device name.
      expect(states).toEqual(['connecting', 'connecting', 'connected'])
      expect(fake.counts.startNotifications).toBe(1)
      expect(fake.writes).toEqual([UNLOCK])
      expect(connection.deviceName()).toEqual({ exist: true, value: 'pets' })
      expect(connection.characteristicProperties()).toEqual({
        exist: true,
        value: { write: true, writeWithoutResponse: false, notify: true },
      })
    })

    it('asks the chooser for `pets` with the service as a full 128-bit UUID string, as Bluefy needs', async () => {
      const { fake, connection } = setup()
      await connection.connect()
      expect(fake.requests).toEqual([{
        filters: [{ name: 'pets' }],
        optionalServices: ['0000ae00-0000-1000-8000-00805f9b34fb'],
      }])
    })

    it('writes without response when 0xAE01 does not support the configured with-response mode', async () => {
      const { fake, log, connection } = setup({ writeProperties: { write: false, writeWithoutResponse: true } })
      await connection.connect()
      connection.sendDrive(Uint8Array.from([1]))
      await vi.advanceTimersByTimeAsync(0)
      expect(fake.writeMethods).toEqual(['without-response', 'without-response'])
      expect(log.entries().map(entry => entry.message)).toContainEqual({
        exist: true,
        value: '0xAE01 does not support with-response; writing without-response',
      })
    })

    it('is still connecting while the unlock write is in flight', async () => {
      const { fake, connection } = setup()
      fake.behavior.connectGate = gate()
      const pending = connection.connect()
      await vi.advanceTimersByTimeAsync(0)
      expect(connection.state()).toBe('connecting')
      fake.behavior.connectGate.open()
      await pending
      expect(connection.state()).toBe('connected')
    })

    it('answers busy unless idle', async () => {
      const { connection } = setup()
      await connection.connect()
      expect(await connection.connect()).toEqual({ ok: false, error: { kind: 'busy' } })
    })

    it('logs RX notifications into the byte log and stops after disconnect', async () => {
      const { fake, log, connection } = setup()
      await connection.connect()
      fake.notifyCharacteristic.value = new DataView(Uint8Array.from([0x5A, 1, 0xA5]).buffer)
      fake.valueListeners.forEach(listener => listener())
      expect(log.entries().filter(entry => entry.kind === 'RX').map(entry => [...entry.bytes])).toEqual([[0x5A, 1, 0xA5]])
      connection.disconnect()
      expect(fake.valueListeners.size).toBe(0)
    })

    it('ignores a notification without a value', async () => {
      const { fake, log, connection } = setup()
      await connection.connect()
      fake.valueListeners.forEach(listener => listener())
      expect(log.entries().some(entry => entry.kind === 'RX')).toBe(false)
    })

    it('skips notifications when the characteristic cannot notify', async () => {
      const { fake, connection } = setup({ notify: false })
      expect((await connection.connect()).ok).toBe(true)
      expect(fake.counts.startNotifications).toBe(0)
    })

    it('connects without notifications when 0xAE02 is missing and logs it', async () => {
      const { log, connection } = setup({ withoutNotifyCharacteristic: true })
      expect((await connection.connect()).ok).toBe(true)
      expect(log.entries().some(entry => entry.kind === 'error')).toBe(true)
    })

    it('fails and goes idle when starting notifications fails', async () => {
      const { fake, connection } = setup()
      fake.behavior.startNotificationsFails = true
      const result = await connection.connect()
      expect(result).toEqual({ ok: false, error: { kind: 'failed', step: 'notifications', message: 'notify refused' } })
      expect(connection.state()).toBe('idle')
      expect(fake.valueListeners.size).toBe(0)
    })

    it('goes idle when the chooser is cancelled', async () => {
      const { fake, log, connection } = setup()
      fake.behavior.chooserFails = true
      const result = await connection.connect()
      expect(result).toMatchObject({ ok: false, error: { kind: 'failed', step: 'chooser' } })
      expect(connection.state()).toBe('idle')
      expect(connection.deviceName()).toEqual({ exist: false })
      expect(log.entries().at(-1)).toMatchObject({ kind: 'error' })
    })

    it.each([
      ['connect', (fake: ReturnType<typeof createFake>) => { fake.behavior.connectFails = 1 }],
      ['service', (fake: ReturnType<typeof createFake>) => { fake.behavior.serviceFails = true }],
    ])('goes idle when the %s step fails', async (step, prepare) => {
      const { fake, connection } = setup()
      prepare(fake)
      const result = await connection.connect()
      expect(result).toMatchObject({ ok: false, error: { kind: 'failed', step } })
      expect(connection.state()).toBe('idle')
    })

    it('fails when the device has no GATT server', async () => {
      const { connection } = setup({ noGatt: true })
      expect(await connection.connect()).toMatchObject({ ok: false, error: { kind: 'failed', step: 'connect' } })
      expect(connection.state()).toBe('idle')
    })

    it('fails when the link drops before the unlock is sent', async () => {
      const { fake, connection } = setup()
      fake.behavior.dropOnWrite = true
      expect(await connection.connect()).toMatchObject({ ok: false, error: { kind: 'failed', step: 'unlock' } })
      expect(connection.state()).toBe('idle')
    })

    it('answers cancelled when the user disconnects while the chooser is open', async () => {
      const { fake, connection } = setup()
      fake.behavior.chooserGate = gate()
      const pending = connection.connect()
      connection.disconnect()
      fake.behavior.chooserGate.open()
      expect(await pending).toEqual({ ok: false, error: { kind: 'cancelled' } })
      expect(connection.state()).toBe('idle')
      expect(fake.counts.connect).toBe(0)
    })

    it('answers cancelled and closes the link when the user disconnects while connecting', async () => {
      const { fake, connection } = setup()
      fake.behavior.connectGate = gate()
      const pending = connection.connect()
      await vi.advanceTimersByTimeAsync(0)
      connection.disconnect()
      fake.behavior.connectGate.open()
      expect(await pending).toEqual({ ok: false, error: { kind: 'cancelled' } })
      expect(connection.state()).toBe('idle')
      expect(fake.gatt.connected).toBe(false)
      expect(fake.valueListeners.size).toBe(0)
    })
  })

  describe('sending', () => {
    it('sends drive and ordered frames only while connected', async () => {
      const { fake, connection } = setup()
      connection.sendDrive(Uint8Array.from([1]))
      connection.sendOrdered(Uint8Array.from([2]))
      expect(fake.writes).toEqual([])
      await connection.connect()
      connection.sendDrive(Uint8Array.from([3]))
      connection.sendOrdered(Uint8Array.from([4]))
      await vi.advanceTimersByTimeAsync(0)
      expect(fake.writes).toEqual([UNLOCK, [3], [4]])
    })
  })

  describe('user disconnect', () => {
    it('drops the link, goes idle and does not reconnect', async () => {
      const { fake, connection } = setup()
      await connection.connect()
      connection.disconnect()
      expect(connection.state()).toBe('idle')
      expect(fake.counts.disconnect).toBe(1)
      // The browser reports the dropped link afterwards; that is not a loss.
      fake.deviceListeners.forEach(listener => listener())
      await vi.advanceTimersByTimeAsync(60000)
      expect(connection.state()).toBe('idle')
      expect(fake.counts.connect).toBe(1)
      connection.sendDrive(Uint8Array.from([9]))
      expect(fake.writes).toEqual([UNLOCK])
    })

    it('is harmless without a device', () => {
      const { connection } = setup()
      connection.disconnect()
      expect(connection.state()).toBe('idle')
    })
  })

  describe('reconnect (same device)', () => {
    it('answers no-device before any connect and busy while connecting', async () => {
      const { fake, connection } = setup()
      expect(await connection.reconnect()).toEqual({ ok: false, error: { kind: 'no-device' } })
      fake.behavior.chooserGate = gate()
      const pending = connection.connect()
      expect(await connection.reconnect()).toEqual({ ok: false, error: { kind: 'busy' } })
      fake.behavior.chooserGate.open()
      await pending
    })

    it('drops the link, connects the same device without chooser and unlocks again', async () => {
      const { fake, connection, states } = setup()
      await connection.connect()
      states.length = 0
      const result = await connection.reconnect()
      expect(result.ok).toBe(true)
      expect(connection.state()).toBe('connected')
      expect(states).toEqual(['connecting', 'connected'])
      expect(fake.counts.requestDevice).toBe(1)
      expect(fake.counts.disconnect).toBe(1)
      expect(fake.counts.connect).toBe(2)
      expect(fake.writes).toEqual([UNLOCK, UNLOCK])
      // Our own drop is reported by the device too, but is not a loss.
      await vi.advanceTimersByTimeAsync(60000)
      expect(connection.state()).toBe('connected')
      expect(fake.counts.connect).toBe(2)
    })

    it('goes idle when the attempt fails', async () => {
      const { fake, connection } = setup()
      await connection.connect()
      fake.behavior.connectFails = 1
      expect(await connection.reconnect()).toMatchObject({ ok: false, error: { kind: 'failed', step: 'connect' } })
      expect(connection.state()).toBe('idle')
    })

    it('can run again after a user disconnect', async () => {
      const { connection } = setup()
      await connection.connect()
      connection.disconnect()
      expect((await connection.reconnect()).ok).toBe(true)
      expect(connection.state()).toBe('connected')
    })

    it('is superseded by a disconnect while the attempt is in flight', async () => {
      const { fake, connection } = setup()
      await connection.connect()
      fake.behavior.connectGate = gate()
      const pending = connection.reconnect()
      await vi.advanceTimersByTimeAsync(0)
      connection.disconnect()
      fake.behavior.connectGate.open()
      expect(await pending).toEqual({ ok: false, error: { kind: 'cancelled' } })
      expect(connection.state()).toBe('idle')
      expect(fake.gatt.connected).toBe(false)
    })

    it('supersedes a retry attempt that is still in flight', async () => {
      const { fake, connection } = setup()
      await connection.connect()
      fake.lose()
      const first = gate()
      fake.behavior.connectGate = first
      await vi.advanceTimersByTimeAsync(1000)
      expect(fake.counts.connect).toBe(2)
      fake.behavior.connectGate = undefined
      const manual = await connection.reconnect()
      first.open()
      await vi.advanceTimersByTimeAsync(0)
      expect(manual.ok).toBe(true)
      expect(connection.state()).toBe('connected')
      expect(fake.gatt.connected).toBe(true)
      await vi.advanceTimersByTimeAsync(60000)
      expect(fake.counts.connect).toBe(3)
    })
  })

  describe('connection loss', () => {
    it('reconnects with growing delays until it works, then unlocks again', async () => {
      const { fake, log, connection, states } = setup()
      await connection.connect()
      states.length = 0
      fake.behavior.connectFails = 2
      fake.lose()
      expect(connection.state()).toBe('reconnecting')
      expect(fake.counts.connect).toBe(1)

      await vi.advanceTimersByTimeAsync(999)
      expect(fake.counts.connect).toBe(1)
      await vi.advanceTimersByTimeAsync(1)
      expect(fake.counts.connect).toBe(2)
      expect(connection.state()).toBe('reconnecting')

      await vi.advanceTimersByTimeAsync(1999)
      expect(fake.counts.connect).toBe(2)
      await vi.advanceTimersByTimeAsync(1)
      expect(fake.counts.connect).toBe(3)
      expect(connection.state()).toBe('reconnecting')

      await vi.advanceTimersByTimeAsync(4000)
      expect(fake.counts.connect).toBe(4)
      expect(connection.state()).toBe('connected')
      expect(states).toEqual(['reconnecting', 'connected'])
      expect(fake.writes).toEqual([UNLOCK, UNLOCK])
      expect(fake.counts.requestDevice).toBe(1)
      expect(log.entries().map(entry => entry.message).filter(message => message.exist).length).toBeGreaterThan(3)

      // Retries stop once connected.
      await vi.advanceTimersByTimeAsync(60000)
      expect(fake.counts.connect).toBe(4)
    })

    it('keeps retrying every 10 s without limit', async () => {
      const { fake, connection } = setup()
      await connection.connect()
      fake.behavior.connectFails = 1000
      fake.lose()
      await vi.advanceTimersByTimeAsync(1000 + 2000 + 4000 + 8000)
      expect(fake.counts.connect).toBe(5)
      await vi.advanceTimersByTimeAsync(10000 * 5)
      expect(fake.counts.connect).toBe(10)
      expect(connection.state()).toBe('reconnecting')
    })

    it('does not send drive frames while reconnecting', async () => {
      const { fake, connection } = setup()
      await connection.connect()
      fake.lose()
      connection.sendDrive(Uint8Array.from([7]))
      await vi.advanceTimersByTimeAsync(0)
      expect(fake.writes).toEqual([UNLOCK])
    })

    it('cancel (disconnect) between attempts stops the retries and goes idle', async () => {
      const { fake, connection } = setup()
      await connection.connect()
      fake.behavior.connectFails = 1000
      fake.lose()
      await vi.advanceTimersByTimeAsync(1000)
      connection.disconnect()
      expect(connection.state()).toBe('idle')
      await vi.advanceTimersByTimeAsync(60000)
      expect(fake.counts.connect).toBe(2)
      expect(connection.state()).toBe('idle')
    })

    it('cancel while an attempt is in flight drops that link and stays idle', async () => {
      const { fake, connection } = setup()
      await connection.connect()
      fake.lose()
      fake.behavior.connectGate = gate()
      await vi.advanceTimersByTimeAsync(1000)
      expect(fake.counts.connect).toBe(2)
      connection.disconnect()
      fake.behavior.connectGate.open()
      await vi.advanceTimersByTimeAsync(0)
      expect(connection.state()).toBe('idle')
      expect(fake.gatt.connected).toBe(false)
      await vi.advanceTimersByTimeAsync(60000)
      expect(fake.counts.connect).toBe(2)
    })

    it('manual reconnect during the loss takes over from the retry timer', async () => {
      const { fake, connection } = setup()
      await connection.connect()
      fake.lose()
      const result = await connection.reconnect()
      expect(result.ok).toBe(true)
      expect(connection.state()).toBe('connected')
      await vi.advanceTimersByTimeAsync(60000)
      expect(fake.counts.connect).toBe(2)
    })

    it('ignores a loss event while not connected', async () => {
      const { fake, connection } = setup()
      await connection.connect()
      connection.disconnect()
      fake.lose()
      expect(connection.state()).toBe('idle')
    })
  })

  describe('onChange', () => {
    it('stops notifying after unsubscribe', async () => {
      const { connection } = setup()
      let calls = 0
      const stop = connection.onChange(() => {
        calls += 1
      })
      await connection.connect()
      const seen = calls
      stop()
      connection.disconnect()
      expect(calls).toBe(seen)
    })
  })

  describe('defaults', () => {
    it('uses the global timers and clock when none are injected', async () => {
      const fake = createFake()
      const connection = createMouseConnection({
        bluetooth: fake.bluetooth,
        writeMode: () => 'with-response',
        log: createByteLog(),
      })
      await connection.connect()
      fake.lose()
      await vi.advanceTimersByTimeAsync(1000)
      expect(connection.state()).toBe('connected')
      connection.disconnect()
    })
  })
})

describe('supportedWriteMode', () => {
  it('keeps a supported mode', () => {
    expect(supportedWriteMode('with-response', { write: true, writeWithoutResponse: true, notify: false })).toBe('with-response')
    expect(supportedWriteMode('without-response', { write: true, writeWithoutResponse: true, notify: false })).toBe('without-response')
  })

  it('falls back to the mode the characteristic supports', () => {
    expect(supportedWriteMode('with-response', { write: false, writeWithoutResponse: true, notify: false })).toBe('without-response')
    expect(supportedWriteMode('without-response', { write: true, writeWithoutResponse: false, notify: false })).toBe('with-response')
  })

  it('keeps the configured mode when neither is supported', () => {
    expect(supportedWriteMode('with-response', { write: false, writeWithoutResponse: false, notify: false })).toBe('with-response')
  })
})
