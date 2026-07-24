import type { MantineColorsTuple } from '@mantine/core'

export interface Accent {
  key: string
  /** i18n key for the colour name. */
  labelKey: string
  /** The exact Yaru colour, pinned at shade 6 of the tuple below. */
  hex: string
  shades: MantineColorsTuple
}

/**
 * Ubuntu / Yaru accent colours, sampled pixel-for-pixel from the GNOME
 * Settings > Appearance reference in .dev/image.png.
 *
 * Keys are prefixed with `accent` on purpose: registering these under Mantine's
 * own colour names (orange/blue/red/...) would silently repaint every existing
 * `color="red"` delete button, `color="teal"` badge and stat card in the app.
 *
 * Shades 0-5 step toward white and 7-9 toward black, so shade 6 is always the
 * exact Yaru hex. The theme pins `primaryShade: 6` in both schemes to match.
 */
export const ACCENTS: Accent[] = [
  {
    key: 'accentOrange',
    labelKey: 'settings.appearance.colorOrange',
    hex: '#E95420',
    shades: [
      '#fff2ec',
      '#ffe1d5',
      '#ffc3ac',
      '#ffa584',
      '#f9875e',
      '#f16d3e',
      '#e95420',
      '#c6491e',
      '#a33e1b',
      '#823418',
    ],
  },
  {
    key: 'accentBark',
    labelKey: 'settings.appearance.colorBark',
    hex: '#787859',
    shades: [
      '#f4f4f1',
      '#e6e5df',
      '#cdccc0',
      '#b4b4a2',
      '#9c9c85',
      '#89886d',
      '#787859',
      '#66664d',
      '#555540',
      '#454535',
    ],
  },
  {
    key: 'accentSage',
    labelKey: 'settings.appearance.colorSage',
    hex: '#657B69',
    shades: [
      '#f2f4f2',
      '#e2e6e2',
      '#c5cec6',
      '#a9b6ab',
      '#8e9e91',
      '#788b7b',
      '#657b69',
      '#57695a',
      '#49574b',
      '#3b473d',
    ],
  },
  {
    key: 'accentOlive',
    labelKey: 'settings.appearance.colorOlive',
    hex: '#4B8501',
    shades: [
      '#f1f5eb',
      '#dfe8d3',
      '#c0d2a7',
      '#a0bc7d',
      '#80a654',
      '#65942f',
      '#4b8501',
      '#427109',
      '#385e0d',
      '#2f4c0f',
    ],
  },
  {
    key: 'accentViridian',
    labelKey: 'settings.appearance.colorViridian',
    hex: '#03875B',
    shades: [
      '#edf5f1',
      '#d8e9e0',
      '#b1d4c1',
      '#8abea3',
      '#61a886',
      '#3c976f',
      '#03875b',
      '#0f734e',
      '#146042',
      '#154d36',
    ],
  },
  {
    key: 'accentPrussian',
    labelKey: 'settings.appearance.colorPrussian',
    hex: '#308280',
    shades: [
      '#eff5f4',
      '#dbe8e7',
      '#b7d1cf',
      '#93bab8',
      '#6fa4a2',
      '#4f9290',
      '#308280',
      '#2c6f6d',
      '#275c5b',
      '#224a49',
    ],
  },
  {
    key: 'accentBlue',
    labelKey: 'settings.appearance.colorBlue',
    hex: '#0073E5',
    shades: [
      '#f1f3fd',
      '#e0e4fb',
      '#c0caf7',
      '#9db0f2',
      '#7797ed',
      '#4f83e9',
      '#0073e5',
      '#1662c1',
      '#1d529f',
      '#1f427e',
    ],
  },
  {
    key: 'accentPurple',
    labelKey: 'settings.appearance.colorPurple',
    hex: '#7764D8',
    shades: [
      '#f5f2fc',
      '#e9e2f9',
      '#d2c5f2',
      '#baa9eb',
      '#a18de4',
      '#8b77de',
      '#7764d8',
      '#6656b7',
      '#564896',
      '#463b77',
    ],
  },
  {
    key: 'accentMagenta',
    labelKey: 'settings.appearance.colorMagenta',
    hex: '#B34CB3',
    shades: [
      '#faf1f9',
      '#f3dff1',
      '#e6c0e4',
      '#d9a0d6',
      '#cb80c8',
      '#be65bd',
      '#b34cb3',
      '#984298',
      '#7e397d',
      '#652f64',
    ],
  },
  {
    key: 'accentRed',
    labelKey: 'settings.appearance.colorRed',
    hex: '#DA3450',
    shades: [
      '#fff0f0',
      '#ffdddd',
      '#fbbbbc',
      '#f5999c',
      '#ec767d',
      '#e35664',
      '#da3450',
      '#b93045',
      '#992b3a',
      '#7a2630',
    ],
  },
]

export const DEFAULT_ACCENT = 'accentOrange'

export const ACCENT_COLORS = Object.fromEntries(
  ACCENTS.map((accent) => [accent.key, accent.shades]),
)
