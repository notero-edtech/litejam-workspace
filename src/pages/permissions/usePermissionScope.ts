import { useCallback, useState } from 'react'
import { notifications } from '@mantine/notifications'
import { useTranslation } from 'react-i18next'

import { errorMessage } from '@/api/client'
import {
  useGrantRolePermission,
  useGrantUserPermission,
  useRevokeRolePermission,
  useRevokeUserPermission,
  type GrantEffect,
  type GrantTarget,
} from '@/api/authz-admin'
import { useAuthz } from '@/auth/authz/useAuthz'
import type { EffectValue } from './EffectControl'

/**
 * Whose permissions are being edited. Roles and users take different endpoints
 * but the same two shapes of grant, so everything above this line is shared.
 */
export type PermissionScope = { kind: 'role'; role: string } | { kind: 'user'; uid: string }

export interface PermissionScopeApi {
  /** Set or clear the concrete-key grant for one permission. */
  setEffect: (permissionKey: string, value: EffectValue) => void
  /** Add or re-effect a glob grant. */
  setPattern: (pattern: string, effect: GrantEffect) => void
  removePattern: (pattern: string) => void
  /** Targets with a request in flight, so only those rows go busy. */
  pending: ReadonlySet<string>
  canGrant: boolean
  canRevoke: boolean
}

export function usePermissionScope(scope: PermissionScope): PermissionScopeApi {
  const { t } = useTranslation()
  const { can } = useAuthz()

  const grantRole = useGrantRolePermission()
  const revokeRole = useRevokeRolePermission()
  const grantUser = useGrantUserPermission()
  const revokeUser = useRevokeUserPermission()

  // A set rather than the mutation's own `isPending`: several rows can be in
  // flight at once and only the ones being changed should look busy.
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set())

  const release = useCallback((target: string) => {
    setPending((current) => {
      const next = new Set(current)
      next.delete(target)
      return next
    })
  }, [])

  const claim = useCallback((target: string) => {
    setPending((current) => new Set(current).add(target))
  }, [])

  const canGrant = scope.kind === 'role' ? can('grantAuthzRolePermission') : can('grantAuthzUserPermission')
  const canRevoke = scope.kind === 'role' ? can('revokeAuthzRolePermission') : can('revokeAuthzUserPermission')

  const run = useCallback(
    (target: string, label: string, effect: EffectValue, run: () => Promise<unknown>) => {
      claim(target)
      run()
        .then(() =>
          notifications.show({
            title:
              effect === null
                ? t('permissions.revoked')
                : effect === 'ALLOW'
                  ? t('permissions.allowed')
                  : t('permissions.denied'),
            message: label,
            color: 'teal',
          }),
        )
        .catch((error: unknown) =>
          notifications.show({
            title: t('permissions.updateFailed'),
            message: errorMessage(error),
            color: 'red',
          }),
        )
        .finally(() => release(target))
    },
    [claim, release, t],
  )

  const apply = useCallback(
    (target: GrantTarget, label: string, effect: EffectValue) => {
      const key = target.permissionKey ?? target.pattern ?? ''

      if (effect === null) {
        run(key, label, null, () =>
          scope.kind === 'role'
            ? revokeRole.mutateAsync({ ...target, role: scope.role })
            : revokeUser.mutateAsync({ ...target, uid: scope.uid }),
        )
        return
      }

      run(key, label, effect, () =>
        scope.kind === 'role'
          ? grantRole.mutateAsync({ ...target, role: scope.role, effect })
          : grantUser.mutateAsync({ ...target, uid: scope.uid, effect }),
      )
    },
    [grantRole, grantUser, revokeRole, revokeUser, run, scope],
  )

  return {
    setEffect: (permissionKey, value) => apply({ permissionKey }, permissionKey, value),
    setPattern: (pattern, effect) => apply({ pattern }, pattern, effect),
    removePattern: (pattern) => apply({ pattern }, pattern, null),
    pending,
    canGrant,
    canRevoke,
  }
}
