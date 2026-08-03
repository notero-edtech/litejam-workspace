import { useState, useEffect } from 'react'

/**
 * How to feed a source into a media element.
 *
 * The backend converts uploaded mp4/mp3 to HLS (`application/x-mpegURL`, an
 * `.m3u8` playlist). Browsers with native HLS (Safari, iOS) play that straight
 * from `src`; everyone else needs hls.js to demux it. Anything that is not a
 * playlist (a plain mp4/mp3/webm the backend left untouched) also just goes on
 * `src`.
 */
function isHlsUrl(src: string): boolean {
  return /\.m3u8(\?|#|$)/i.test(src)
}

/**
 * Attach `src` to a media element, using hls.js only when it is actually needed.
 *
 * Returns a cleanup that tears down the hls.js instance (if one was created).
 * hls.js is imported lazily so its ~200KB only loads when a browser without
 * native HLS meets an HLS file — a plain mp4 preview never pays for it.
 */
async function attachSource(el: HTMLMediaElement, src: string): Promise<() => void> {
  // A browser that understands HLS natively needs no help, and neither does a
  // non-HLS file. Either way, set the source directly.
  if (!isHlsUrl(src) || el.canPlayType('application/vnd.apple.mpegurl')) {
    el.src = src
    return () => {}
  }

  const { default: Hls } = await import('hls.js')
  if (!Hls.isSupported()) {
    // Last resort: hand it to the element and hope for a native codec.
    el.src = src
    return () => {}
  }

  const hls = new Hls()
  hls.loadSource(src)
  hls.attachMedia(el as HTMLVideoElement)
  return () => hls.destroy()
}

interface HlsMediaProps {
  kind: 'video' | 'audio'
  src: string
  /** Rendered when the element itself reports it cannot play the media. */
  onError?: () => void
}

/**
 * A `<video>` or `<audio>` that transparently routes HLS through hls.js.
 *
 * The element node is captured through a ref callback (not a ref read during
 * render, which the React Compiler lint forbids) so the attach effect can run
 * against a concrete node and re-run if the source changes.
 */
export function HlsMedia({ kind, src, onError }: HlsMediaProps) {
  const [el, setEl] = useState<HTMLMediaElement | null>(null)

  useEffect(() => {
    if (!el) return
    let cancelled = false
    let cleanup = () => {}
    void attachSource(el, src).then((teardown) => {
      // The element may have unmounted while the dynamic import was in flight.
      if (cancelled) teardown()
      else cleanup = teardown
    })
    return () => {
      cancelled = true
      cleanup()
    }
  }, [el, src])

  const common = {
    controls: true,
    onError,
    style: { width: '100%', maxWidth: '100%' },
  } as const

  return kind === 'video' ? (
    <video ref={setEl} {...common} style={{ ...common.style, height: 'auto' }} />
  ) : (
    <audio ref={setEl} {...common} />
  )
}
