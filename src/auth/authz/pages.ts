import { canOperation, type AuthzIndex } from './manifest'
import type { OperationId } from './operations'

/**
 * Which server operation makes each page worth opening.
 *
 * A "page" is a UI concept the server has no name for, so this table cannot be
 * derived from the manifest and stays hand-maintained. What changed is what it
 * names: an operationId the server actually answers for, compile-checked
 * against the generated client, instead of a role invented on this side. The
 * sidebar and the route guard both read it, so they cannot disagree with the
 * controls on the page.
 *
 * An empty list means "open to anyone already in the app" — the page is either
 * a shell whose panels gate themselves (the dashboard) or has no endpoint of
 * its own (settings, the stub user form).
 */
export const PAGE_OPERATIONS = {
  '/': [],
  '/users': ['listUsers'],
  // A stub — no create-user endpoint exists — kept behind the same admin
  // surface as the rest of the user area.
  '/users/new': ['listUsers'],
  '/organizations': ['listOrganizations'],
  // The role pages inherit this by longest-prefix match, which is right: you
  // cannot open a role you could not have listed in the first place.
  '/permissions': ['listAuthzRoles'],
  '/permissions/user': ['getAuthzUserPermissions'],
  '/learn': ['listLearn'],
  '/settings': [],
} as const satisfies Record<string, readonly OperationId[]>

/**
 * Operations required for `pathname`, taking the most specific entry that
 * matches so `/users/new` picks its own rule rather than inheriting `/users`.
 */
export function operationsForPath(pathname: string): readonly OperationId[] {
  let best: string | null = null

  for (const key of Object.keys(PAGE_OPERATIONS)) {
    const matches = key === '/' ? pathname === '/' : pathname === key || pathname.startsWith(`${key}/`)
    if (matches && (best === null || key.length > best.length)) {
      best = key
    }
  }

  // Unlisted routes stay open to anyone who got into the app.
  return best === null ? [] : PAGE_OPERATIONS[best as keyof typeof PAGE_OPERATIONS]
}

export function canAccessPath(index: AuthzIndex, pathname: string): boolean {
  const operations = operationsForPath(pathname)
  return operations.length === 0 || operations.some((operation) => canOperation(index, operation))
}

/**
 * Whether the caller may enter the workspace at all.
 *
 * Holding at least one role, as reported by `GET /v1/authz/me` — read from the
 * DB, not decoded from the token, so it reflects what the server actually has
 * on file.
 *
 * This is the one place a role is read for a decision, and it is deliberate.
 * The API describes roles as containers that authorize nothing, and that holds
 * for every *action*: individual controls gate on operations, never on this.
 * But "does this account belong in the back office" is a front-door question
 * the operation table cannot answer — `listLearn` and `listOrganizations` are
 * merely `authenticated`, so deriving the front door from them would admit
 * every signed-in Keycloak user. Holding no role at all is the closest signal
 * the server offers, and the request it guards is enforced independently
 * anyway, so this is a UX boundary rather than a security one.
 */
export function canEnterWorkspace(index: AuthzIndex): boolean {
  return index.roles.length > 0
}
