import type { OperationId } from '@/auth/authz/operations'

/**
 * The bridge between this app's feature vocabulary and the server's operations.
 *
 * Permissions themselves are no longer decided here. The server publishes a
 * per-caller manifest (`GET /v1/authz/me`) saying which endpoint each account
 * may invoke, and `src/auth/authz/` is the source of truth for reading it. The
 * API documents roles as containers for grants that authorize nothing on their
 * own, so a role-keyed table on this side could only ever guess.
 *
 * What survives here is the token-derived role list, which is still needed in
 * two places the manifest cannot reach: the login picker (which labels saved
 * profiles before any API call is possible) and the user table (which shows
 * *other* people's roles).
 */

export const APP_ROLES = ['admin', 'creator'] as const

export type AppRole = (typeof APP_ROLES)[number]

/**
 * Which server operation backs each feature key.
 *
 * A single key can fan out: `org:manage` covered five endpoints that the API
 * gates identically, and any one of them being allowed means the caller can
 * manage organizations. An empty list means the feature has no endpoint at all
 * and is therefore never allowed.
 *
 * This table exists so the ~20 existing `<Restricted feature=…>` call sites keep
 * working while they migrate to naming an operation directly. New code should
 * gate on `operation` instead.
 */
export const FEATURE_OPERATIONS = {
  'user:read': ['listUsers'],
  // There is no create-user endpoint — `UserFormPage` is a stub explaining that
  // gap — so there is no operation that literally means "create a user".
  // `listUsers` stands in for the admin surface that would own one, which keeps
  // the placeholder reachable by exactly the people it is addressed to.
  'user:create': ['listUsers'],
  // Deleting is not offered: the API has no DELETE for users, only suspend.
  'user:suspend': ['setUserEnabled'],
  // Create, update, delete and membership changes are all `restricted` server
  // side, so any one of them standing in for the group is accurate.
  'org:manage': [
    'createOrganization',
    'updateOrganization',
    'deleteOrganization',
    'addOrganizationMember',
    'removeOrganizationMember',
  ],
  // Coarse by nature — the server splits Learn three ways (`createLearn` is open
  // to any signed-in caller, edits are owner-guarded, the attribute taxonomy is
  // `restricted`). `updateLearn` is the closest single stand-in; controls that
  // care about the difference should name their operation instead.
  'learn:manage': ['updateLearn'],
  'learn:changeOwner': ['changeLearnOwner'],
} as const satisfies Record<string, readonly OperationId[]>

export type Feature = keyof typeof FEATURE_OPERATIONS

export function operationsForFeature(feature: Feature): readonly OperationId[] {
  return FEATURE_OPERATIONS[feature]
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const payload = token.split('.')[1]
    if (!payload) return null
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
    const parsed: unknown = JSON.parse(json)
    return typeof parsed === 'object' && parsed !== null
      ? (parsed as Record<string, unknown>)
      : null
  } catch {
    return null
  }
}

function rolesAt(container: unknown): string[] {
  if (typeof container !== 'object' || container === null) return []
  const roles = (container as { roles?: unknown }).roles
  return Array.isArray(roles) ? roles.filter((r): r is string => typeof r === 'string') : []
}

/**
 * Roles for the signed-in user, read from the **access token**.
 *
 * Keycloak's default `roles` client scope only adds role claims to the access
 * token, not the ID token, so `user.profile` (which oidc-client-ts builds from
 * the ID token) never carries them.
 *
 * Realm roles and this client's roles are unioned. Roles belonging to *other*
 * clients under `resource_access` are deliberately ignored — otherwise being an
 * admin of an unrelated application would grant access here.
 *
 * This is a **heuristic for display**, not an authorization check: it runs at
 * sign-in callback time, outside React and before any request can be made, so
 * the login picker can flag an account that looks unusable. Everything that
 * actually gates behaviour reads the server manifest instead.
 */
export function rolesFromAccessToken(token: string | undefined): AppRole[] {
  if (!token) return []

  const claims = decodeJwtPayload(token)
  if (!claims) return []

  const clientId = import.meta.env.VITE_KEYCLOAK_CLIENT_ID
  const resourceAccess = claims.resource_access
  const clientEntry =
    typeof resourceAccess === 'object' && resourceAccess !== null
      ? (resourceAccess as Record<string, unknown>)[clientId]
      : undefined

  const found = new Set([...rolesAt(claims.realm_access), ...rolesAt(clientEntry)])

  return APP_ROLES.filter((role) => found.has(role))
}

/**
 * Keeps only the roles this app assigns meaning to, in a stable order.
 *
 * Keycloak hands back its own bookkeeping roles too (`offline_access`,
 * `uma_authorization`, `default-roles-*`, …) which say nothing about what a
 * person can do here, so they are not worth showing next to the ones that do.
 */
export function filterAppRoles(roles: readonly string[]): AppRole[] {
  return APP_ROLES.filter((role) => roles.includes(role))
}
