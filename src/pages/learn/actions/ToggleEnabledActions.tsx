import { Menu, Text, type MenuItemProps } from '@mantine/core'
import { modals } from '@mantine/modals'
import { IconEye, IconEyeOff } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

import {
  useSetLearnIsEnable,
  useSetLearnSectionIsEnable,
  useSetLearnSectionItemIsEnable,
  useSetMediaItemIsEnable,
  type Learn,
  type LearnSection,
  type LearnSectionItem,
  type MediaItem,
} from '@/api/learn'
import { useAction } from '@/auth/authz/useAction'
import { Restricted } from '@/auth/Restricted'
import type { OperationId } from '@/auth/authz/operations'

/**
 * Show or hide content at each of the four levels.
 *
 * Hiding is not deleting: the row stays in the catalogue and keeps its
 * children, learners just stop seeing it. That distinction is the whole point
 * of these actions — until now the only way to take something down was to
 * delete it.
 *
 * Every one of these is guarded on `owner: learn`, exactly like edit and
 * delete, so they take the same `ownerUid` the other actions on the page
 * already have.
 */

interface ToggleProps extends Omit<MenuItemProps, 'onClick' | 'children'> {
  /** uid of the owning Learn. Omit while it is still loading. */
  ownerUid?: string | null
}

/** Everything the four differ by, so the shared item below stays one piece. */
function ToggleMenuItem({
  enabled,
  operation,
  ownerUid,
  run,
  reason,
  ...rest
}: ToggleProps & {
  enabled: boolean
  operation: OperationId
  run: () => void
  reason?: string
}) {
  const { t } = useTranslation()

  return (
    <Restricted operation={operation} ownerUid={ownerUid} reason={reason}>
      <Menu.Item
        leftSection={enabled ? <IconEyeOff size={16} /> : <IconEye size={16} />}
        onClick={run}
        {...rest}
      >
        {enabled ? t('learn.hide') : t('learn.show')}
      </Menu.Item>
    </Restricted>
  )
}

export function ToggleLearnEnabledMenuItem({
  learn,
  ...rest
}: { learn: Learn } & Omit<ToggleProps, 'ownerUid'>) {
  const { t } = useTranslation()
  const mutation = useSetLearnIsEnable()
  const enabled = learn.isEnable !== false

  const action = useAction({
    operation: 'setLearnIsEnable',
    ownerUid: learn.ownerUser?.uid ?? null,
    mutation,
    variables: { id: learn.id, isEnable: !enabled },
    notify: {
      successTitle: t(enabled ? 'learn.hidden' : 'learn.shown'),
      successMessage: learn.name,
      failureTitle: t('learn.visibilityFailed'),
    },
    // Hiding a whole course is the one level worth a beat of thought — it takes
    // everything under it out of view at once.
    confirm: enabled
      ? (run) =>
          modals.openConfirmModal({
            title: t('learn.hideTitle', { name: learn.name }),
            children: <Text size="sm">{t('learn.hideLearnBody')}</Text>,
            labels: { confirm: t('learn.hide'), cancel: t('common.cancel') },
            onConfirm: run,
          })
      : undefined,
  })

  return (
    <ToggleMenuItem
      enabled={enabled}
      operation="setLearnIsEnable"
      ownerUid={learn.ownerUser?.uid ?? null}
      run={action.run}
      reason={action.reason}
      {...rest}
    />
  )
}

export function ToggleLearnSectionEnabledMenuItem({
  learnId,
  section,
  ownerUid,
  ...rest
}: ToggleProps & { learnId: number; section: LearnSection }) {
  const { t } = useTranslation()
  const mutation = useSetLearnSectionIsEnable()
  const enabled = section.isEnable !== false

  const action = useAction({
    operation: 'setLearnSectionIsEnable',
    ownerUid,
    mutation,
    variables: { id: learnId, lsId: section.id, isEnable: !enabled },
    notify: {
      successTitle: t(enabled ? 'learn.hidden' : 'learn.shown'),
      successMessage: section.name,
      failureTitle: t('learn.visibilityFailed'),
    },
    // The server does not cascade, so an operator who expects hiding a section
    // to hide its items would be wrong — and would only find out from a learner.
    confirm: enabled
      ? (run) =>
          modals.openConfirmModal({
            title: t('learn.hideTitle', { name: section.name }),
            children: <Text size="sm">{t('learn.hideNoCascade')}</Text>,
            labels: { confirm: t('learn.hide'), cancel: t('common.cancel') },
            onConfirm: run,
          })
      : undefined,
  })

  return (
    <ToggleMenuItem
      enabled={enabled}
      operation="setLearnSectionIsEnable"
      ownerUid={ownerUid}
      run={action.run}
      reason={action.reason}
      {...rest}
    />
  )
}

export function ToggleLearnSectionItemEnabledMenuItem({
  learnId,
  sectionId,
  item,
  ownerUid,
  ...rest
}: ToggleProps & { learnId: number; sectionId: number; item: LearnSectionItem }) {
  const { t } = useTranslation()
  const mutation = useSetLearnSectionItemIsEnable()
  const enabled = item.isEnable !== false

  const action = useAction({
    operation: 'setLearnSectionItemIsEnable',
    ownerUid,
    mutation,
    variables: { id: learnId, lsId: sectionId, lsiId: item.id, isEnable: !enabled },
    notify: {
      successTitle: t(enabled ? 'learn.hidden' : 'learn.shown'),
      successMessage: item.name,
      failureTitle: t('learn.visibilityFailed'),
    },
    confirm: enabled
      ? (run) =>
          modals.openConfirmModal({
            title: t('learn.hideTitle', { name: item.name }),
            children: <Text size="sm">{t('learn.hideNoCascade')}</Text>,
            labels: { confirm: t('learn.hide'), cancel: t('common.cancel') },
            onConfirm: run,
          })
      : undefined,
  })

  return (
    <ToggleMenuItem
      enabled={enabled}
      operation="setLearnSectionItemIsEnable"
      ownerUid={ownerUid}
      run={action.run}
      reason={action.reason}
      {...rest}
    />
  )
}

export function ToggleMediaItemEnabledMenuItem({
  learnId,
  sectionId,
  sectionItemId,
  mediaItem,
  ownerUid,
  ...rest
}: ToggleProps & {
  learnId: number
  sectionId: number
  sectionItemId: number
  mediaItem: MediaItem
}) {
  const { t } = useTranslation()
  const mutation = useSetMediaItemIsEnable()
  const enabled = mediaItem.isEnable !== false

  const action = useAction({
    operation: 'setMediaItemIsEnable',
    ownerUid,
    mutation,
    variables: {
      id: learnId,
      lsId: sectionId,
      lsiId: sectionItemId,
      miId: mediaItem.id,
      isEnable: !enabled,
    },
    notify: {
      successTitle: t(enabled ? 'learn.hidden' : 'learn.shown'),
      successMessage: mediaItem.name,
      failureTitle: t('learn.visibilityFailed'),
    },
    // A single file, trivially reversible from the same menu — no confirmation.
  })

  return (
    <ToggleMenuItem
      enabled={enabled}
      operation="setMediaItemIsEnable"
      ownerUid={ownerUid}
      run={action.run}
      reason={action.reason}
      {...rest}
    />
  )
}
