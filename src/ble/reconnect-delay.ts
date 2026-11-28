const RECONNECT_DELAYS_MS = [1000, 2000, 4000, 8000]
const STEADY_RECONNECT_DELAY_MS = 10000

// Delay before the 1-based reconnect `attempt`: 1 s, 2 s, 4 s, 8 s, then 10 s without limit.
// Values below 1 (and NaN) count as attempt 1.
export function reconnectDelayMs(attempt: number): number {
  const position = attempt >= 1 ? Math.floor(attempt) : 1
  return RECONNECT_DELAYS_MS[position - 1] ?? STEADY_RECONNECT_DELAY_MS
}
