export interface Wallpaper {
  /** Also the filename stem under public/wallpapers. */
  slug: string
  label: string
  credit: string
}

/**
 * Converted to WebP from /usr/share/backgrounds (ubuntu-wallpapers-noble,
 * CC-BY-SA-3.0) — see public/wallpapers/ATTRIBUTION.md. Each entry has a
 * `<slug>.webp` at 2560px and a `<slug>-thumb.webp` at 320px.
 */
export const WALLPAPERS: Wallpaper[] = [
  { slug: 'bliss', label: 'Bliss', credit: 'Charles O’Rear / Microsoft' },
  { slug: 'clouds', label: 'Clouds', credit: 'Tibor Mokanszki' },
  { slug: 'fuji-san', label: 'Fuji San', credit: 'amaral' },
  { slug: 'monument-valley', label: 'Monument Valley', credit: 'orbitelambda' },
  { slug: 'northern-lights', label: 'Northern Lights', credit: 'mizuno' },
  { slug: 'provence', label: 'Provence', credit: 'orbitelambda' },
  { slug: 'rainbow-lightbulb', label: 'Rainbow Lightbulb', credit: 'Daniel Micallef' },
  { slug: 'little-numbat-boy', label: 'Little Numbat Boy', credit: 'azskalt' },
  { slug: 'fuwafuwa-light', label: 'Fuwafuwa Light', credit: 'amaral' },
  { slug: 'fuwafuwa-dark', label: 'Fuwafuwa Dark', credit: 'amaral' },
  { slug: 'numbat-light', label: 'Numbat Light', credit: 'Ubuntu' },
  { slug: 'numbat-dimmed', label: 'Numbat Dimmed', credit: 'Ubuntu' },
  { slug: 'ubuntu-dark', label: 'Ubuntu Dark', credit: 'Ubuntu' },
  { slug: 'warty-final', label: 'Warty Final', credit: 'Ubuntu' },
]

/** Marker for a custom image uploaded via "Add Picture…" and kept in localStorage. */
export const CUSTOM_WALLPAPER = 'custom'

export function wallpaperUrl(slug: string): string {
  return `/wallpapers/${slug}.webp`
}

export function wallpaperThumbUrl(slug: string): string {
  return `/wallpapers/${slug}-thumb.webp`
}
