/**
 * Single source of truth for who can see what.
 *
 * Adding a role or changing a permission should only ever require editing the
 * two maps below — routes, layouts and pages all derive their behaviour from
 * here rather than hard-coding role names.
 *
 * NOTE: this is a UX layer, not a security boundary. Anyone can edit the
 * JavaScript running in their own browser, so the backend must independently
 * validate the JWT and enforce these same rules.
 */

export const APP_ROLES = ['admin', 'creator'] as const

export type AppRole = (typeof APP_ROLES)[number]

/**
 * Which roles may open which route. Matched by longest path prefix.
 *
 * `/users` is admin-only because `GET /v1/user` is admin-only server side —
 * letting a creator open the page would just render a 403.
 */
export const PAGE_ACCESS: Record<string, readonly AppRole[]> = {
  '/': ['admin', 'creator'],
  '/users': ['admin', 'creator'],
  '/users/new': ['admin'],
  // Reading organizations is not admin-gated server side, unlike /v1/user.
  '/organizations': ['admin', 'creator'],
  // Learn is creator-authored content — both roles read and manage it.
  '/learn': ['admin', 'creator'],
  '/settings': ['admin', 'creator'],
}

/** Which roles may perform which action. */
export const FEATURE_ACCESS = {
  'user:read': ['admin'],
  'user:create': ['admin'],
  // Deleting is not offered: the API has no DELETE for users, only suspend.
  'user:suspend': ['admin'],
  // One key for every organization mutation — the API gates create, update,
  // delete and membership changes on the same admin role.
  'org:manage': ['admin'],
  // One key for every Learn mutation. Open to creators too: authoring content
  // is what the creator role is for, and the API attributes each Learn to its
  // owner rather than restricting creation to admins.
  'learn:manage': ['admin', 'creator'],
} as const satisfies Record<string, readonly AppRole[]>

export type Feature = keyof typeof FEATURE_ACCESS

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

/** Any recognised role at all is enough to get past the front door. */
export function hasAppAccess(roles: readonly AppRole[]): boolean {
  return roles.length > 0
}

export function canUseFeature(feature: Feature, roles: readonly AppRole[]): boolean {
  return FEATURE_ACCESS[feature].some((role) => roles.includes(role))
}

/** Roles that a feature demands — the counterpart to `rolesForPath`, used to
 * tell the user which role a disabled control would need. */
export function rolesForFeature(feature: Feature): readonly AppRole[] {
  return FEATURE_ACCESS[feature]
}

/**
 * Roles required for `pathname`, taking the most specific entry that matches so
 * `/users/new` picks its own rule rather than inheriting `/users`.
 */
export function rolesForPath(pathname: string): readonly AppRole[] {
  let best: string | null = null

  for (const key of Object.keys(PAGE_ACCESS)) {
    const matches = key === '/' ? pathname === '/' : pathname === key || pathname.startsWith(`${key}/`)
    if (matches && (best === null || key.length > best.length)) {
      best = key
    }
  }

  // Unlisted routes stay open to anyone who got into the app.
  return best === null ? APP_ROLES : PAGE_ACCESS[best]
}

export function canAccessPath(pathname: string, roles: readonly AppRole[]): boolean {
  return rolesForPath(pathname).some((role) => roles.includes(role))
}
