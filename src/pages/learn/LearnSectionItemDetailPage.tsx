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
import { notifications } from '@mantine/notifications'
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconBarbell,
  IconChartLine,
  IconDots,
  IconExternalLink,
  IconHeadphones,
  IconHelpCircle,
  IconMusic,
  IconPencil,
  IconPhoto,
  IconPlayerPlay,
  IconPlus,
  IconSparkles,
  IconTrash,
  IconVideo,
  type Icon,
} from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router'

import { errorMessage, resolveFileUrl } from '@/api/client'
import {
  mediaTypeLabel,
  useDeleteMediaItem,
  useLearn,
  useLearnSection,
  useLearnSectionItem,
  useMediaItems,
  type MediaItem,
} from '@/api/learn'
import { AppBreadcrumbs } from '@/components/AppBreadcrumbs'
import { Restricted } from '@/auth/Restricted'
import { useRoles } from '@/auth/useRoles'
import { LessonPlayerModal } from '@/media/LessonPlayerModal'
import { MediaViewer } from '@/media/MediaViewer'
import { MediaFormModal } from '@/pages/learn/MediaFormModal'

const MEDIA_QUERY = { page: 1, limit: 100 }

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

/** Milliseconds → `m:ss`. */
function formatDuration(ms: number): string {
  const total = Math.round(ms / 1000)
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

export function LearnSectionItemDetailPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const params = useParams()
  const id = Number(params.id)
  const lsId = Number(params.lsId)
  const lsiId = Number(params.lsiId)

  const { can } = useRoles()
  const canManage = can('learn:manage')
  const narrow = useMediaQuery('(max-width: 47.99em)') ?? false

  // Ancestor names for the breadcrumb trail (both cached from the drill-down).
  const { data: learn } = useLearn(id)
  const { data: section } = useLearnSection(id, lsId)
  const { data: item, isLoading, error } = useLearnSectionItem(id, lsId, lsiId)
  const { data: mediaData, isLoading: mediaLoading } = useMediaItems(id, lsId, lsiId, MEDIA_QUERY)
  const media = mediaData?.items ?? []

  const deleteMedia = useDeleteMediaItem()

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

  const openAddMedia = () =>
    modals.open({
      title: t('learn.addMediaTitle'),
      ...mediaModalProps,
      children: (
        <MediaFormModal
          learnId={id}
          sectionId={lsId}
          sectionItemId={lsiId}
          existingIds={media.map((mediaItem) => mediaItem.id)}
        />
      ),
    })

  const openEdit = (mediaItem: MediaItem) =>
    modals.open({
      title: t('learn.editMediaTitle'),
      ...mediaModalProps,
      children: (
        <MediaFormModal learnId={id} sectionId={lsId} sectionItemId={lsiId} item={mediaItem} />
      ),
    })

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

  const confirmDelete = (mediaItem: MediaItem) =>
    modals.openConfirmModal({
      title: t('learn.deleteMediaTitle', { name: mediaItem.name }),
      children: <Text size="sm">{t('learn.deleteMediaBody')}</Text>,
      labels: { confirm: t('learn.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: () =>
        deleteMedia.mutate(
          { id, lsId, lsiId, miId: mediaItem.id },
          {
            onSuccess: () =>
              notifications.show({
                title: t('learn.mediaDeleted'),
                message: mediaItem.name,
                color: 'teal',
              }),
            onError: (err) =>
              notifications.show({
                title: t('learn.mediaDeleteFailed'),
                message: errorMessage(err),
                color: 'red',
              }),
          },
        ),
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
        <Text fz={26} fw={600} lh={1.2}>
          {item.name}
        </Text>
        {item.description && (
          <Text c="dimmed" fz="sm" mt={4}>
            {item.description}
          </Text>
        )}
      </div>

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
            <Restricted feature="learn:manage">
              <Button
                variant="light"
                size="compact-sm"
                leftSection={<IconPlus size={16} />}
                onClick={openAddMedia}
              >
                {t('learn.addMedia')}
              </Button>
            </Restricted>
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
                            {mediaTypeLabel(mediaItem.mediaType, t)}
                          </Badge>
                          {mediaItem.durationMs != null && (
                            <Text fz="xs" c="dimmed">
                              {formatDuration(mediaItem.durationMs)}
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
                        >
                          <Group gap={4} component="span" wrap="nowrap">
                            <IconExternalLink size={14} />
                            {t('learn.openFile')}
                          </Group>
                        </Anchor>
                      )}
                      {/* Previewing a quiz is read-only, so the menu is worth
                          showing even without manage rights. */}
                      {(canManage || previewable) && (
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
                            {canManage && (
                              <>
                                <Menu.Item
                                  leftSection={<IconPencil size={16} />}
                                  onClick={() => openEdit(mediaItem)}
                                >
                                  {t('learn.edit')}
                                </Menu.Item>
                                <Menu.Item
                                  color="red"
                                  leftSection={<IconTrash size={16} />}
                                  onClick={() => confirmDelete(mediaItem)}
                                >
                                  {t('learn.delete')}
                                </Menu.Item>
                              </>
                            )}
                          </Menu.Dropdown>
                        </Menu>
                      )}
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
