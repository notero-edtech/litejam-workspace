import type { RouteGuard, RouteManifest, UserRouteManifest, UserRouteMeta } from './queries'

import { CAPABILITIES, OWNER_BYPASS, type CapabilityKey, type OperationId } from './operations'

/**
 * The authorization index: the server's answer to "what may this caller do",
 * reshaped for O(1) lookup by operation.
 *
 * Built from two manifests because neither is sufficient alone. `GET
 * /v1/authz/me` carries the `allowed` flags but its schema does not declare
 * `operationId`; `GET /v1/authz/routes` is public and does declare it. Joining
 * them on `(method, path)` — verified unique across all 107 routes — gives
 * every allowed flag a stable name to be looked up by.
 *
 * Nothing here reads roles. The server is explicit that roles are containers
 * for grants and authorize nothing on their own, so `roles` is carried for
 * display only.
 */

/** The join key between the two manifests: `delete /v1/learn/:id`. */
export const routeKey = (method: string, path: string) => `${method.toLowerCase()} ${path}`

export interface OperationAccess {
  operationId: string | null
  method: string
  path: string
  guards: RouteGuard[]
  /**
   * Whether the caller may invoke this endpoint at all. For owner-guarded
   * routes this is necessary but *not* sufficient — see `ownerResource`.
   */
  allowed: boolean
  /**
   * Set when the route declares `{ kind: 'owner' }`. The caller must also own
   * the specific resource, or hold the bypass capability for it.
   *
   * A plain string, because the server owns this vocabulary — a resource kind
   * this build has never heard of is carried through rather than rejected, and
   * `decide()` finds no bypass for it, which is the safe reading.
   */
  ownerResource: string | null
}

export interface AuthzIndex {
  uid: string | null
  /** Informational only. Never used to authorize anything. */
  roles: readonly string[]
  byOperation: ReadonlyMap<string, OperationAccess>
  /** Keyed by `routeKey`, so the two routes with no operationId stay reachable. */
  byRoute: ReadonlyMap<string, OperationAccess>
  capabilities: ReadonlyMap<string, boolean>
}

export type Verdict =
  | { allowed: true }
  | { allowed: false; reason: 'unknown' | 'forbidden' | 'notOwner' }

const ALLOWED: Verdict = { allowed: true }

/** An index that permits nothing — the fail-closed value before the fetch lands. */
export const EMPTY_AUTHZ_INDEX: AuthzIndex = {
  uid: null,
  roles: [],
  byOperation: new Map(),
  byRoute: new Map(),
  capabilities: new Map(),
}

/**
 * Reads `operationId` off a `/v1/authz/me` row.
 *
 * The generated `UserRouteMeta` does not declare the field, but the schema is
 * parsed with `.loose()` so the server is free to send it. When it does, the
 * join below is skipped. Delete this once the field is declared upstream.
 */
function readOperationId(row: UserRouteMeta): string | undefined {
  const value = (row as { operationId?: unknown }).operationId
  return typeof value === 'string' && value ? value : undefined
}

function ownerResourceOf(guards: RouteGuard[]): string | null {
  return guards.find((guard) => guard.kind === 'owner')?.resource ?? null
}

export function buildAuthzIndex(input: {
  routes: RouteManifest | null
  me: UserRouteManifest | null
}): AuthzIndex {
  const { routes, me } = input
  if (!me) return EMPTY_AUTHZ_INDEX

  const operationIdByRoute = new Map<string, string>()
  for (const route of routes?.routes ?? []) {
    if (route.operationId) operationIdByRoute.set(routeKey(route.method, route.path), route.operationId)
  }

  const byOperation = new Map<string, OperationAccess>()
  const byRoute = new Map<string, OperationAccess>()

  for (const row of me.routes) {
    const key = routeKey(row.method, row.path)
    const operationId = readOperationId(row) ?? operationIdByRoute.get(key) ?? null

    const access: OperationAccess = {
      operationId,
      method: row.method,
      path: row.path,
      guards: row.guards,
      allowed: row.allowed,
      ownerResource: ownerResourceOf(row.guards),
    }

    byRoute.set(key, access)
    if (operationId) byOperation.set(operationId, access)
  }

  const capabilities = new Map(me.capabilities.map((capability) => [capability.key, capability.allowed]))

  if (import.meta.env.DEV) warnOnDrift({ byRoute, capabilities, operationIdByRoute })

  return { uid: me.uid, roles: me.roles, byOperation, byRoute, capabilities }
}

