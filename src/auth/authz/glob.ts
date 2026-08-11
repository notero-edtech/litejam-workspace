import type { RouteGuard, RouteManifest } from '@notero/litejam-api-client'

/**
 * The permission vocabulary the server grants against, and the glob matcher
 * that says which permissions a pattern grant covers.
 *
 * A permission is named by a key: `"GET /v1/learn/:id"` for an endpoint, or
 * `"CAP /learn/manage-any"` for a capability. Note this is *not* the
 * operationId used elsewhere in `src/auth/authz/` — grants predate it and are
 * keyed by method and path template.
 */

export interface PermissionEntry {
  /** `"GET /v1/learn/:id"` or `"CAP /learn/manage-any"`. */
  key: string
  /** `GET`, `PATCH`, … or the literal `CAP` for a capability. */
  method: string
  path: string
  /** Bucket for the UI's grouping, derived from the path. */
  group: string
  /** Absent for the two routes the server publishes without one, and for capabilities. */
  operationId?: string
  guards: RouteGuard[]
  /** Capabilities only. */
  description?: string
}

/**
 * The key format the server stores grants under: uppercase method, one space,
 * path template. The catalogue reports methods in lowercase, so this is the
 * single place that difference is reconciled.
 */
export const permissionKeyOf = (method: string, path: string) =>
  `${method.toUpperCase()} ${path}`

const CAPABILITY_METHOD = 'CAP'

/**
 * Which bucket a permission belongs to in the UI, from the resource segment of
 * its path — `/v1/learn/...` → `learn`. Capabilities get their own bucket, and
 * anything too short to have a resource (`/`, `/health`, `/timer`) falls into
 * `root`.
 *
 * Returned raw rather than translated so a resource the backend adds tomorrow
 * shows up under its own name instead of vanishing for want of a translation.
 */
export function permissionGroupOf(method: string, path: string): string {
  if (method.toUpperCase() === CAPABILITY_METHOD) return 'capabilities'
  const segments = path.split('/').filter(Boolean)
  // `/v1/learn/...` → the segment after the version prefix.
  if (/^v\d+$/.test(segments[0] ?? '') && segments[1]) return segments[1]
  // Unversioned paths are infrastructure (`/`, `/health`, `/timer`) — one
  // bucket rather than a group per endpoint.
  return 'root'
}

/**
 * Every permission that can be granted: one per route plus one per capability.
 *
 * On the live server that is 107 + 2 = 109, which is exactly what the admin
 * role's `* /**` grant reports as its `covers` count.
 */
export function permissionCatalogue(manifest: RouteManifest | null): PermissionEntry[] {
  if (!manifest) return []

  const routes = manifest.routes.map((route): PermissionEntry => ({
    key: permissionKeyOf(route.method, route.path),
    method: route.method.toUpperCase(),
    path: route.path,
    group: permissionGroupOf(route.method, route.path),
    operationId: route.operationId,
    guards: route.guards,
  }))

  const capabilities = manifest.capabilities.map((capability): PermissionEntry => {
    // Capability keys already carry their own `CAP ` prefix.
    const [method, ...rest] = capability.key.split(' ')
    const path = rest.join(' ')
    return {
      key: capability.key,
      method,
      path,
      group: 'capabilities',
      guards: [],
      description: capability.description,
    }
  })

  return [...routes, ...capabilities]
}

/**
 * Compiles a grant pattern into a matcher.
 *
 * The syntax was recovered by testing candidate rules against the `covers`
 * count the server reports for every pattern that exists in the live database,
 * because it is not documented. Two segment-based readings were tried and both
 * failed; substituting on the raw string reproduces all six exactly:
 *
 * - method `*` → any method token, which is what lets `* /**` cover the `CAP `
 *   entries too
 * - `**` → anything, including nothing
 * - `*` → anything within one path segment
 * - everything else is literal, and the match is anchored
 *
 * The consequence worth knowing is that the trailing slash matters:
 * `* /v1/learn/attributes/**` covers the three routes *below*
 * `/v1/learn/attributes` but not the two *at* it — matching the server's 3.
 * Meanwhile `* /**` does cover `GET /` because `.*` accepts the empty string.
 */
function compilePattern(pattern: string): RegExp | null {
  const separator = pattern.indexOf(' ')
  if (separator < 0) return null

  const method = pattern.slice(0, separator)
  const path = pattern.slice(separator + 1)

  const methodSource = method === '*' ? '[A-Z]+' : escapeRegExp(method)

  let pathSource = ''
  for (let i = 0; i < path.length; i += 1) {
    if (path.startsWith('**', i)) {
      pathSource += '.*'
      i += 1
    } else if (path[i] === '*') {
      pathSource += '[^/]*'
    } else {
      pathSource += escapeRegExp(path[i])
    }
  }

  return new RegExp(`^${methodSource} ${pathSource}$`)
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function matchesPattern(pattern: string, key: string): boolean {
  return compilePattern(pattern)?.test(key) ?? false
}

export function keysCoveredBy(pattern: string, catalogue: PermissionEntry[]): string[] {
  const matcher = compilePattern(pattern)
  if (!matcher) return []
  return catalogue.filter((entry) => matcher.test(entry.key)).map((entry) => entry.key)
}

/**
 * The keys a grant covers — but only when we can prove we agree with the server.
 *
 * `covers` is the server's own count of what the grant resolves to. If our
 * matcher produces a different number, our understanding of the glob syntax has
 * drifted from theirs, and any provenance we derived from it would be a
 * confident lie. Returning `null` there lets the UI fall silent instead: the
 * permission list still works, it just stops explaining where access comes from.
 *
 * A grant naming a concrete `permissionKey` needs no matching at all.
 */
export function verifiedCoverage(
  grant: { permissionKey?: string | null; pattern?: string | null; covers?: number },
  catalogue: PermissionEntry[],
): string[] | null {
  if (grant.permissionKey) return [grant.permissionKey]
  if (!grant.pattern) return null

  const covered = keysCoveredBy(grant.pattern, catalogue)
  if (grant.covers !== undefined && covered.length !== grant.covers) {
    if (import.meta.env.DEV) {
      console.warn(
        `[authz] pattern "${grant.pattern}" matched ${covered.length} key(s) but the server reports ${grant.covers}. ` +
          'Provenance is suppressed for it — the glob rules in glob.ts no longer agree with the backend.',
      )
    }
    return null
  }

  return covered
}
