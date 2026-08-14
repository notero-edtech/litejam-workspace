import type {
  Capability as GeneratedCapability,
  RouteGuard as GeneratedRouteGuard,
  RouteMeta as GeneratedRouteMeta,
  UserCapability as GeneratedUserCapability,
  UserRouteMeta as GeneratedUserRouteMeta,
} from '@notero/litejam-api-client'
import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { hendrix } from '@/api/client'

/**
 * The two halves of the authorization manifest.
 *
 * `GET /v1/authz/routes` is public, identical for every caller and only changes
 * when the server is redeployed, so it is cached for the lifetime of the tab.
 * `GET /v1/authz/me` is per-caller and carries the `allowed` flags.
 *
 * They are separate queries rather than one combined fetch precisely because
 * their cache lifetimes differ by orders of magnitude. They still resolve in
 * parallel — `RequireAuthz` waits on both — so there is no waterfall.
 *
 * As elsewhere in `src/api/*`, the generated models are types only, so
 * responses are parsed with zod before anything downstream sees them.
 */

/**
 * Server-owned vocabularies are parsed as plain strings, never as `z.enum`.
 *
 * This whole file feeds `RequireAuthz`, which is fail-closed: if a response
 * fails to parse there is no manifest, so nothing is permitted and the *entire
 * app* shows the retry screen. A `z.enum` here would hand the backend a remote
 * kill switch — adding one guard kind, one owner resource or one HTTP method
 * would take the app down for everyone, and the failure would look like an
 * outage rather than a version skew.
 *
 * Nothing is lost by widening. `kind` is only ever compared against `'owner'`,
 * and an unrecognised kind is correctly not that. Crucially the client never
 * *evaluates* guards: the server has already folded every guard into the
 * `allowed` flag on each row. The only thing read off a guard here is which
 * resource an `owner` guard covers, because that is the one question the server
 * cannot answer without knowing which record is on screen.
 */
const routeGuardShape = {
  kind: z.string(),
  resource: z.string().optional(),
  keys: z.array(z.string()).optional(),
  field: z.string().optional(),
  minCount: z.number().optional(),
  maxCount: z.number().optional(),
  bucket: z.string().optional(),
  max: z.number().optional(),
  windowSeconds: z.number().optional(),
} satisfies Partial<Record<keyof GeneratedRouteGuard, z.ZodType>>

const routeGuardSchema = z.object(routeGuardShape).loose()

const capabilityShape = {
  key: z.string(),
  description: z.string(),
} satisfies Partial<Record<keyof GeneratedCapability, z.ZodType>>

const routeMetaShape = {
  method: z.string(),
  path: z.string(),
  operationId: z.string().optional(),
  guards: z.array(routeGuardSchema),
} satisfies Partial<Record<keyof GeneratedRouteMeta, z.ZodType>>

export const routeManifestSchema = z.object({
  routes: z.array(z.object(routeMetaShape).loose()),
  capabilities: z.array(z.object(capabilityShape).loose()),
}).loose()

/**
 * Deliberately omits `operationId`.
 *
 * The server sends it on `/v1/authz/me` (the shape quoted in the API docs
 * includes it) but the generated `UserRouteMeta` does not declare it, so
 * listing it here would fail the `satisfies` drift guard. `.loose()` keeps the
 * field intact at runtime and `readOperationId()` in manifest.ts reads it
 * through an `unknown` narrowing; when the field is declared upstream, move it
 * into this shape and delete that reader.
 */
const userRouteMetaShape = {
  method: z.string(),
  path: z.string(),
  guards: z.array(routeGuardSchema),
  allowed: z.boolean(),
} satisfies Partial<Record<keyof GeneratedUserRouteMeta, z.ZodType>>

const userCapabilityShape = {
  key: z.string(),
  description: z.string(),
  allowed: z.boolean(),
} satisfies Partial<Record<keyof GeneratedUserCapability, z.ZodType>>

export const userRouteManifestSchema = z.object({
  uid: z.string(),
  roles: z.array(z.string()),
  routes: z.array(z.object(userRouteMetaShape).loose()),
  capabilities: z.array(z.object(userCapabilityShape).loose()),
}).loose()

/**
 * The manifest types the app runs on, inferred from the schemas above rather
 * than taken from the generated client.
 *
 * The two used to carry `satisfies z.ZodType<Generated, Generated>`, which
 * pinned the parsed shape to the generated one exactly. That guard is
 * incompatible with the widening above by construction — it is precisely the
 * assertion "our vocabulary matches the server's build", which is the
 * assumption being dropped. The per-field `satisfies Partial<Record<keyof
 * GeneratedX, …>>` guards are kept, so a *renamed or removed* field is still a
 * compile error; only the closed value lists are given up.
 */
export type RouteGuard = z.infer<typeof routeGuardSchema>
export type RouteManifest = z.infer<typeof routeManifestSchema>
export type UserRouteMeta = z.infer<typeof userRouteManifestSchema>['routes'][number]
export type UserRouteManifest = z.infer<typeof userRouteManifestSchema>

export const authzRoutesKey = ['authz', 'routes'] as const
export const authzMeKey = (uid: string | null) => ['authz', 'me', uid] as const

/**
 * The public route catalogue. No token required, but still gated on being
 * signed in so the login screen makes no API calls at all.
 */
export function useAuthzRoutesQuery(enabled = true) {
  return useQuery({
    queryKey: authzRoutesKey,
    enabled,
    staleTime: Infinity,
    gcTime: Infinity,
    queryFn: async (): Promise<RouteManifest> => {
      const { data } = await hendrix.listAuthzRoutes()
      return routeManifestSchema.parse(data)
    },
  })
}

/**
 * The caller's own permissions. Blocks the app on first load, so it retries
 * more than the global default before giving up to the retry screen.
 */
export function useMyAuthzQuery(uid: string | null) {
  return useQuery({
    queryKey: authzMeKey(uid),
    enabled: Boolean(uid),
    staleTime: 5 * 60_000,
    retry: 2,
    queryFn: async (): Promise<UserRouteManifest> => {
      const { data } = await hendrix.getMyAuthzRoutes()
      return userRouteManifestSchema.parse(data)
    },
  })
}
