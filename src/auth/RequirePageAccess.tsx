import { Outlet, useLocation } from 'react-router'

import { useRoles } from '@/auth/useRoles'
import { NoAccessPage } from '@/pages/NoAccessPage'

/**
 * Per-route gate. Requirements come from PAGE_ACCESS in auth/access.ts, so the
 * router itself never mentions a role name.
 */
export function RequirePageAccess() {
  const { pathname } = useLocation()
  const { canAccessPath } = useRoles()

  if (!canAccessPath(pathname)) {
    return <NoAccessPage variant="page" />
  }

  return <Outlet />
}
