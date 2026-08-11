import { Button, Menu, Text, type ButtonProps, type MenuItemProps } from '@mantine/core'
import { modals } from '@mantine/modals'
import { IconPencil, IconPlus, IconTrash } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

import { useDeleteLearnSection, type LearnSection } from '@/api/learn'
import { useAction } from '@/auth/authz/useAction'
import { Restricted } from '@/auth/Restricted'
import { SectionFormModal } from '@/pages/learn/SectionFormModal'

/**
 * Section actions. Every one is `owner: learn`-guarded, and the owner is the
 * *parent Learn's* owner — sections have no owner of their own — so callers
 * pass the Learn's `ownerUser.uid` down.
 */

interface SectionScope {
  learnId: number
  /** uid of the parent Learn's owner. Omit while it is still loading. */
  ownerUid?: string | null
}

export function CreateLearnSectionButton({
  learnId,
  ownerUid,
  ...rest
}: SectionScope & ButtonProps) {
  const { t } = useTranslation()

  const open = () =>
    modals.open({
      title: t('learn.addSectionTitle'),
      children: <SectionFormModal learnId={learnId} />,
    })

  return (
    <Restricted operation="createLearnSection" ownerUid={ownerUid}>
      <Button
        variant="light"
        size="compact-sm"
        leftSection={<IconPlus size={16} />}
        onClick={open}
        {...rest}
      >
        {t('learn.addSection')}
      </Button>
    </Restricted>
  )
}

function useOpenEditSection(learnId: number, section: LearnSection) {
  const { t } = useTranslation()
  return () =>
    modals.open({
      title: t('learn.editSectionTitle'),
      children: <SectionFormModal learnId={learnId} section={section} />,
    })
}

export function EditLearnSectionMenuItem({
  learnId,
  ownerUid,
  section,
  ...rest
}: SectionScope & { section: LearnSection } & Omit<MenuItemProps, 'onClick' | 'children'>) {
  const { t } = useTranslation()
  const open = useOpenEditSection(learnId, section)

  return (
    <Restricted operation="updateLearnSection" ownerUid={ownerUid}>
      <Menu.Item leftSection={<IconPencil size={16} />} onClick={open} {...rest}>
        {t('learn.edit')}
      </Menu.Item>
    </Restricted>
  )
}

export function EditLearnSectionButton({
  learnId,
  ownerUid,
  section,
  ...rest
}: SectionScope & { section: LearnSection } & ButtonProps) {
  const { t } = useTranslation()
  const open = useOpenEditSection(learnId, section)

  return (
    <Restricted operation="updateLearnSection" ownerUid={ownerUid}>
      <Button variant="default" leftSection={<IconPencil size={16} />} onClick={open} {...rest}>
        {t('learn.edit')}
      </Button>
    </Restricted>
  )
}

/**
 * Unlike the Learn delete, there is no dedicated modal for a section — the
 * confirmation, the request and its notifications were inlined at each call
 * site. `useAction` is what those collapse into.
 */
export function DeleteLearnSectionMenuItem({
  learnId,
  ownerUid,
  section,
  onDeleted,
  ...rest
}: SectionScope & {
  section: LearnSection
  onDeleted?: () => void
} & Omit<MenuItemProps, 'onClick' | 'children'>) {
  const { t } = useTranslation()
  const deleteSection = useDeleteLearnSection()

  const action = useAction({
    operation: 'deleteLearnSection',
    ownerUid,
    mutation: deleteSection,
    variables: { id: learnId, lsId: section.id },
    notify: {
      successTitle: t('learn.sectionDeleted'),
      successMessage: section.name,
      failureTitle: t('learn.sectionDeleteFailed'),
    },
    confirm: (run) =>
      modals.openConfirmModal({
        title: t('learn.deleteSectionTitle', { name: section.name }),
        children: <Text size="sm">{t('learn.deleteSectionBody')}</Text>,
        labels: { confirm: t('learn.delete'), cancel: t('common.cancel') },
        confirmProps: { color: 'red' },
        onConfirm: run,
      }),
    onDone: onDeleted,
  })

  // The CAP /learn/manage-any bypass is applied inside decide(), so there is
  // nothing to declare here beyond the operation and who owns the Learn.
  return (
    <Restricted operation="deleteLearnSection" ownerUid={ownerUid} reason={action.reason}>
      <Menu.Item color="red" leftSection={<IconTrash size={16} />} onClick={action.run} {...rest}>
        {t('learn.delete')}
      </Menu.Item>
    </Restricted>
  )
}
