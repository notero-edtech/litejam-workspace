import { Button, Menu, Text, type ButtonProps, type MenuItemProps } from '@mantine/core'
import { modals, type ModalSettings } from '@mantine/modals'
import { IconPencil, IconPlus, IconTrash } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

import { useDeleteMediaItem, type MediaItem } from '@/api/learn'
import { useAction } from '@/auth/authz/useAction'
import { Restricted } from '@/auth/Restricted'
import { MediaFormModal } from '@/pages/learn/MediaFormModal'

/**
 * Media actions. Owner-guarded through the parent Learn, like everything else
 * nested under one.
 *
 * The media form is sized and made non-dismissable by the page that hosts it
 * (a file upload is in flight between Save and the item existing), so those
 * modal settings arrive as a prop rather than being duplicated here.
 */

interface MediaScope {
  learnId: number
  sectionId: number
  sectionItemId: number
  /** uid of the parent Learn's owner. Omit while it is still loading. */
  ownerUid?: string | null
  /** Presentation settings for the media form modal, from the host page. */
  modalProps?: ModalSettings
}

export function CreateMediaItemButton({
  learnId,
  sectionId,
  sectionItemId,
  ownerUid,
  modalProps,
  existingIds,
  ...rest
}: MediaScope & { existingIds: number[] } & ButtonProps) {
  const { t } = useTranslation()

  const open = () =>
    modals.open({
      title: t('learn.addMediaTitle'),
      ...modalProps,
      children: (
        <MediaFormModal
          learnId={learnId}
          sectionId={sectionId}
          sectionItemId={sectionItemId}
          existingIds={existingIds}
        />
      ),
    })

  return (
    <Restricted operation="updateMediaItem" ownerUid={ownerUid}>
      <Button
        variant="light"
        size="compact-sm"
        leftSection={<IconPlus size={16} />}
        onClick={open}
        {...rest}
      >
        {t('learn.addMedia')}
      </Button>
    </Restricted>
  )
}

export function EditMediaItemMenuItem({
  learnId,
  sectionId,
  sectionItemId,
  ownerUid,
  modalProps,
  mediaItem,
  ...rest
}: MediaScope & { mediaItem: MediaItem } & Omit<MenuItemProps, 'onClick' | 'children'>) {
  const { t } = useTranslation()

  const open = () =>
    modals.open({
      title: t('learn.editMediaTitle'),
      ...modalProps,
      children: (
        <MediaFormModal
          learnId={learnId}
          sectionId={sectionId}
          sectionItemId={sectionItemId}
          item={mediaItem}
        />
      ),
    })

  return (
    <Restricted operation="updateMediaItem" ownerUid={ownerUid}>
      <Menu.Item leftSection={<IconPencil size={16} />} onClick={open} {...rest}>
        {t('learn.edit')}
      </Menu.Item>
    </Restricted>
  )
}

export function DeleteMediaItemMenuItem({
  learnId,
  sectionId,
  sectionItemId,
  ownerUid,
  mediaItem,
  onDeleted,
  ...rest
}: MediaScope & {
  mediaItem: MediaItem
  onDeleted?: () => void
} & Omit<MenuItemProps, 'onClick' | 'children'>) {
  const { t } = useTranslation()
  const deleteMedia = useDeleteMediaItem()

  const action = useAction({
    operation: 'deleteMediaItem',
    ownerUid,
    mutation: deleteMedia,
    variables: { id: learnId, lsId: sectionId, lsiId: sectionItemId, miId: mediaItem.id },
    notify: {
      successTitle: t('learn.mediaDeleted'),
      successMessage: mediaItem.name,
      failureTitle: t('learn.mediaDeleteFailed'),
    },
    confirm: (run) =>
      modals.openConfirmModal({
        title: t('learn.deleteMediaTitle', { name: mediaItem.name }),
        children: <Text size="sm">{t('learn.deleteMediaBody')}</Text>,
        labels: { confirm: t('learn.delete'), cancel: t('common.cancel') },
        confirmProps: { color: 'red' },
        onConfirm: run,
      }),
    onDone: onDeleted,
  })

  return (
    <Restricted operation="deleteMediaItem" ownerUid={ownerUid} reason={action.reason}>
      <Menu.Item color="red" leftSection={<IconTrash size={16} />} onClick={action.run} {...rest}>
        {t('learn.delete')}
      </Menu.Item>
    </Restricted>
  )
}
