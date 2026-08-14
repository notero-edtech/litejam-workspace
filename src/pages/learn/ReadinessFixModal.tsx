import { Badge, Button, Group, Stack, Text, ThemeIcon } from '@mantine/core'
import { modals } from '@mantine/modals'
import { IconAlertTriangle, IconEyeOff, IconPhoto, IconPlus, IconTrash } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

import {
  LEARN_CHILD_QUERY,
  isUploadableType,
  useMediaItems,
  useDeleteMediaItem,
  useMediaTypes,
  useSetMediaItemIsEnable,
  type MediaItem,
  type ReadinessAction,
  type ReadinessFixPlan,
} from '@/api/learn'
import { useAction } from '@/auth/authz/useAction'
import { Restricted } from '@/auth/Restricted'
import { MediaFormModal } from '@/pages/learn/MediaFormModal'

/**
 * Carries out the fix the readiness checker suggested.
 *
 * The server does not just report a broken rule, it names a remedy: `fn` picks
 * the shape and `args` carries the values. This dispatches on that rather than
 * re-deriving what to do from the violation code, so a rule the backend tunes
 * later changes the dialog without changing this file.
 */

interface FixScope {
  learnId: number
  sectionId: number
  sectionItemId: number
  ownerUid?: string | null
  modalProps?: Parameters<typeof modals.open>[0]
}

/**
 * The media list is read from the query cache here rather than passed in from
 * the page. Mantine keeps modal children as the element it was handed, so a
 * prop would freeze at open time — the counter would never move and the dialog
 * would never notice it had been satisfied. Subscribing to the same query key
 * the page already uses costs no extra request and re-renders on every fix.
 */
function useScopedMedia({ learnId, sectionId, sectionItemId }: FixScope): MediaItem[] {
  const { data } = useMediaItems(learnId, sectionId, sectionItemId, LEARN_CHILD_QUERY)
  return data?.items ?? []
}

export function ReadinessFixModal({ plan, ...scope }: FixScope & { plan: ReadinessFixPlan }) {
  return plan.fn === 'reduceMediaType' ? (
    <ReduceMediaType plan={plan} {...scope} />
  ) : (
    <AddMediaTypes plan={plan} {...scope} />
  )
}

/* ------------------------------------------------------------------ reduce */

function ReduceMediaType({
  plan,
  ...scope
}: FixScope & { plan: Extract<ReadinessFixPlan, { fn: 'reduceMediaType' }> }) {
  const { t } = useTranslation()
  const media = useScopedMedia(scope)

  // Only enabled items count toward the cap — the endpoint says so outright,
  // which is why hiding one is offered alongside deleting it.
  const rows = plan.mediaItemIds
    .map((id) => media.find((item) => item.id === id))
    .filter((item): item is MediaItem => item !== undefined)
  const counted = rows.filter((item) => item.isEnable !== false).length
  const excess = counted - plan.keep

  // The list refreshes underneath as each action lands, so the dialog closes
  // itself the moment the rule is satisfied rather than waiting to be dismissed.
  if (excess <= 0) {
    return (
      <Stack gap="md">
        <Text fz="sm">{t('learn.readinessResolved')}</Text>
        <Group justify="flex-end">
          <Button onClick={() => modals.closeAll()}>{t('common.back')}</Button>
        </Group>
      </Stack>
    )
  }

  return (
    <Stack gap="md">
      <div>
        <Text fz="sm">
          {t('learn.readinessKeep', {
            type: plan.mediaType,
            count: counted,
            keep: plan.keep,
          })}
        </Text>
        <Text fz="sm" c="orange" fw={500} mt={4}>
          {t('learn.readinessRemaining', { count: excess })}
        </Text>
      </div>

      <Stack gap={2}>
        {rows.map((item) => (
          <FixRow key={item.id} item={item} actions={plan.actions} {...scope} />
        ))}
      </Stack>

      <Group justify="flex-end">
        <Button variant="default" onClick={() => modals.closeAll()}>
          {t('common.cancel')}
        </Button>
      </Group>
    </Stack>
  )
}

