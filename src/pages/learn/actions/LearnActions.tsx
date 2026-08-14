import { Button, Menu, type ButtonProps, type MenuItemProps } from '@mantine/core'
import { modals } from '@mantine/modals'
import { IconPencil, IconPlus, IconTags, IconTrash } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

import type { Learn } from '@/api/learn'
import { Restricted } from '@/auth/Restricted'
import { DeleteLearnModal } from '@/pages/learn/DeleteLearnModal'
import { LearnAttributesModal } from '@/pages/learn/LearnAttributesModal'
import { useCanManageLearnAttributes } from '@/pages/learn/useCanManageLearnAttributes'
import { LearnFormModal } from '@/pages/learn/LearnFormModal'

/**
 * Every operator action on a Learn, one component each.
 *
 * Each component owns the whole action: which server operation it maps to, who
 * must own the Learn for it to be allowed, what confirmation it opens and what
 * request it ends up making. A page places `<DeleteLearnMenuItem learn={learn} />`
 * and is done — it cannot pick the wrong permission for the wrong request,
 * because it never names either.
 *
 * Container variants (menu item vs button) are separate components rather than
 * one polymorphic component: only the presentation differs, and a `Menu.Item`
 * and a `Button` genuinely want different props. The shared part is the hook.
 */

/*
 * On ownership: `updateLearn` / `deleteLearn` and everything nested under a
 * Learn carry an `owner: learn` guard, so the manifest's `allowed` only says the
 * caller may edit *some* Learn. Passing `ownerUid` is what narrows it to this
 * one; the `CAP /learn/manage-any` bypass is applied inside `decide()`, so no
 * component has to remember to declare it.
 */

function useOpenEditLearn(learn: Learn) {
  const { t } = useTranslation()
  return () =>
    modals.open({
      title: t('learn.editTitle'),
      children: <LearnFormModal learn={learn} />,
    })
}

function useOpenDeleteLearn(learn: Learn, onDeleted?: () => void) {
  const { t } = useTranslation()
  return () =>
    modals.open({
      title: t('learn.deleteTitle', { name: learn.name }),
      children: <DeleteLearnModal learn={learn} onDeleted={onDeleted} />,
    })
}

/** `PUT /v1/learn` — only `authenticated`, so any signed-in caller may create. */
export function CreateLearnButton({
  onCreated,
  ...rest
}: { onCreated?: (learn: Learn) => void } & ButtonProps) {
  const { t } = useTranslation()

  const open = () =>
    modals.open({
      title: t('learn.new'),
      children: <LearnFormModal onCreated={onCreated} />,
    })

  return (
    <Restricted operation="createLearn">
      <Button leftSection={<IconPlus size={16} />} onClick={open} {...rest}>
        {t('learn.new')}
      </Button>
    </Restricted>
  )
}

/**
 * The attribute taxonomy is `restricted` server side and has nothing to do with
 * owning a Learn — a creator who authors content still cannot redefine the
 * vocabulary it is tagged with.
 *
 * Hidden rather than disabled for exactly that reason: it is not a door this
 * caller could walk through by owning the right record, so showing it greyed
 * out would only advertise a feature that is not theirs. See
 * `useCanManageLearnAttributes`.
 */
export function ManageLearnAttributesButton(props: ButtonProps) {
  const { t } = useTranslation()
  const canManage = useCanManageLearnAttributes()

  const open = () =>
    modals.open({ title: t('learn.attributesTitle'), children: <LearnAttributesModal /> })

  if (!canManage) return null

  return (
    <Button variant="default" leftSection={<IconTags size={16} />} onClick={open} {...props}>
      {t('learn.manageAttributes')}
    </Button>
  )
}

export function EditLearnMenuItem({
  learn,
  ...rest
}: { learn: Learn } & Omit<MenuItemProps, 'onClick' | 'children'>) {
  const { t } = useTranslation()
  const open = useOpenEditLearn(learn)

  return (
    <Restricted
      operation="updateLearn"
      ownerUid={learn.ownerUser?.uid ?? null}
    >
      <Menu.Item leftSection={<IconPencil size={16} />} onClick={open} {...rest}>
        {t('learn.edit')}
      </Menu.Item>
    </Restricted>
  )
}

export function EditLearnButton({ learn, ...rest }: { learn: Learn } & ButtonProps) {
  const { t } = useTranslation()
  const open = useOpenEditLearn(learn)

  return (
    <Restricted operation="updateLearn" ownerUid={learn.ownerUser?.uid ?? null}>
      <Button variant="default" leftSection={<IconPencil size={16} />} onClick={open} {...rest}>
        {t('learn.edit')}
      </Button>
    </Restricted>
  )
}

/**
 * Drop-in for the hand-written delete menu item.
 *
 * The request, the typed-name confirmation and its notifications already live
 * in `DeleteLearnModal` — that modal *is* the action body — so this only adds
 * the permission and the opening.
 */
export function DeleteLearnMenuItem({
  learn,
  onDeleted,
  ...rest
}: { learn: Learn; onDeleted?: () => void } & Omit<MenuItemProps, 'onClick' | 'children'>) {
  const { t } = useTranslation()
  const open = useOpenDeleteLearn(learn, onDeleted)

  return (
    <Restricted operation="deleteLearn" ownerUid={learn.ownerUser?.uid ?? null}>
      <Menu.Item color="red" leftSection={<IconTrash size={16} />} onClick={open} {...rest}>
        {t('learn.delete')}
      </Menu.Item>
    </Restricted>
  )
}
