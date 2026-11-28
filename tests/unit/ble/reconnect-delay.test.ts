import { describe, expect, it } from 'vitest'
import { reconnectDelayMs } from '@/ble/reconnect-delay'

describe('reconnectDelayMs', () => {
  it('grows 1 s, 2 s, 4 s, 8 s and then stays at 10 s for attempts 1 to 7', () => {
    const delays = [1, 2, 3, 4, 5, 6, 7].map(reconnectDelayMs)
    expect(delays).toEqual([1000, 2000, 4000, 8000, 10000, 10000, 10000])
  })

  it('keeps 10 s for every attempt after the schedule, without limit', () => {
    expect(reconnectDelayMs(100)).toBe(10000)
    expect(reconnectDelayMs(Number.MAX_SAFE_INTEGER)).toBe(10000)
    expect(reconnectDelayMs(Number.POSITIVE_INFINITY)).toBe(10000)
  })

  it('treats attempts below 1 and NaN as attempt 1', () => {
    expect(reconnectDelayMs(0)).toBe(1000)
    expect(reconnectDelayMs(-3)).toBe(1000)
    expect(reconnectDelayMs(Number.NaN)).toBe(1000)
  })

  it('rounds fractional attempts down', () => {
    expect(reconnectDelayMs(2.9)).toBe(2000)
  })
})
