import { Spoiler } from '@mantine/core'
import type { MantineSpacing, StyleProp } from '@mantine/core'
import { useTranslation } from 'react-i18next'

/**
 * A free-text description, capped at a few lines with a show more / show less
 * control.
 *
 * Descriptions are written by operators and run to whatever length they feel
 * like — a Learn description can be several paragraphs, which pushed the
 * sections list and every action on the page below the fold. Capping it keeps
 * the shape of a detail page predictable no matter what was typed into it.
 *
 * Mantine only renders the control when the content genuinely overflows, so a
 * one-line description looks exactly as it did before.
 */
/**
 * The line height is pinned rather than inherited so the cap can be an exact
 * multiple of it. Left to the theme's `sm` line height the clip lands
 * mid-glyph, which reads as a rendering fault rather than as "there is more".
 */
const LINE_HEIGHT = 22
const VISIBLE_LINES = 4

export function DescriptionText({
  children,
  mt,
}: {
  children: React.ReactNode
  mt?: StyleProp<MantineSpacing>
}) {
  const { t } = useTranslation()

  return (
    <Spoiler
      maxHeight={LINE_HEIGHT * VISIBLE_LINES}
      showLabel={t('common.showMore')}
      hideLabel={t('common.showLess')}
      fz="sm"
      c="dimmed"
      mt={mt}
      style={{
        lineHeight: `${LINE_HEIGHT}px`,
        // A pasted URL in a description would otherwise widen the whole page
        // on a narrow screen.
        overflowWrap: 'anywhere',
      }}
    >
      {children}
    </Spoiler>
  )
}
