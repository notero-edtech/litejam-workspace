import { useState, useEffect } from 'react'
import { Alert, Box, Center, Loader } from '@mantine/core'
import { IconAlertTriangle } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
// Vite serves this in dev and hashes+copies it on build, so alphaTab's music
// font resolves identically in both — unlike a fontDirectory guess, which is
// what alphaTab's own bundler plugins get wrong under Vite's dev server.
import bravuraWoff2 from '@coderline/alphatab/font/Bravura.woff2?url'

import { resolveFileUrl } from '@/api/client'

interface AlphaTabViewerProps {
  fileUrl: string
}

/**
 * Resolve a CSS colour expression to a concrete `#rrggbb` string.
 *
 * alphaTab parses hex and rgb, but Mantine's `--mantine-color-*` custom
 * properties are often indirections (`var(--mantine-color-dark-0)`), which it
 * can't read. Painting the value onto a probe element and reading back the
 * *computed* colour collapses that chain to real channel values, which we then
 * format as hex — the reliable lowest common denominator. This is the same idea
 * as the reference's canvas trick, done through `getComputedStyle`.
 */
function computedHex(probe: HTMLElement, cssValue: string, fallback: string): string {
  probe.style.color = cssValue
  const channels = getComputedStyle(probe).color.match(/\d+/g)
  if (!channels || channels.length < 3) return fallback
  return (
    '#' +
    channels
      .slice(0, 3)
      .map((n) => Number(n).toString(16).padStart(2, '0'))
      .join('')
  )
}

/** alphaTab rendering colours pulled from the active Mantine theme. */
function themeResources(probe: HTMLElement) {
  const text = computedHex(probe, 'var(--mantine-color-text)', '#1a1b1e')
  const dimmed = computedHex(probe, 'var(--mantine-color-dimmed)', '#868e96')
  return {
    mainGlyphColor: text,
    secondaryGlyphColor: dimmed,
    scoreInfoColor: text,
    barNumberColor: dimmed,
    staffLineColor: dimmed,
    barSeparatorColor: dimmed,
  }
}

/**
 * Render a Guitar Pro (`TAB`) file as notation + tablature.
 *
 * In this back office it is a **preview**: the operator confirms the uploaded
 * file parses and looks right. Playback is deliberately not wired — the
 * reference plays silently by pushing a cursor over a hardcoded 10s duration,
 * which for an operator checking a file is machinery without payoff. Rendering
 * the score is the whole job here.
 *
 * alphaTab (~1MB plus its music font) is imported lazily so only this viewer,
 * opened on demand, pays for it — the rest of the app never loads it.
 */
export function AlphaTabViewer({ fileUrl }: AlphaTabViewerProps) {
  const { t } = useTranslation()
  const [host, setHost] = useState<HTMLDivElement | null>(null)

  // Derived-state-from-props: a new file resets to loading during render, so
  // the effect never has to set state synchronously (which the React Compiler
  // lint forbids) — it only reports the async outcome.
  const [state, setState] = useState<{ key: string; status: 'loading' | 'ready' | 'error' }>(
    () => ({ key: fileUrl, status: 'loading' }),
  )
  if (state.key !== fileUrl) setState({ key: fileUrl, status: 'loading' })

  useEffect(() => {
    if (!host) return
    let cancelled = false
    let api: { destroy(): void } | null = null

    void (async () => {
      try {
        const alphaTab = await import('@coderline/alphatab')
        const response = await fetch(resolveFileUrl(fileUrl))
        if (!response.ok) throw new Error(`Tab file request failed with ${response.status}`)
        const bytes = new Uint8Array(await response.arrayBuffer())
        if (cancelled) return

        const instance = new alphaTab.AlphaTabApi(host, {
          core: {
            logLevel: alphaTab.LogLevel.None,
            // Point alphaTab straight at the bundled font (see import above);
            // this overrides its default fontDirectory, which is wrong here.
            smuflFontSources: new Map([[alphaTab.FontFileFormat.Woff2, bravuraWoff2]]),
            // No worker file to serve, and no soundfont/playback in this
            // preview — render the whole score up front on the main thread so
            // nothing stays blank until it scrolls into view.
            useWorkers: false,
            enableLazyLoading: false,
          },
          display: {
            layoutMode: alphaTab.LayoutMode.Page,
            resources: themeResources(host),
          },
        })
        api = instance
        instance.error.on(() => {
          if (!cancelled) setState({ key: fileUrl, status: 'error' })
        })
        instance.renderFinished.on(() => {
          if (!cancelled) setState({ key: fileUrl, status: 'ready' })
        })
        instance.load(bytes)
      } catch {
        if (!cancelled) setState({ key: fileUrl, status: 'error' })
      }
    })()

    return () => {
      cancelled = true
      api?.destroy()
    }
  }, [host, fileUrl])

  return (
    <div>
      {state.status === 'error' && (
        <Alert color="red" icon={<IconAlertTriangle size={18} />} mb="sm">
          {t('learn.tabLoadFailed')}
        </Alert>
      )}
      {state.status === 'loading' && (
        <Center py="xl">
          <Loader size="sm" />
        </Center>
      )}
      {/* alphaTab lays out to the host's width and can run wide, so let it
          scroll horizontally rather than push the modal past 360px. */}
      <Box ref={setHost} style={{ overflowX: 'auto', display: state.status === 'error' ? 'none' : undefined }} />
    </div>
  )
}