/**
 * Shouts when the client's picture of the server has gone stale.
 *
 * These are silent failures otherwise: a route the join missed makes `can()`
 * return false forever, and a capability key we invented makes a bypass that
 * never fires. Cheap enough to run on every build of the index, and stripped
 * from production entirely.
 *
 * A route with no operationId *anywhere* is not drift — the server publishes a
 * couple of those by design (`GET /timer`, `GET /v1/events`) and they are
 * reachable through `canRoute`. Only a route the catalogue can name but the
 * join failed to name is worth a warning; anything else would cry wolf on every
 * load and train the reader to ignore it.
 */
function warnOnDrift(input: {
  byRoute: ReadonlyMap<string, OperationAccess>
  capabilities: ReadonlyMap<string, boolean>
  operationIdByRoute: ReadonlyMap<string, string>
}) {
  const unjoined = [...input.byRoute.values()].filter(
    (access) => !access.operationId && input.operationIdByRoute.has(routeKey(access.method, access.path)),
  )
  if (unjoined.length) {
    console.warn(
      `[authz] ${unjoined.length} route(s) the catalogue names could not be resolved from /v1/authz/me:`,
      unjoined.map((access) => routeKey(access.method, access.path)),
    )
  }

  const missing = [...input.operationIdByRoute.keys()].filter((key) => !input.byRoute.has(key))
  if (missing.length) {
    console.warn(`[authz] ${missing.length} route(s) in the catalogue are absent from /v1/authz/me:`, missing)
  }

  const unknown = Object.values(CAPABILITIES).filter((key) => !input.capabilities.has(key))
  if (unknown.length) {
    console.warn('[authz] capability key(s) in CAPABILITIES that the server does not declare:', unknown)
  }
}

export function hasCapability(index: AuthzIndex, key: CapabilityKey): boolean {
  return index.capabilities.get(key) === true
}

/**
 * Whether the caller may perform `operation`, and if not, why.
 *
 * `ownerUid` is optional on purpose. A component that does not know who owns
 * the resource passes nothing and gets the endpoint-level answer — exactly the
 * behaviour before ownership was modelled, and still enforced server side.
 * Supplying it can only ever *remove* a "you can do this" that was false.
 */
export function decide(
  index: AuthzIndex,
  operation: OperationId,
  opts?: { ownerUid?: string | null },
): Verdict {
  const access = index.byOperation.get(operation)

  // Unknown means we have no answer, not that the answer is yes.
  if (!access) return { allowed: false, reason: 'unknown' }
  if (!access.allowed) return { allowed: false, reason: 'forbidden' }
  if (!access.ownerResource) return ALLOWED

  const ownerUid = opts?.ownerUid
  if (!ownerUid) return ALLOWED
  if (index.uid && ownerUid === index.uid) return ALLOWED

  // Indexed through a widened view: `ownerResource` is whatever the server
  // said, so a resource this build predates simply finds no bypass and falls
  // through to `notOwner`. Ownership becomes absolute for it, which is the
  // conservative answer — and the server enforces the real one regardless.
  const bypass = (OWNER_BYPASS as Partial<Record<string, CapabilityKey | null>>)[
    access.ownerResource
  ]
  if (bypass && hasCapability(index, bypass)) return ALLOWED

  return { allowed: false, reason: 'notOwner' }
}

export function canOperation(
  index: AuthzIndex,
  operation: OperationId,
  opts?: { ownerUid?: string | null },
): boolean {
  return decide(index, operation, opts).allowed
}

/** Escape hatch for the two routes the server publishes without an operationId. */
export function canRoute(index: AuthzIndex, method: string, path: string): boolean {
  return index.byRoute.get(routeKey(method, path))?.allowed === true
}
