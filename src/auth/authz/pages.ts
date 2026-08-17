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
/**
 * The one page every signed-in account may open, roles or none.
 *
 * Named here rather than typed as a string at each site because three places
 * have to agree on it: the route, the sidebar entry, and the redirect in
 * `RequireAuthz` that sends a role-less account to it on the way in.
 */
export const AUTHZ_PATH = '/authz'

export const PAGE_OPERATIONS = {
  '/': [],
  // Reads only from the manifest the app already holds, so there is nothing to
  // be allowed: it is where an account goes to find out what it may do, which
  // is exactly the question someone with no permissions is asking.
  [AUTHZ_PATH]: [],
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
 * There is deliberately no front-door check here any more.
 *
 * `canEnterWorkspace` used to live at this spot and turned "holds no role" into
 * a full-screen refusal. Roles are containers that authorize nothing — the API
 * is explicit about it — so the refusal was a guess dressed as a rule, and it
 * shut out accounts the server would happily have answered for. Every page now
 * gates on the operations it needs and nothing else; an account with no roles
 * is simply an account most pages will turn away one at a time, and
 * `RequireAuthz` points it at `AUTHZ_PATH` so it can see why.
 */
