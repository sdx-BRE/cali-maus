import { none, some } from '@cat-racer/shared'
import { describe, expect, it } from 'vitest'
import {
  buildDriveFrame,
  buildFrame,
  buildStopFrame,
  buildUnlockFrame,
  DIRECTION,
} from '@/ble/mouse-protocol'

describe('buildFrame', () => {
  it('wraps the payload with start, checksum and end bytes', () => {
    expect(Array.from(buildFrame([0x01, 0x0C, 0x00]))).toEqual([0x5A, 0x01, 0x0C, 0x00, 0x0D, 0xA5])
  })

  it('keeps only the low byte of the checksum', () => {
    expect(Array.from(buildFrame([0xFF, 0xFF, 0x02]))).toEqual([0x5A, 0xFF, 0xFF, 0x02, 0x00, 0xA5])
  })
})

describe('unlock frame', () => {
  it('is exactly the known unlock bytes', () => {
    expect(Array.from(buildUnlockFrame())).toEqual([0x5A, 0x5F, 0x06, 0xDB, 0xB9, 0x2E, 0x28, 0x4F, 0xA5])
  })

  it('builds the same bytes from its payload', () => {
    expect(Array.from(buildFrame([0x5F, 0x06, 0xDB, 0xB9, 0x2E, 0x28]))).toEqual(Array.from(buildUnlockFrame()))
  })
})

describe('drive frame', () => {
  it('builds forward at default speed with checksum', () => {
    expect(Array.from(buildDriveFrame({ direction: DIRECTION.forward, speed: none(), extraByte: none() }))).toEqual([0x5A, 0x01, 0x0C, 0x00, 0x0D, 0xA5])
  })

  it('uses the given speed and extra byte', () => {
    expect(Array.from(buildDriveFrame({ direction: DIRECTION.back, speed: some(20), extraByte: some(7) }))).toEqual([0x5A, 0x02, 0x14, 0x07, 0x1D, 0xA5])
  })

  it('has the expected direction bit for each of the 4 directions and stop', () => {
    expect(DIRECTION.forward).toBe(1)
    expect(DIRECTION.back).toBe(2)
    expect(DIRECTION.left).toBe(4)
    expect(DIRECTION.right).toBe(8)
    expect(Object.keys(DIRECTION)).toEqual(['stop', 'forward', 'back', 'left', 'right'])
    const directions = [DIRECTION.stop, DIRECTION.forward, DIRECTION.back, DIRECTION.left, DIRECTION.right]
    expect(directions.map(direction => buildDriveFrame({ direction, speed: none(), extraByte: none() })[1])).toEqual([0, 1, 2, 4, 8])
  })

  it('clamps speed to 0 to 32 and rounds it', () => {
    expect(buildDriveFrame({ direction: 1, speed: some(99), extraByte: none() })[2]).toBe(32)
    expect(buildDriveFrame({ direction: 1, speed: some(-5), extraByte: none() })[2]).toBe(0)
    expect(buildDriveFrame({ direction: 1, speed: some(12.4), extraByte: none() })[2]).toBe(12)
    expect(buildDriveFrame({ direction: 1, speed: some(12.6), extraByte: none() })[2]).toBe(13)
    expect(buildDriveFrame({ direction: 1, speed: some(Number.NaN), extraByte: none() })[2]).toBe(12)
  })

  it('clamps the extra byte to 0 to 255 and falls back to 0', () => {
    expect(buildDriveFrame({ direction: 1, speed: none(), extraByte: some(300) })[3]).toBe(255)
    expect(buildDriveFrame({ direction: 1, speed: none(), extraByte: some(-1) })[3]).toBe(0)
    expect(buildDriveFrame({ direction: 1, speed: none(), extraByte: some(Number.POSITIVE_INFINITY) })[3]).toBe(0)
  })

  it('wraps the checksum to one byte at the maximum values', () => {
    expect(Array.from(buildDriveFrame({ direction: 15, speed: some(32), extraByte: some(255) }))).toEqual([0x5A, 0x0F, 0x20, 0xFF, 0x2E, 0xA5])
  })
})

describe('stop frame', () => {
  it('is direction 0 with default speed, extra byte and a correct checksum', () => {
    expect(Array.from(buildStopFrame(none(), none()))).toEqual([0x5A, 0x00, 0x0C, 0x00, 0x0C, 0xA5])
  })

  it('keeps the given speed and extra byte with a correct checksum', () => {
    expect(Array.from(buildStopFrame(some(20), some(7)))).toEqual([0x5A, 0x00, 0x14, 0x07, 0x1B, 0xA5])
  })
})
