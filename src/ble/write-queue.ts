import type { Option } from '@cat-racer/shared'
import type { ByteLog } from './byte-log'
import type { WriteMode } from '@/settings/controller-settings-types'
import { none, safeAsync, some, wrapOption } from '@cat-racer/shared'
import { formatHex } from './hex'

// The two GATT write methods the queue needs; a fake implements just these.
export type WritableCharacteristic = Pick<BluetoothRemoteGATTCharacteristic, 'writeValueWithResponse' | 'writeValueWithoutResponse'>

export interface WriteQueueOptions {
  characteristic: WritableCharacteristic
  // Read at write time, so a settings change applies to the next write.
  writeMode: () => WriteMode
  log: ByteLog
  now?: () => number
}

export interface WriteQueue {
  // Drive and stop frames: a newer frame replaces a drive frame that was not sent yet.
  sendDrive: (bytes: Uint8Array) => void
  // Unlock and raw frames: sent in order, never dropped, before a waiting drive frame.
  sendOrdered: (bytes: Uint8Array) => void
  // Resolves when nothing is in flight and nothing is waiting.
  whenIdle: () => Promise<void>
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export function createWriteQueue(options: WriteQueueOptions): WriteQueue {
  const { characteristic, writeMode, log, now = () => Date.now() } = options
  const ordered: Uint8Array[] = []
  let driveSlot: Option<Uint8Array> = none()
  let running = false
  let idleWaiters: (() => void)[] = []

  function takeNext(): Option<Uint8Array> {
    const first = wrapOption(ordered.shift())
    if (first.exist) {
      return first
    }
    const slot = driveSlot
    driveSlot = none()
    return slot
  }

  async function writeOne(bytes: Uint8Array): Promise<void> {
    const mode = writeMode()
    const started = now()
    const result = await safeAsync(
      async () => mode === 'with-response'
        // A copy owns a plain ArrayBuffer, which is what BufferSource asks for.
        ? characteristic.writeValueWithResponse(new Uint8Array(bytes))
        : characteristic.writeValueWithoutResponse(new Uint8Array(bytes)),
      error => error,
      // The byte log only keeps the message; the console gets the whole error (name, stack) for debugging.
      { method: 'write-queue', message: `${mode} write of ${formatHex(bytes)} failed`, kind: 'error' },
    )
    const durationMs = some(now() - started)
    if (result.ok) {
      log.append({ kind: 'TX', bytes, durationMs, message: none() })
    }
    else {
      log.append({ kind: 'error', bytes, durationMs, message: some(`write failed: ${errorMessage(result.error)}`) })
    }
  }

  async function run(): Promise<void> {
    running = true
    for (let next = takeNext(); next.exist; next = takeNext()) {
      await writeOne(next.value)
    }
    running = false
    const waiters = idleWaiters
    idleWaiters = []
    waiters.forEach(resolve => resolve())
  }

  function start(): void {
    if (!running) {
      void run()
    }
  }

  return {
    sendDrive(bytes) {
      driveSlot = some(Uint8Array.from(bytes))
      start()
    },
    sendOrdered(bytes) {
      ordered.push(Uint8Array.from(bytes))
      start()
    },
    async whenIdle() {
      if (!running) {
        return Promise.resolve()
      }
      return new Promise<void>((resolve) => {
        idleWaiters.push(resolve)
      })
    },
  }
}
