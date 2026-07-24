import { useMemo } from 'react'
import { useAuth } from 'react-oidc-context'

import {
  canAccessPath,
  canUseFeature,
  hasAppAccess,
  rolesFromAccessToken,
  type AppRole,
  type Feature,
} from '@/auth/access'

export interface RolesApi {
  roles: AppRole[]
  /** True when the user holds at least one recognised app role. */
  hasAppAccess: boolean
  can: (feature: Feature) => boolean
  canAccessPath: (pathname: string) => boolean
}

/**
 * Roles for the current session. Keyed off the access token itself so the value
 * refreshes automatically after a silent renew.
 */
export function useRoles(): RolesApi {
  const auth = useAuth()
  const token = auth.user?.access_token

  return useMemo(() => {
    const roles = rolesFromAccessToken(token)
    return {
      roles,
      hasAppAccess: hasAppAccess(roles),
      can: (feature: Feature) => canUseFeature(feature, roles),
      canAccessPath: (pathname: string) => canAccessPath(pathname, roles),
    }
  }, [token])
}
