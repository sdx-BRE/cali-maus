import { err, ok } from '@cat-racer/shared'
import { describe, expect, it } from 'vitest'
import { formatHex, parseHex } from '@/ble/hex'

describe('formatHex', () => {
  it('shows upper-case pairs separated by spaces', () => {
    expect(formatHex(Uint8Array.from([0x5A, 0x01, 0x0C]))).toBe('5A 01 0C')
  })

  it('pads single digits and returns an empty string for no bytes', () => {
    expect(formatHex(Uint8Array.from([0x00, 0xFF]))).toBe('00 FF')
    expect(formatHex(new Uint8Array())).toBe('')
  })
})

describe('parseHex', () => {
  const expected = ok(Uint8Array.from([0x5A, 0x01, 0x0C]))

  it('parses bytes separated by spaces', () => {
    expect(parseHex('5a 01 0c')).toEqual(expected)
  })

  it('parses bytes without separators', () => {
    expect(parseHex('5A010C')).toEqual(expected)
  })

  it('parses mixed separators and surrounding whitespace', () => {
    expect(parseHex('  5A 010c \n')).toEqual(expected)
  })

  it('rejects an odd-length token and returns no bytes', () => {
    expect(parseHex('5 01')).toEqual(err({ kind: 'odd-length', token: '5' }))
    expect(parseHex('5A01C')).toEqual(err({ kind: 'odd-length', token: '5A01C' }))
  })

  it('rejects non-hex text', () => {
    expect(parseHex('5G 01')).toEqual(err({ kind: 'non-hex', token: '5G' }))
    expect(parseHex('0x5A')).toEqual(err({ kind: 'non-hex', token: '0x5A' }))
  })

  it('rejects empty and whitespace-only input', () => {
    expect(parseHex('')).toEqual(err({ kind: 'empty' }))
    expect(parseHex('   ')).toEqual(err({ kind: 'empty' }))
  })

  it('round-trips with formatHex', () => {
    const bytes = Uint8Array.from([0x00, 0x7F, 0xFF])
    expect(parseHex(formatHex(bytes))).toEqual(ok(bytes))
  })
})
