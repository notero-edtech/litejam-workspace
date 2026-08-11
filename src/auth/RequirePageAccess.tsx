import { Outlet, useLocation } from 'react-router'

import { useAuthz } from '@/auth/authz/useAuthz'
import { NoAccessPage } from '@/pages/NoAccessPage'

/**
 * Per-route gate. Which operation each page needs comes from PAGE_OPERATIONS in
 * auth/authz/pages.ts, so the router itself never mentions a permission.
 */
export function RequirePageAccess() {
  const { pathname } = useLocation()
  const { canAccessPath, roles } = useAuthz()

  if (!canAccessPath(pathname)) {
    return <NoAccessPage variant="page" roles={roles} />
  }

  return <Outlet />
}
