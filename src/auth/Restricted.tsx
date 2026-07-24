import { cloneElement, type MouseEvent, type ReactElement } from 'react'
import { Tooltip } from '@mantine/core'
import { useTranslation } from 'react-i18next'

import { rolesForFeature, rolesForPath, type Feature } from '@/auth/access'
import { useRoles } from '@/auth/useRoles'

interface RestrictedProps {
  /** Gate on a feature (`org:manage`, `user:suspend`, …). */
  feature?: Feature
  /** Gate on page access instead, for nav links. */
  path?: string
  /**
   * Force the disabled state regardless of role — for non-RBAC reasons a control
   * can be blocked for even when the feature is allowed, e.g. an admin cannot
   * suspend their own account. Pair it with `reason`.
   */
  disabled?: boolean
  /**
   * Overrides the default "requires <role>" tooltip. Required when using
   * `disabled` (there is no role to name), optional otherwise.
   */
  reason?: string
  /** A single interactive control (Button, ActionIcon, NavLink, …). */
  children: ReactElement
}

/**
 * Shows a control the current role can't use as **disabled with an explanation**
 * rather than hiding it. When allowed the child renders untouched.
 *
 * The child is disabled with `data-disabled` (not the `disabled` prop) on
 * purpose: a truly disabled Mantine control emits no pointer events, so the
 * wrapping Tooltip would never appear on hover. `data-disabled` styles it
 * disabled while staying hoverable, and the injected `onClick` swallows the
 * action — this is Mantine's own documented pattern for a disabled-with-tooltip
 * control.
 */
export function Restricted({ feature, path, disabled, reason, children }: RestrictedProps) {
  const { can, canAccessPath } = useRoles()
  const { t } = useTranslation()

  const allowed = !disabled && (feature ? can(feature) : path ? canAccessPath(path) : true)
  if (allowed) return children

  const roles = feature ? rolesForFeature(feature) : path ? rolesForPath(path) : []
  const label = reason ?? t('access.requires', { roles: roles.join(' / ') })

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
