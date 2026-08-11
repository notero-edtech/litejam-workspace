import { useState } from 'react'
import { Badge, Group, Paper, ScrollArea, Stack, Tabs, Text } from '@mantine/core'
import {
  IconBarbell,
  IconHeadphones,
  IconHelpCircle,
  IconLock,
  IconMusic,
  IconVideo,
  type Icon,
} from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

import { mediaTypeLabel, type MediaItem } from '@/api/learn'

import { MediaViewer } from './MediaViewer'

/**
 * The one place mediaType → tab is decided (spec §8.1). Adding a media type to
 * a tab, or a whole new tab, happens here and nowhere else.
 *
 * `weight` orders media *within* a tab (higher first, then id ascending); it
 * only bites when a tab collects more than one type, but it is kept faithful to
 * the reference so that stays true if a type is ever added to a tab.
 */
interface TabConfig {
  key: string
  icon: Icon
  locked?: boolean
  /** mediaType → sort weight within the tab. */
  weights: Record<string, number>
}

const TABS: TabConfig[] = [
  { key: 'watch', icon: IconVideo, weights: { VIDEO: 10 } },
  { key: 'tab', icon: IconMusic, weights: { TAB: 1 } },
  { key: 'backingTrack', icon: IconHeadphones, weights: { BACKING_TRACK: 1 } },
  { key: 'quiz', icon: IconHelpCircle, weights: { QUIZ: 1 } },
  { key: 'exercise', icon: IconBarbell, locked: true, weights: { EXERCISE: 1 } },
]

const DEFAULT_TAB = 'watch'

/** Media belonging to a tab, ordered weight desc then id asc. */
function mediaForTab(tab: TabConfig, media: MediaItem[]): MediaItem[] {
  return media
    .filter((item) => item.mediaType != null && item.mediaType in tab.weights)
    .sort((a, b) => tab.weights[b.mediaType!] - tab.weights[a.mediaType!] || a.id - b.id)
}

interface LessonPlayerModalProps {
  media: MediaItem[]
}

/**
 * Play through a lesson's media, grouped into tabs by type.
 *
 * The media is handed in by the caller (already loaded for the list), never
 * fetched here. This is the learner-facing shape of the section item; in the
 * back office it lets an operator walk a lesson the way a student would, to
 * sanity-check that each piece plays.
 */
export function LessonPlayerModal({ media }: LessonPlayerModalProps) {
  const { t } = useTranslation()
  const [active, setActive] = useState<string>(DEFAULT_TAB)

  const activeTab = TABS.find((tab) => tab.key === active) ?? TABS[0]
  const items = mediaForTab(activeTab, media)

  return (
    <Stack gap="md">
      <Tabs value={active} onChange={(value) => value && setActive(value)}>
        {/* Horizontal scroll keeps all five tabs reachable at 360px instead of
            wrapping into a tall stack. */}
        <ScrollArea scrollbars="x" type="never">
          <Tabs.List style={{ flexWrap: 'nowrap' }}>
            {TABS.map((tab) => (
              <Tabs.Tab
                key={tab.key}
                value={tab.key}
                disabled={tab.locked}
                leftSection={<tab.icon size={16} />}
                rightSection={tab.locked ? <IconLock size={12} /> : undefined}
              >
                {t(`learn.lessonTab.${tab.key}`)}
              </Tabs.Tab>
            ))}
          </Tabs.List>
        </ScrollArea>
      </Tabs>

      {items.length === 0 ? (
        <Text c="dimmed" fz="sm">
          {t('learn.lessonTabEmpty')}
        </Text>
      ) : (
        <Stack gap="md">
          {items.map((item) => (
            <Paper key={item.id} p="md" withBorder>
              <Group gap="sm" wrap="wrap" mb="sm" style={{ minWidth: 0 }}>
                <Text fw={500} style={{ minWidth: 0 }}>
                  {item.name}
                </Text>
                <Badge
                  variant="light"
                  color="gray"
                  style={{ fontFamily: 'var(--mantine-font-family-monospace)' }}
                >
                  {mediaTypeLabel(item.mediaType, t)}
                </Badge>
              </Group>
              <MediaViewer media={item} />
            </Paper>
          ))}
        </Stack>
      )}
    </Stack>
  )
}
