import type { Result } from '@cat-racer/shared'
import { err, ok } from '@cat-racer/shared'

export interface HexEmptyError {
  kind: 'empty'
}

export interface HexOddLengthError {
  kind: 'odd-length'
  token: string
}

export interface HexNonHexError {
  kind: 'non-hex'
  token: string
}

export type HexParseError = HexEmptyError | HexOddLengthError | HexNonHexError

const HEX_TOKEN = /^[0-9A-F]+$/i

// Bytes as upper-case hex pairs separated by spaces, e.g. `5A 01 0C`.
export function formatHex(bytes: Uint8Array): string {
  return Array.from(bytes, byte => byte.toString(16).toUpperCase().padStart(2, '0')).join(' ')
}

// Accepts hex pairs separated by spaces or not (`5a 01 0c`, `5A010C`, `5A 010C`).
// Each whitespace-separated token must be even-length hex; its pairs become bytes.
export function parseHex(text: string): Result<Uint8Array, HexParseError> {
  const tokens = text.split(/\s+/).filter(token => token !== '')
  if (tokens.length === 0)
    return err({ kind: 'empty' })

  const bytes: number[] = []
  for (const token of tokens) {
    if (!HEX_TOKEN.test(token))
      return err({ kind: 'non-hex', token })
    if (token.length % 2 !== 0)
      return err({ kind: 'odd-length', token })
    for (let index = 0; index < token.length; index += 2)
      bytes.push(Number.parseInt(token.slice(index, index + 2), 16))
  }
  return ok(Uint8Array.from(bytes))
}
