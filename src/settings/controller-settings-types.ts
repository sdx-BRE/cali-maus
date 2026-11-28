export const INTERVAL_MS_MIN = 0
export const INTERVAL_MS_MAX = 2000

export type WriteMode = 'with-response' | 'without-response'

export interface ControllerSettings {
  speed: number
  intervalMs: number
  extraByte: number
  writeMode: WriteMode
  diagonals: boolean
  debug: boolean
}
