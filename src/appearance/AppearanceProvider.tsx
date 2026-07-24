import { useMemo, type ReactNode } from 'react'
import { MantineProvider } from '@mantine/core'
import { DatesProvider } from '@mantine/dates'
import { useLocalStorage } from '@mantine/hooks'
import { useTranslation } from 'react-i18next'

import { AppearanceContext, type AppearanceValue } from '@/appearance/useAppearance'
import { createAppTheme } from '@/theme'
import { DEFAULT_ACCENT } from '@/theme/palettes'
import { CUSTOM_WALLPAPER, wallpaperUrl } from '@/theme/wallpapers'

/**
 * Owns the appearance preferences and feeds them into MantineProvider, so that
 * changing the accent regenerates Mantine's CSS variables for the whole app.
 */
export function AppearanceProvider({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation()
  const [accent, setAccent] = useLocalStorage({
    key: 'appearance:accent',
    defaultValue: DEFAULT_ACCENT,
    getInitialValueInEffect: false,
  })

  const [wallpaper, setWallpaper] = useLocalStorage({
    key: 'appearance:wallpaper',
    defaultValue: '',
    getInitialValueInEffect: false,
  })

  const [customWallpaper, setCustomWallpaper] = useLocalStorage({
    key: 'appearance:wallpaper-custom',
    defaultValue: '',
    getInitialValueInEffect: false,
  })

  const theme = useMemo(() => createAppTheme(accent), [accent])

  const value = useMemo<AppearanceValue>(() => {
    let url: string | null = null
    if (wallpaper === CUSTOM_WALLPAPER) {
      url = customWallpaper || null
    } else if (wallpaper) {
      url = wallpaperUrl(wallpaper)
    }

    return {
      accent,
      setAccent,
      wallpaper,
      setWallpaper,
      customWallpaper,
      setCustomWallpaper,
      wallpaperUrl: url,
    }
  }, [accent, setAccent, wallpaper, setWallpaper, customWallpaper, setCustomWallpaper])

  return (
    <AppearanceContext value={value}>
      <MantineProvider theme={theme} defaultColorScheme="auto">
        {/* Gives Mantine's date inputs localised month and weekday names. */}
        <DatesProvider settings={{ locale: i18n.resolvedLanguage ?? 'en' }}>
          {children}
        </DatesProvider>
      </MantineProvider>
    </AppearanceContext>
  )
}
