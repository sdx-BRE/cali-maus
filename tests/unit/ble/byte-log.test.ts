import type { ByteLogInput } from '@/ble/byte-log'
import { none, some } from '@cat-racer/shared'
import { describe, expect, it } from 'vitest'
import { BYTE_LOG_LIMIT, createByteLog, formatLogTime } from '@/ble/byte-log'
import { formatHex } from '@/ble/hex'

function txInput(index: number): ByteLogInput {
  return { kind: 'TX', bytes: Uint8Array.from([index]), durationMs: some(index), message: none() }
}

describe('createByteLog', () => {
  it('starts empty', () => {
    expect(createByteLog().entries()).toEqual([])
  })

  it('appends entries newest-last with the time from the clock', () => {
    let clock = 1000
    const log = createByteLog(() => clock)
    log.append({ kind: 'TX', bytes: Uint8Array.from([0x5A, 0xA5]), durationMs: some(12), message: none() })
    clock = 2000
    log.append({ kind: 'info', bytes: new Uint8Array(), durationMs: none(), message: some('connected') })

    expect(log.entries()).toEqual([
      { kind: 'TX', time: 1000, bytes: Uint8Array.from([0x5A, 0xA5]), durationMs: some(12), message: none() },
      { kind: 'info', time: 2000, bytes: new Uint8Array(), durationMs: none(), message: some('connected') },
    ])
  })

  it('keeps a copy of the bytes so later changes to the input do not leak in', () => {
    const log = createByteLog()
    const bytes = Uint8Array.from([0x01])
    log.append({ kind: 'RX', bytes, durationMs: none(), message: none() })
    bytes[0] = 0xFF
    expect(formatHex(log.entries().at(0)?.bytes ?? new Uint8Array())).toBe('01')
  })

  it('returns a new array on each call', () => {
    const log = createByteLog()
    log.append(txInput(1))
    const first = log.entries()
    first.pop()
    expect(log.entries()).toHaveLength(1)
  })

  it('keeps only the last 200 entries and drops the oldest first', () => {
    const log = createByteLog()
    for (let index = 0; index < BYTE_LOG_LIMIT + 5; index++)
      log.append(txInput(index))

    const entries = log.entries()
    expect(entries).toHaveLength(BYTE_LOG_LIMIT)
    expect(entries.at(0)?.bytes[0]).toBe(5)
    expect(entries.at(-1)?.bytes[0]).toBe((BYTE_LOG_LIMIT + 4) % 256)
  })

  it('clears all entries', () => {
    const log = createByteLog()
    log.append(txInput(1))
    log.append(txInput(2))
    log.clear()
    expect(log.entries()).toEqual([])

    log.append(txInput(3))
    expect(log.entries()).toHaveLength(1)
  })
})

describe('formatLogTime', () => {
  it('shows local time as HH:MM:SS.mmm with padding', () => {
    expect(formatLogTime(new Date(2026, 0, 1, 9, 5, 7, 42).getTime())).toBe('09:05:07.042')
    expect(formatLogTime(new Date(2026, 0, 1, 23, 59, 59, 999).getTime())).toBe('23:59:59.999')
  })
})
