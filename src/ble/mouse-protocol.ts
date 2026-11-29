import type { Option } from '@cat-racer/shared'
import { unwrapOr } from '@cat-racer/shared'

export const FRAME_START = 0x5A
export const FRAME_END = 0xA5

export const SPEED_MIN = 0
export const SPEED_MAX = 32
export const SPEED_DEFAULT = 12

export const EXTRA_BYTE_MIN = 0
export const EXTRA_BYTE_MAX = 255
export const EXTRA_BYTE_DEFAULT = 0

const FORWARD = 0x01
const BACK = 0x02
const LEFT = 0x04
const RIGHT = 0x08

export const DIRECTION = {
  stop: 0x00,
  forward: FORWARD,
  back: BACK,
  left: LEFT,
  right: RIGHT,
} as const

export const UNLOCK_PAYLOAD: readonly number[] = [0x5F, 0x06, 0xDB, 0xB9, 0x2E, 0x28]

export interface DriveCommand {
  direction: number
  speed: Option<number>
  extraByte: Option<number>
}

function clampInteger(option: Option<number>, min: number, max: number, fallback: number): number {
  const value = unwrapOr(option, fallback)
  if (!Number.isFinite(value))
    return fallback
  return Math.min(max, Math.max(min, Math.round(value)))
}

// Frame: start, payload bytes, checksum (sum of payload bytes, low byte), end.
export function buildFrame(payload: readonly number[]): Uint8Array {
  const body = Uint8Array.from(payload, byte => byte & 0xFF)
  const sum = body.reduce((total, byte) => total + byte, 0)
  const frame = new Uint8Array(body.length + 3)
  frame[0] = FRAME_START
  frame.set(body, 1)
  frame[frame.length - 2] = sum & 0xFF
  frame[frame.length - 1] = FRAME_END
  return frame
}

export function buildDriveFrame(command: DriveCommand): Uint8Array {
  return buildFrame([
    command.direction & 0x0F,
    clampInteger(command.speed, SPEED_MIN, SPEED_MAX, SPEED_DEFAULT),
    clampInteger(command.extraByte, EXTRA_BYTE_MIN, EXTRA_BYTE_MAX, EXTRA_BYTE_DEFAULT),
  ])
}

export function buildStopFrame(speed: Option<number>, extraByte: Option<number>): Uint8Array {
  return buildDriveFrame({ direction: DIRECTION.stop, speed, extraByte })
}

export function buildUnlockFrame(): Uint8Array {
  return buildFrame(UNLOCK_PAYLOAD)
}
