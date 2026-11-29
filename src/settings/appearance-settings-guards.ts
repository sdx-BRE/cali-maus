import type { Guard } from '@cat-racer/shared'
import type { AppearanceMode, AppearanceSettings, PadLayout, PaletteId } from './appearance-settings-types'
import { isRecord } from '@cat-racer/shared'
import { APPEARANCE_MODES, PAD_LAYOUTS, PALETTE_IDS } from './appearance-settings-types'

export const isAppearanceMode: Guard<AppearanceMode> = (value): value is AppearanceMode =>
  typeof value === 'string' && (APPEARANCE_MODES as readonly string[]).includes(value)

export const isPaletteId: Guard<PaletteId> = (value): value is PaletteId =>
  typeof value === 'string' && (PALETTE_IDS as readonly string[]).includes(value)

export const isPadLayout: Guard<PadLayout> = (value): value is PadLayout =>
  typeof value === 'string' && (PAD_LAYOUTS as readonly string[]).includes(value)

// Per-field guards stay exported so a loader can keep every valid field of a partial object.
export const isAppearanceSettings: Guard<AppearanceSettings> = (value): value is AppearanceSettings =>
  isRecord(value)
  && isAppearanceMode(value.mode)
  && isPaletteId(value.palette)
  && isPadLayout(value.padLayout)
