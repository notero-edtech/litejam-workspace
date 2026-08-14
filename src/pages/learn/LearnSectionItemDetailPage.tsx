import {
  ActionIcon,
  Alert,
  Anchor,
  Badge,
  Button,
  Center,
  Group,
  Loader,
  Menu,
  Paper,
  Stack,
  Text,
  ThemeIcon,
} from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { modals } from '@mantine/modals'
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconBarbell,
  IconChartLine,
  IconDots,
  IconDownload,
  IconExternalLink,
  IconHeadphones,
  IconHelpCircle,
  IconMusic,
  IconPhoto,
  IconPlayerPlay,
  IconSparkles,
  IconVideo,
  type Icon,
} from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router'

import { errorMessage, resolveFileUrl } from '@/api/client'
import {
  LEARN_CHILD_QUERY,
  formatDurationMs,
  useLearn,
  useLearnSection,
  useLearnSectionItem,
  useMediaItems,
  type MediaItem,
} from '@/api/learn'
import { AppBreadcrumbs } from '@/components/AppBreadcrumbs'
import { DescriptionText } from '@/components/DescriptionText'
import { LessonPlayerModal } from '@/media/LessonPlayerModal'
import { MediaViewer } from '@/media/MediaViewer'
import {
  CreateMediaItemButton,
  DeleteMediaItemMenuItem,
  EditMediaItemMenuItem,
} from '@/pages/learn/actions/MediaItemActions'
import { ToggleMediaItemEnabledMenuItem } from '@/pages/learn/actions/ToggleEnabledActions'
import { ReadinessAlert } from '@/pages/learn/ReadinessAlert'
import { HiddenBadge } from '@/pages/learn/HiddenBadge'

/** Icon + colour per known media type; unknown types fall back to a generic icon. */
const MEDIA_TYPE_META: Record<string, { icon: Icon; color: string }> = {
  VIDEO: { icon: IconVideo, color: 'red' },
  QUIZ: { icon: IconHelpCircle, color: 'grape' },
  EXERCISE: { icon: IconBarbell, color: 'teal' },
  TAB: { icon: IconMusic, color: 'orange' },
  BACKING_TRACK: { icon: IconHeadphones, color: 'cyan' },
  SONG_AI: { icon: IconSparkles, color: 'pink' },
  PROGRESSION: { icon: IconChartLine, color: 'indigo' },
}

