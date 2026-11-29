export const PALETTE_IDS = ['katzenminze', 'wollknaeuel', 'siam', 'tigerkatze'] as const

export type PaletteId = (typeof PALETTE_IDS)[number]

export const APPEARANCE_MODES = ['light', 'dark', 'system'] as const

export type AppearanceMode = (typeof APPEARANCE_MODES)[number]

export const PAD_LAYOUTS = ['cross', 'paw'] as const

export type PadLayout = (typeof PAD_LAYOUTS)[number]

export interface AppearanceSettings {
  mode: AppearanceMode
  palette: PaletteId
  padLayout: PadLayout
}
