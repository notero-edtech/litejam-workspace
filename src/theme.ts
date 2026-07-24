import { createTheme } from '@mantine/core'

import { ACCENT_COLORS, DEFAULT_ACCENT } from '@/theme/palettes'

/**
 * The theme depends on the accent the user picked, so it is built per render
 * (memoised in AppearanceProvider) rather than exported as a constant.
 *
 * Every accent is registered, not just the active one, so the swatches on the
 * Settings page can render each colour. `primaryShade: 6` is pinned in both
 * schemes because shade 6 is the exact Yaru hex — see theme/palettes.ts.
 */
export function createAppTheme(accent: string = DEFAULT_ACCENT) {
  return createTheme({
    primaryColor: accent,
    primaryShade: 6,
    colors: ACCENT_COLORS,
    defaultRadius: 'md',
    // Inter has no Thai or CJK glyphs — without these fallbacks the browser
    // picks something arbitrary for th/zh text.
    fontFamily:
      'Inter, system-ui, -apple-system, "Segoe UI", "Noto Sans Thai", "Noto Sans SC", "PingFang SC", "Microsoft YaHei", Roboto, sans-serif',
    headings: {
      fontWeight: '600',
    },
    components: {
      Paper: {
        defaultProps: {
          withBorder: true,
          p: 'lg',
          radius: 'md',
        },
      },
      Button: {
        defaultProps: {
          radius: 'md',
        },
      },
    },
  })
}
