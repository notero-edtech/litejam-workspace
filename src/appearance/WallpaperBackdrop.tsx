import { useAppearance } from '@/appearance/useAppearance'

import classes from './WallpaperBackdrop.module.css'

/** Fixed, full-viewport wallpaper layer sitting behind the whole app. */
export function WallpaperBackdrop() {
  const { wallpaperUrl } = useAppearance()

  if (!wallpaperUrl) return null

  return (
    <div
      className={classes.backdrop}
      style={{ backgroundImage: `url("${wallpaperUrl}")` }}
      aria-hidden="true"
    />
  )
}
