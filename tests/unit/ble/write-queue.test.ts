import type { WriteMode } from '@/settings/controller-settings-types'
import { describe, expect, it, vi } from 'vitest'
import { createByteLog } from '@/ble/byte-log'
import { createWriteQueue } from '@/ble/write-queue'

interface PendingWrite {
  method: 'response' | 'withoutResponse'
  bytes: number[]
  resolve: () => void
  reject: (error: unknown) => void
}

// Each write stays pending until the test settles it.
function createFake() {
  const writes: PendingWrite[] = []
  let inFlight = 0
  let maxInFlight = 0
  async function record(method: PendingWrite['method'], value: BufferSource): Promise<void> {
    inFlight += 1
    maxInFlight = Math.max(maxInFlight, inFlight)
    return new Promise<void>((resolve, reject) => {
      writes.push({
        method,
        bytes: [...new Uint8Array(value as ArrayBuffer | Uint8Array)],
        resolve: () => {
          inFlight -= 1
          resolve()
        },
        reject: (error) => {
          inFlight -= 1
          reject(error)
        },
      })
    })
  }
  return {
    writes,
    maxInFlight: () => maxInFlight,
    characteristic: {
      writeValueWithResponse: async (value: BufferSource) => record('response', value),
      writeValueWithoutResponse: async (value: BufferSource) => record('withoutResponse', value),
    },
  }
}

function setup(mode: () => WriteMode = () => 'with-response') {
  const fake = createFake()
  const log = createByteLog(() => 0)
  let clock = 0
  const queue = createWriteQueue({ characteristic: fake.characteristic, writeMode: mode, log, now: () => clock })
  const advance = (ms: number): void => {
    clock += ms
  }
  return { fake, log, queue, advance }
}

async function flush(): Promise<void> {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 0)
  })
}

function pending(writes: PendingWrite[], index: number): PendingWrite {
  const write = writes[index]
  if (write === undefined) {
    throw new Error(`no write at ${index}`)
  }
  return write
}

describe('createWriteQueue', () => {
  it('is idle without writes', async () => {
    await expect(setup().queue.whenIdle()).resolves.toBeUndefined()
  })

  it('writes the first frame at once and logs TX with its duration', async () => {
    const { fake, log, queue, advance } = setup()
    queue.sendDrive(Uint8Array.from([1]))
    expect(fake.writes.map(w => w.bytes)).toEqual([[1]])
    advance(7)
    pending(fake.writes, 0).resolve()
    await queue.whenIdle()
    expect(log.entries()).toMatchObject([
      { kind: 'TX', bytes: Uint8Array.from([1]), durationMs: { exist: true, value: 7 }, message: { exist: false } },
    ])
  })

  it('keeps only the newest drive frame while a write is in flight', async () => {
    const { fake, queue } = setup()
    queue.sendDrive(Uint8Array.from([1]))
    queue.sendDrive(Uint8Array.from([2]))
    queue.sendDrive(Uint8Array.from([3]))
    expect(fake.writes).toHaveLength(1)
    pending(fake.writes, 0).resolve()
    await flush()
    expect(fake.writes.map(w => w.bytes)).toEqual([[1], [3]])
    pending(fake.writes, 1).resolve()
    await queue.whenIdle()
    expect(fake.writes).toHaveLength(2)
    expect(fake.maxInFlight()).toBe(1)
  })

  it('sends unlock and raw frames in order, never dropped, before the waiting drive frame', async () => {
    const { fake, queue } = setup()
    queue.sendOrdered(Uint8Array.from([10]))
    queue.sendDrive(Uint8Array.from([1]))
    queue.sendOrdered(Uint8Array.from([11]))
    queue.sendOrdered(Uint8Array.from([12]))
    queue.sendDrive(Uint8Array.from([2]))
    for (let index = 0; index < 3; index += 1) {
      pending(fake.writes, index).resolve()
      await flush()
    }
    pending(fake.writes, 3).resolve()
    await queue.whenIdle()
    expect(fake.writes.map(w => w.bytes)).toEqual([[10], [11], [12], [2]])
    expect(fake.maxInFlight()).toBe(1)
  })

  it('copies the bytes so later changes do not leak in', async () => {
    const { fake, queue } = setup()
    queue.sendOrdered(Uint8Array.from([1]))
    const waiting = Uint8Array.from([2])
    queue.sendOrdered(waiting)
    waiting[0] = 9
    pending(fake.writes, 0).resolve()
    await flush()
    expect(pending(fake.writes, 1).bytes).toEqual([2])
    pending(fake.writes, 1).resolve()
    await queue.whenIdle()
  })

  it('logs a failed write as error and keeps sending', async () => {
    const { fake, log, queue, advance } = setup()
    queue.sendOrdered(Uint8Array.from([1]))
    queue.sendOrdered(Uint8Array.from([2]))
    advance(5)
    pending(fake.writes, 0).reject(new Error('GATT operation failed'))
    await flush()
    expect(fake.writes.map(w => w.bytes)).toEqual([[1], [2]])
    pending(fake.writes, 1).resolve()
    await queue.whenIdle()
    expect(log.entries()).toMatchObject([
      { kind: 'error', bytes: Uint8Array.from([1]), durationMs: { exist: true, value: 5 }, message: { exist: true, value: 'write failed: GATT operation failed' } },
      { kind: 'TX', bytes: Uint8Array.from([2]) },
    ])
  })

  it('reports a failed write on the console with the original error', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { fake, queue } = setup()
    queue.sendDrive(Uint8Array.from([0x5A, 0xA5]))
    const failure = new Error('GATT operation failed')
    pending(fake.writes, 0).reject(failure)
    await queue.whenIdle()
    expect(consoleError).toHaveBeenCalledWith('[write-queue]: with-response write of 5A A5 failed', failure)
    consoleError.mockRestore()
  })

  it('logs a non-Error rejection as text', async () => {
    const { fake, log, queue } = setup()
    queue.sendDrive(Uint8Array.from([1]))
    pending(fake.writes, 0).reject('boom')
    await queue.whenIdle()
    expect(log.entries()[0]).toMatchObject({ kind: 'error', message: { exist: true, value: 'write failed: boom' } })
  })

  it('uses the write mode at write time', async () => {
    let mode: WriteMode = 'with-response'
    const { fake, queue } = setup(() => mode)
    queue.sendOrdered(Uint8Array.from([1]))
    queue.sendOrdered(Uint8Array.from([2]))
    mode = 'without-response'
    pending(fake.writes, 0).resolve()
    await flush()
    pending(fake.writes, 1).resolve()
    await queue.whenIdle()
    expect(fake.writes.map(w => w.method)).toEqual(['response', 'withoutResponse'])
  })

  it('resolves every whenIdle caller once the queue drains', async () => {
    const { fake, queue } = setup()
    queue.sendDrive(Uint8Array.from([1]))
    let done = 0
    const first = queue.whenIdle().then(() => {
      done += 1
    })
    const second = queue.whenIdle().then(() => {
      done += 1
    })
    await flush()
    expect(done).toBe(0)
    pending(fake.writes, 0).resolve()
    await Promise.all([first, second])
    expect(done).toBe(2)
  })
})