function FixRow({
  item,
  actions,
  learnId,
  sectionId,
  sectionItemId,
  ownerUid,
}: Omit<FixScope, 'media' | 'modalProps'> & { item: MediaItem; actions: ReadinessAction[] }) {
  const { t } = useTranslation()
  const hidden = item.isEnable === false

  const ids = { id: learnId, lsId: sectionId, lsiId: sectionItemId, miId: item.id }

  const hide = useAction({
    operation: 'setMediaItemIsEnable',
    ownerUid,
    mutation: useSetMediaItemIsEnable(),
    variables: { ...ids, isEnable: false },
    notify: {
      successTitle: t('learn.hidden'),
      successMessage: item.name,
      failureTitle: t('learn.visibilityFailed'),
    },
  })

  const remove = useAction({
    operation: 'deleteMediaItem',
    ownerUid,
    mutation: useDeleteMediaItem(),
    variables: ids,
    notify: {
      successTitle: t('learn.mediaDeleted'),
      successMessage: item.name,
      failureTitle: t('learn.mediaDeleteFailed'),
    },
    // Deleting from here is as final as deleting from the media list, so it
    // asks in the same way.
    confirm: (run) =>
      modals.openConfirmModal({
        title: t('learn.deleteMediaTitle', { name: item.name }),
        children: <Text size="sm">{t('learn.deleteMediaBody')}</Text>,
        labels: { confirm: t('learn.delete'), cancel: t('common.cancel') },
        confirmProps: { color: 'red' },
        onConfirm: run,
      }),
  })

  return (
    <Group justify="space-between" wrap="nowrap" gap="sm" px="xs" py={6}>
      {/* min-width: 0 or a long file name pushes the buttons off a narrow screen. */}
      <Group gap="xs" wrap="nowrap" style={{ minWidth: 0, flex: 1 }}>
        <ThemeIcon variant="light" color="gray" size={28} radius="md" style={{ flexShrink: 0 }}>
          <IconPhoto size={15} />
        </ThemeIcon>
        <Text fz="sm" truncate style={{ minWidth: 0 }}>
          {item.name}
        </Text>
        {hidden && (
          <Badge size="xs" variant="light" color="gray" style={{ flexShrink: 0 }}>
            {t('learn.hiddenBadge')}
          </Badge>
        )}
      </Group>

      <Group gap="xs" wrap="nowrap" style={{ flexShrink: 0 }}>
        {actions.includes('DISABLE') && !hidden && (
          <Restricted operation="setMediaItemIsEnable" ownerUid={ownerUid} reason={hide.reason}>
            <Button
              size="compact-xs"
              variant="default"
              leftSection={<IconEyeOff size={13} />}
              onClick={hide.run}
            >
              {t('learn.hide')}
            </Button>
          </Restricted>
        )}
        {actions.includes('DELETE') && (
          <Restricted operation="deleteMediaItem" ownerUid={ownerUid} reason={remove.reason}>
            <Button
              size="compact-xs"
              variant="subtle"
              color="red"
              leftSection={<IconTrash size={13} />}
              onClick={remove.run}
            >
              {t('learn.delete')}
            </Button>
          </Restricted>
        )}
      </Group>
    </Group>
  )
}

/* --------------------------------------------------------------------- add */

function AddMediaTypes({
  plan,
  modalProps,
  ...scope
}: FixScope & { plan: Extract<ReadinessFixPlan, { fn: 'addMediaTypes' }> }) {
  const { t } = useTranslation()
  const { data: mediaTypes } = useMediaTypes()
  const media = useScopedMedia({ ...scope, modalProps })

  const openForm = (type: string) =>
    modals.open({
      title: t('learn.addMediaTitle'),
      ...modalProps,
      children: (
        <MediaFormModal
          learnId={scope.learnId}
          sectionId={scope.sectionId}
          sectionItemId={scope.sectionItemId}
          initialMediaType={type}
          existingIds={media.map((item) => item.id)}
        />
      ),
    })

  return (
    <Stack gap="md">
      <Text fz="sm">{t('learn.readinessAddIntro')}</Text>

      <Stack gap={2}>
        {plan.mediaTypes.map((type) => {
          const info = mediaTypes?.find((candidate) => candidate.key === type)
          // A type with an empty MIME allow-list cannot be uploaded at all, so
          // offering the form would open it on a type it refuses to select.
          const uploadable = info ? isUploadableType(info) : false

          return (
            <Group key={type} justify="space-between" wrap="nowrap" gap="sm" px="xs" py={6}>
              <Group gap="xs" wrap="nowrap" style={{ minWidth: 0, flex: 1 }}>
                <ThemeIcon
                  variant="light"
                  color="orange"
                  size={28}
                  radius="md"
                  style={{ flexShrink: 0 }}
                >
                  <IconAlertTriangle size={15} />
                </ThemeIcon>
                <Text fz="sm" truncate style={{ minWidth: 0 }}>
                  {type}
                </Text>
              </Group>

              <Restricted
                operation="matchMediaItem"
                ownerUid={scope.ownerUid}
                disabled={!uploadable}
                reason={uploadable ? undefined : t('learn.readinessTypeNotUploadable')}
              >
                <Button
                  size="compact-xs"
                  variant="light"
                  leftSection={<IconPlus size={13} />}
                  onClick={() => openForm(type)}
                  style={{ flexShrink: 0 }}
                >
                  {t('learn.readinessAddType')}
                </Button>
              </Restricted>
            </Group>
          )
        })}
      </Stack>

      <Group justify="flex-end">
        <Button variant="default" onClick={() => modals.closeAll()}>
          {t('common.cancel')}
        </Button>
      </Group>
    </Stack>
  )
}
