import { useMemo } from 'react'

import { operationsForFeature, type Feature } from '@/auth/access'
import { useAuthz } from '@/auth/authz/useAuthz'

export interface RolesApi {
  /** Role names the server reports. Informational — they authorize nothing. */
  roles: readonly string[]
  can: (feature: Feature) => boolean
  canAccessPath: (pathname: string) => boolean
}

/**
 * Feature-level permissions for the current session.
 *
 * A compatibility shim: it keeps the shape the ~20 existing `<Restricted
 * feature=…>` call sites expect while the answers now come from the server
 * manifest via `useAuthz()`. New code should call `useAuthz()` and name an
 * operation, which is both more precise and owner-aware.
 */
export function useRoles(): RolesApi {
  const { roles, can, canAccessPath } = useAuthz()

  return useMemo(
    () => ({
      roles,
      // An empty operation list means the feature has no endpoint behind it, so
      // it is never allowed — unlike a page, where "no operation" means open.
      can: (feature: Feature) => {
        const operations = operationsForFeature(feature)
        return operations.length > 0 && operations.some((operation) => can(operation))
      },
      canAccessPath,
    }),
    [roles, can, canAccessPath],
  )
}