export function LearnSectionItemDetailPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const params = useParams()
  const id = Number(params.id)
  const lsId = Number(params.lsId)
  const lsiId = Number(params.lsiId)

  const narrow = useMediaQuery('(max-width: 47.99em)') ?? false

  // Ancestor names for the breadcrumb trail (both cached from the drill-down).
  const { data: learn } = useLearn(id)
  const { data: section } = useLearnSection(id, lsId)
  const { data: item, isLoading, error } = useLearnSectionItem(id, lsId, lsiId)
  const {
    data: mediaData,
    isLoading: mediaLoading,
  } = useMediaItems(id, lsId, lsiId, LEARN_CHILD_QUERY)
  const media = mediaData?.items ?? []

  // Media is owner-guarded on the Learn at the top of the trail, not on itself.
  const ownerUid = learn?.ownerUser?.uid ?? null

  // Pin content-heavy modals at their full available height (the same cap
  // Mantine already uses: viewport minus the y-offset top and bottom) instead
  // of letting them shrink to fit. The dialog then stays one size as its
  // content changes — media type, quiz tab, builder step — and anything long
  // scrolls inside the body rather than resizing the whole modal. Skipped when
  // full screen (narrow), which is already 100% tall.
  const tallModalStyles = {
    content: {
      display: 'flex',
      flexDirection: 'column' as const,
      ...(narrow ? {} : { height: 'calc(100dvh - var(--modal-y-offset, 5dvh) * 2)' }),
    },
    body: { flex: 1, minHeight: 0, overflowY: 'auto' as const },
  }

  // Wide because the quiz builder lives in here, and full screen on a phone
  // rather than a dense form inside a scrolling box. Not closable by clicking
  // away: a file upload is in flight between Save and the item actually
  // existing, and losing the form there orphans the upload.
  const mediaModalProps = {
    size: 'xl',
    fullScreen: narrow,
    closeOnClickOutside: false,
    styles: tallModalStyles,
  } as const

  const openPreview = (mediaItem: MediaItem) =>
    modals.open({
      title: t('learn.mediaPreviewTitle'),
      size: 'xl',
      fullScreen: narrow,
      styles: tallModalStyles,
      children: <MediaViewer media={mediaItem} />,
    })

  const openLesson = () =>
    modals.open({
      title: t('learn.lessonPlayerTitle', { name: item?.name ?? '' }),
      size: 'xl',
      fullScreen: narrow,
      styles: tallModalStyles,
      children: <LessonPlayerModal media={media} />,
    })

  if (isLoading) {
    return (
      <Center py="xl">
        <Loader />
      </Center>
    )
  }

  if (error || !item) {
    return (
      <Stack gap="md" maw={520}>
        <Alert color="red" icon={<IconAlertTriangle size={18} />} title={t('learn.mediaNotFound')}>
          {error ? errorMessage(error) : null}
        </Alert>
        <Button
          variant="light"
          leftSection={<IconArrowLeft size={16} />}
          onClick={() => void navigate(`/learn/${id}/section/${lsId}`)}
        >
          {t('common.back')}
        </Button>
      </Stack>
    )
  }

  return (
    <Stack gap="lg">
      <AppBreadcrumbs
        items={[
          { label: t('nav.learn'), to: '/learn' },
          { label: learn?.name ?? '…', to: `/learn/${id}` },
          { label: section?.name ?? '…', to: `/learn/${id}/section/${lsId}` },
          { label: item.name },
        ]}
      />

      <div style={{ minWidth: 0 }}>
        {/* Names come from operators and are sometimes one long unbroken string;
            without this the heading refuses to wrap and widens the whole page. */}
        <Group gap="sm" wrap="wrap">
          <Text fz={26} fw={600} lh={1.2} style={{ overflowWrap: 'anywhere' }}>
            {item.name}
          </Text>
          <HiddenBadge isEnable={item.isEnable} />
        </Group>
        {item.description && <DescriptionText mt={4}>{item.description}</DescriptionText>}
      </div>

      <ReadinessAlert
        learnId={id}
        sectionId={lsId}
        sectionItemId={lsiId}
        ownerUid={ownerUid}
        modalProps={mediaModalProps}
      />

      <div>
        <Group justify="space-between" align="center" mb="sm" wrap="wrap">
          <Text fw={600}>
            {t('learn.media')}{' '}
            <Text span c="dimmed" fw={400}>
              ({media.length})
            </Text>
          </Text>
          <Group gap="xs" wrap="wrap">
            {media.length > 0 && (
              <Button
                variant="subtle"
                size="compact-sm"
                leftSection={<IconPlayerPlay size={16} />}
                onClick={openLesson}
              >
                {t('learn.playLesson')}
              </Button>
            )}
            <CreateMediaItemButton
              learnId={id}
              sectionId={lsId}
              sectionItemId={lsiId}
              ownerUid={ownerUid}
              modalProps={mediaModalProps}
              existingIds={media.map((mediaItem) => mediaItem.id)}
            />
          </Group>
        </Group>

        <Paper p={media.length > 0 ? 'xs' : 'xl'}>
          {mediaLoading ? (
            <Center py="lg">
              <Loader size="sm" />
            </Center>
          ) : media.length === 0 ? (
            <Stack align="center" gap="xs">
              <ThemeIcon variant="light" color="gray" size={44} radius="xl">
                <IconPhoto size={22} />
              </ThemeIcon>
              <Text c="dimmed" fz="sm">
                {t('learn.noMedia')}
              </Text>
            </Stack>
          ) : (
            <Stack gap={2}>
              {media.map((mediaItem) => {
                const meta = mediaItem.mediaType ? MEDIA_TYPE_META[mediaItem.mediaType] : undefined
                const TypeIcon = meta?.icon ?? IconPhoto
                // Every type has a viewer now (video/audio/tab/quiz/file), so
                // anything with a file can be previewed read-only.
                const previewable = Boolean(mediaItem.fileUrl)
                return (
                  <Group
                    key={mediaItem.id}
                    justify="space-between"
                    wrap="nowrap"
                    gap="sm"
                    px="xs"
                    py={8}
                  >
                    <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
                      <ThemeIcon variant="light" color={meta?.color ?? 'gray'} size={34} radius="md">
                        <TypeIcon size={18} />
                      </ThemeIcon>
                      <div style={{ minWidth: 0 }}>
                        <Text fz="sm" truncate>
                          {mediaItem.name}
                        </Text>
                        <Group gap={6} wrap="wrap">
                          <Badge size="xs" variant="light" color={meta?.color ?? 'gray'}>
                            {mediaItem.mediaType}
                          </Badge>
                          {/* Only shown when on: "not downloadable" is the
                              default and does not need saying on every row. */}
                          <HiddenBadge isEnable={mediaItem.isEnable} />
                          {mediaItem.canDownload && (
                            <Badge
                              size="xs"
                              variant="light"
                              color="blue"
                              leftSection={<IconDownload size={11} />}
                            >
                              {t('learn.mediaDownloadable')}
                            </Badge>
                          )}
                          {mediaItem.durationMs != null && (
                            <Text fz="xs" c="dimmed">
                              {formatDurationMs(mediaItem.durationMs)}
                            </Text>
                          )}
                          {(mediaItem.tags ?? []).map((tag) => (
                            <Badge key={tag} size="xs" variant="outline" color="gray">
                              {tag}
                            </Badge>
                          ))}
                        </Group>
                      </div>
                    </Group>
                    <Group gap="xs" wrap="nowrap" style={{ flexShrink: 0 }}>
                      {mediaItem.fileUrl && (
                        <Anchor
                          href={resolveFileUrl(mediaItem.fileUrl)}
                          target="_blank"
                          rel="noreferrer"
                          fz="xs"
                          aria-label={t('learn.openFile')}
                          title={t('learn.openFile')}
                        >
                          <Group gap={4} component="span" wrap="nowrap">
                            <IconExternalLink size={14} />
                            {/* Raw media types are long — `INSTRUCTION_SECTION`
                                where the old label said "Instruction". Below
                                `sm` the link drops to its icon so the type
                                badge keeps the room to show in full. */}
                            <Text span fz="xs" visibleFrom="sm">
                              {t('learn.openFile')}
                            </Text>
                          </Group>
                        </Anchor>
                      )}
                      {/* The edit and delete items gate themselves, so the menu
                          always opens; preview is read-only and ungated. */}
                      <Menu position="bottom-end" withinPortal>
                        <Menu.Target>
                          <ActionIcon
                            variant="subtle"
                            color="gray"
                            aria-label={t('learn.mediaActions', { name: mediaItem.name })}
                          >
                            <IconDots size={16} />
                          </ActionIcon>
                        </Menu.Target>
                        <Menu.Dropdown>
                          {previewable && (
                            <Menu.Item
                              leftSection={<IconPlayerPlay size={16} />}
                              onClick={() => openPreview(mediaItem)}
                            >
                              {t('learn.mediaPreview')}
                            </Menu.Item>
                          )}
                          <EditMediaItemMenuItem
                            learnId={id}
                            sectionId={lsId}
                            sectionItemId={lsiId}
                            ownerUid={ownerUid}
                            modalProps={mediaModalProps}
                            mediaItem={mediaItem}
                          />
                          <ToggleMediaItemEnabledMenuItem
                            learnId={id}
                            sectionId={lsId}
                            sectionItemId={lsiId}
                            ownerUid={ownerUid}
                            mediaItem={mediaItem}
                          />
                          <DeleteMediaItemMenuItem
                            learnId={id}
                            sectionId={lsId}
                            sectionItemId={lsiId}
                            ownerUid={ownerUid}
                            mediaItem={mediaItem}
                          />
                        </Menu.Dropdown>
                      </Menu>
                    </Group>
                  </Group>
                )
              })}
            </Stack>
          )}
        </Paper>
      </div>
    </Stack>
  )
}
