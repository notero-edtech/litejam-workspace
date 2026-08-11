import { useMemo, type ReactNode } from 'react'
import { useAuth } from 'react-oidc-context'

import { buildAuthzIndex } from './manifest'
import { useAuthzRoutesQuery, useMyAuthzQuery } from './queries'
import { AuthzStateContext, type AuthzState } from './useAuthz'

/**
 * Fetches the authorization manifest and publishes it to the whole app.
 *
 * Mounted in `App.tsx` above `ModalsProvider`, which is load-bearing rather
 * than incidental: Mantine renders modal content inside `ModalsProvider`, not
 * at the call site, so a provider mounted further down — inside the router,
 * where the gate lives — would be out of reach of anything shown in a modal.
 *
 * Being mounted app-wide means it also covers `/login`, so both queries stay
 * disabled until there is a signed-in account to ask about. Deciding what to do
 * with the result is `RequireAuthz`'s job, not this component's.
 */
export function AuthzProvider({ children }: { children: ReactNode }) {
  const auth = useAuth()
  const uid = auth.user?.profile.sub ?? null
  const signedIn = Boolean(uid)

  const routes = useAuthzRoutesQuery(signedIn)
  const me = useMyAuthzQuery(uid)

  // Pulled out one by one so the memo below depends on values rather than on
  // the query objects, which get a new identity on every render.
  const { data: routesData, isPending: routesPending, error: routesError, refetch: refetchRoutes } = routes
  const { data: meData, isPending: mePending, error: meError, refetch: refetchMe } = me

  const index = useMemo(
    () => (routesData && meData ? buildAuthzIndex({ routes: routesData, me: meData }) : null),
    [routesData, meData],
  )

  const value = useMemo<AuthzState>(
    () => ({
      index,
      // A disabled query reports `isPending` forever, so signing in is what
      // makes waiting meaningful here.
      isPending: signedIn && (routesPending || mePending),
      error: routesError ?? meError ?? null,
      refetch: () => {
        void refetchRoutes()
        void refetchMe()
      },
    }),
    [index, signedIn, routesPending, mePending, routesError, meError, refetchRoutes, refetchMe],
  )

  return <AuthzStateContext value={value}>{children}</AuthzStateContext>
}
