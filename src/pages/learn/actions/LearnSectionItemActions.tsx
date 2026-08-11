import { Button, Menu, Text, type ButtonProps, type MenuItemProps } from '@mantine/core'
import { modals } from '@mantine/modals'
import { IconPencil, IconPlus, IconTrash } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

import { useDeleteLearnSectionItem, type LearnSectionItem } from '@/api/learn'
import { useAction } from '@/auth/authz/useAction'
import { Restricted } from '@/auth/Restricted'
import { SectionItemFormModal } from '@/pages/learn/SectionItemFormModal'

/**
 * Section-item actions. As with sections, the `owner: learn` guard points at
 * the parent Learn's owner, which the page passes down.
 */

interface SectionItemScope {
  learnId: number
  sectionId: number
  /** uid of the parent Learn's owner. Omit while it is still loading. */
  ownerUid?: string | null
}

export function CreateLearnSectionItemButton({
  learnId,
  sectionId,
  ownerUid,
  ...rest
}: SectionItemScope & ButtonProps) {
  const { t } = useTranslation()

  const open = () =>
    modals.open({
      title: t('learn.addItemTitle'),
      children: <SectionItemFormModal learnId={learnId} sectionId={sectionId} />,
    })

  return (
    <Restricted operation="createLearnSectionItem" ownerUid={ownerUid}>
      <Button
        variant="light"
        size="compact-sm"
        leftSection={<IconPlus size={16} />}
        onClick={open}
        {...rest}
      >
        {t('learn.addItem')}
      </Button>
    </Restricted>
  )
}

export function EditLearnSectionItemMenuItem({
  learnId,
  sectionId,
  ownerUid,
  item,
  ...rest
}: SectionItemScope & { item: LearnSectionItem } & Omit<MenuItemProps, 'onClick' | 'children'>) {
  const { t } = useTranslation()

  const open = () =>
    modals.open({
      title: t('learn.editItemTitle'),
      children: <SectionItemFormModal learnId={learnId} sectionId={sectionId} item={item} />,
    })

  return (
    <Restricted operation="updateLearnSectionItem" ownerUid={ownerUid}>
      <Menu.Item leftSection={<IconPencil size={16} />} onClick={open} {...rest}>
        {t('learn.edit')}
      </Menu.Item>
    </Restricted>
  )
}

export function DeleteLearnSectionItemMenuItem({
  learnId,
  sectionId,
  ownerUid,
  item,
  onDeleted,
  ...rest
}: SectionItemScope & {
  item: LearnSectionItem
  onDeleted?: () => void
} & Omit<MenuItemProps, 'onClick' | 'children'>) {
  const { t } = useTranslation()
  const deleteItem = useDeleteLearnSectionItem()

  const action = useAction({
    operation: 'deleteLearnSectionItem',
    ownerUid,
    mutation: deleteItem,
    variables: { id: learnId, lsId: sectionId, lsiId: item.id },
    notify: {
      successTitle: t('learn.itemDeleted'),
      successMessage: item.name,
      failureTitle: t('learn.itemDeleteFailed'),
    },
    confirm: (run) =>
      modals.openConfirmModal({
        title: t('learn.deleteItemTitle', { name: item.name }),
        children: <Text size="sm">{t('learn.deleteItemBody')}</Text>,
        labels: { confirm: t('learn.delete'), cancel: t('common.cancel') },
        confirmProps: { color: 'red' },
        onConfirm: run,
      }),
    onDone: onDeleted,
  })

  return (
    <Restricted operation="deleteLearnSectionItem" ownerUid={ownerUid} reason={action.reason}>
      <Menu.Item color="red" leftSection={<IconTrash size={16} />} onClick={action.run} {...rest}>
        {t('learn.delete')}
      </Menu.Item>
    </Restricted>
  )
}
