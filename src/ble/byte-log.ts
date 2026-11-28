import type { Option } from '@cat-racer/shared'

export const BYTE_LOG_LIMIT = 200

// TX: written to the mouse; RX: notification from 0xAE02; info/error: from the connection.
export type ByteLogKind = 'TX' | 'RX' | 'info' | 'error'

export interface ByteLogInput {
  kind: ByteLogKind
  bytes: Uint8Array
  durationMs: Option<number>
  message: Option<string>
}

export interface ByteLogEntry extends ByteLogInput {
  // Epoch milliseconds when the entry was appended.
  time: number
}

export interface ByteLog {
  append: (input: ByteLogInput) => void
  // Oldest first, newest last; at most BYTE_LOG_LIMIT entries.
  entries: () => ByteLogEntry[]
  clear: () => void
}

export function createByteLog(now: () => number = () => Date.now()): ByteLog {
  let items: ByteLogEntry[] = []

  return {
    append(input) {
      const entry: ByteLogEntry = {
        ...input,
        bytes: Uint8Array.from(input.bytes),
        time: now(),
      }
      items = [...items, entry].slice(-BYTE_LOG_LIMIT)
    },
    entries: () => [...items],
    clear() {
      items = []
    },
  }
}

// Local time as `HH:MM:SS.mmm`.
export function formatLogTime(time: number): string {
  const date = new Date(time)
  const pad = (value: number, length = 2): string => value.toString().padStart(length, '0')
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`
}
