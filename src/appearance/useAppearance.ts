import { createContext, use } from 'react'

export interface AppearanceValue {
  /** Key of the active accent, e.g. `accentOrange`. */
  accent: string
  setAccent: (accent: string) => void
  /** Wallpaper slug, `custom`, or '' for none. */
  wallpaper: string
  setWallpaper: (slug: string) => void
  /** Data URL of the uploaded picture, only used when wallpaper === 'custom'. */
  customWallpaper: string
  setCustomWallpaper: (dataUrl: string) => void
  /** Resolved CSS url() target for the active wallpaper, or null when none. */
  wallpaperUrl: string | null
}

export const AppearanceContext = createContext<AppearanceValue | null>(null)

export function useAppearance(): AppearanceValue {
  const value = use(AppearanceContext)
  if (!value) {
    throw new Error('useAppearance must be used inside <AppearanceProvider>')
  }
  return value
}
