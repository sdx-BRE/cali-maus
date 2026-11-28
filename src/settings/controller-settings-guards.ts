import type { Guard } from '@cat-racer/shared'
import type { ControllerSettings, WriteMode } from './controller-settings-types'
import { isNumber, isRecord } from '@cat-racer/shared'
import { EXTRA_BYTE_MAX, EXTRA_BYTE_MIN, SPEED_MAX, SPEED_MIN } from '@/ble/mouse-protocol'
import { INTERVAL_MS_MAX, INTERVAL_MS_MIN } from './controller-settings-types'

export const isSpeed: Guard<number> = (value): value is number =>
  isNumber(value) && Number.isInteger(value) && value >= SPEED_MIN && value <= SPEED_MAX

export const isIntervalMs: Guard<number> = (value): value is number =>
  isNumber(value) && Number.isFinite(value) && value >= INTERVAL_MS_MIN && value <= INTERVAL_MS_MAX

export const isExtraByte: Guard<number> = (value): value is number =>
  isNumber(value) && Number.isInteger(value) && value >= EXTRA_BYTE_MIN && value <= EXTRA_BYTE_MAX

export const isWriteMode: Guard<WriteMode> = (value): value is WriteMode =>
  value === 'with-response' || value === 'without-response'

export const isBoolean: Guard<boolean> = (value): value is boolean => typeof value === 'boolean'

// Per-field guards stay exported so a loader can keep every valid field of a partial object.
export const isControllerSettings: Guard<ControllerSettings> = (value): value is ControllerSettings =>
  isRecord(value)
  && isSpeed(value.speed)
  && isIntervalMs(value.intervalMs)
  && isExtraByte(value.extraByte)
  && isWriteMode(value.writeMode)
  && isBoolean(value.diagonals)
  && isBoolean(value.debug)
