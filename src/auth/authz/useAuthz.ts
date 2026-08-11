import { createContext, use, useMemo } from 'react'

import {
  canOperation,
  decide,
  hasCapability,
  type AuthzIndex,
  type Verdict,
} from './manifest'
import { canAccessPath } from './pages'
import type { CapabilityKey, OperationId } from './operations'

export interface AuthzApi {
  /** The caller's uid as the server knows it — the yardstick for owner guards. */
  uid: string | null
  /** Informational only. Nothing here is authorized by a role. */
  roles: readonly string[]
  can: (operation: OperationId, opts?: { ownerUid?: string | null }) => boolean
  /** Like `can`, but says *why* not — used for the disabled-control tooltip. */
  verdict: (operation: OperationId, opts?: { ownerUid?: string | null }) => Verdict
  hasCapability: (key: CapabilityKey) => boolean
  canAccessPath: (pathname: string) => boolean
}

/**
 * The manifest plus how its fetch is going.
 *
 * Two consumers, deliberately separated: `RequireAuthz` needs the loading and
 * error states to decide what to render, while everything else only ever wants
 * a resolved index and should not have to think about the rest.
 */
export interface AuthzState {
  /** Null until both halves of the manifest have landed. */
  index: AuthzIndex | null
  isPending: boolean
  error: unknown
  refetch: () => void
}

export const AuthzStateContext = createContext<AuthzState | null>(null)

/** For the gate. Everything else wants `useAuthz`. */
export function useAuthzState(): AuthzState {
  const state = use(AuthzStateContext)
  if (!state) {
    throw new Error('useAuthzState must be used inside <AuthzProvider>')
  }
  return state
}

/**
 * Permissions for the current session, resolved from the server manifest.
 *
 * Always synchronous: `RequireAuthz` blocks the authenticated tree until the
 * manifest has landed, so callers never see a loading state and can gate a
 * query's `enabled` on the answer without racing.
 *
 * The provider sits above `ModalsProvider` in `App.tsx` on purpose. Mantine
 * renders modal content where the provider lives rather than where `modals.open`
 * was called, so a provider mounted inside the router would be invisible to
 * anything opened in a modal — which is exactly how this broke the first time.
 */
export function useAuthz(): AuthzApi {
  const { index } = useAuthzState()

  const api = useMemo<AuthzApi | null>(
    () =>
      index
        ? {
            uid: index.uid,
            roles: index.roles,
            can: (operation, opts) => canOperation(index, operation, opts),
            verdict: (operation, opts) => decide(index, operation, opts),
            hasCapability: (key) => hasCapability(index, key),
            canAccessPath: (pathname) => canAccessPath(index, pathname),
          }
        : null,
    [index],
  )

  if (!api) {
    throw new Error('useAuthz must be used below <RequireAuthz>, which waits for the manifest')
  }
  return api
}
