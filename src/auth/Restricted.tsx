import { cloneElement, type MouseEvent, type ReactElement } from 'react'
import { Tooltip } from '@mantine/core'
import { useTranslation } from 'react-i18next'

import type { Feature } from '@/auth/access'
import type { CapabilityKey, OperationId } from '@/auth/authz/operations'
import { useAuthz } from '@/auth/authz/useAuthz'
import { useRoles } from '@/auth/useRoles'

interface RestrictedProps {
  /**
   * Gate on a server operation (`deleteLearn`, `listUsers`, …), checked against
   * the manifest. This is the precise form — prefer it over `feature`.
   */
  operation?: OperationId
  /**
   * Only meaningful when `operation` declares an `owner` guard: the uid of
   * whoever owns the thing being acted on. Omit it, or pass `null` while the
   * owner is still loading, to fall back to the endpoint-level answer.
   */
  ownerUid?: string | null
  /** Gate on a bare capability rather than an endpoint. */
  capability?: CapabilityKey
  /** Gate on a coarse feature key. Legacy — see FEATURE_OPERATIONS. */
  feature?: Feature
  /** Gate on page access instead, for nav links. */
  path?: string
  /**
   * Force the disabled state regardless of permission — for non-authz reasons a
   * control can be blocked for even when the action is allowed, e.g. an admin
   * cannot suspend their own account. Pair it with `reason`.
   */
  disabled?: boolean
  /**
   * Overrides the default explanation. Required when using `disabled` (there is
   * nothing to explain from), optional otherwise.
   */
  reason?: string
  /** A single interactive control (Button, ActionIcon, Menu.Item, NavLink, …). */
  children: ReactElement
}

/**
 * Shows a control the caller can't use as **disabled with an explanation**
 * rather than hiding it. When allowed the child renders untouched.
 *
 * The child is disabled with `data-disabled` (not the `disabled` prop) on
 * purpose: a truly disabled Mantine control emits no pointer events, so the
 * wrapping Tooltip would never appear on hover. `data-disabled` styles it
 * disabled while staying hoverable, and the injected `onClick` swallows the
 * action — this is Mantine's own documented pattern for a disabled-with-tooltip
 * control. `Menu.Item` honours the same attribute, additionally skipping its
 * close-on-click and its keyboard navigation.
 *
 * Note that the injected `onClick` *replaces* the child's own, so a blocked
 * action provably cannot fire from here.
 */
export function Restricted({
  operation,
  ownerUid,
  capability,
  feature,
  path,
  disabled,
  reason,
  children,
}: RestrictedProps) {
  const authz = useAuthz()
  const { can } = useRoles()
  const { t } = useTranslation()

  // Explanations come from the server's verdict, not from a role name: the API
  // is explicit that roles authorize nothing, so naming one would be a fiction.
  let denial: string | undefined

  if (operation) {
    const verdict = authz.verdict(operation, { ownerUid })
    if (!verdict.allowed) denial = t(`authz.reason.${verdict.reason}`)
  } else if (capability) {
    if (!authz.hasCapability(capability)) denial = t('authz.reason.forbidden')
  } else if (feature) {
    if (!can(feature)) denial = t('authz.reason.forbidden')
  } else if (path) {
    if (!authz.canAccessPath(path)) denial = t('authz.reason.forbidden')
  }

  if (!disabled && !denial) return children

  const label = reason ?? denial ?? t('authz.reason.forbidden')

  return (
    <Tooltip label={label} withArrow multiline w={240}>
      {cloneElement(children as ReactElement<Record<string, unknown>>, {
        'data-disabled': true,
        'aria-disabled': true,
        onClick: (event: MouseEvent) => event.preventDefault(),
      })}
    </Tooltip>
  )
}
