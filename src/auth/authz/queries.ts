import type {
  Capability as GeneratedCapability,
  RouteGuard as GeneratedRouteGuard,
  RouteManifest as GeneratedRouteManifest,
  RouteMeta as GeneratedRouteMeta,
  UserCapability as GeneratedUserCapability,
  UserRouteManifest as GeneratedUserRouteManifest,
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

const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete'] as const

const routeGuardShape = {
  kind: z.enum([
    'anonymous',
    'authenticated',
    'bearer',
    'owner',
    'restricted',
    'signedUrl',
    'params',
    'upload',
    'rateLimit',
  ]),
  resource: z.enum(['post', 'comment', 'learn']).optional(),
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
  method: z.enum(HTTP_METHODS),
  path: z.string(),
  operationId: z.string().optional(),
  guards: z.array(routeGuardSchema),
} satisfies Partial<Record<keyof GeneratedRouteMeta, z.ZodType>>

export const routeManifestSchema = z
  .object({
    routes: z.array(z.object(routeMetaShape).loose()),
    capabilities: z.array(z.object(capabilityShape).loose()),
  })
  .loose() satisfies z.ZodType<GeneratedRouteManifest, GeneratedRouteManifest>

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
  method: z.enum(HTTP_METHODS),
  path: z.string(),
  guards: z.array(routeGuardSchema),
  allowed: z.boolean(),
} satisfies Partial<Record<keyof GeneratedUserRouteMeta, z.ZodType>>

const userCapabilityShape = {
  key: z.string(),
  description: z.string(),
  allowed: z.boolean(),
} satisfies Partial<Record<keyof GeneratedUserCapability, z.ZodType>>

export const userRouteManifestSchema = z
  .object({
    uid: z.string(),
    roles: z.array(z.string()),
    routes: z.array(z.object(userRouteMetaShape).loose()),
    capabilities: z.array(z.object(userCapabilityShape).loose()),
  })
  .loose() satisfies z.ZodType<GeneratedUserRouteManifest, GeneratedUserRouteManifest>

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
    queryFn: async (): Promise<GeneratedRouteManifest> => {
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
    queryFn: async (): Promise<GeneratedUserRouteManifest> => {
      const { data } = await hendrix.getMyAuthzRoutes()
      return userRouteManifestSchema.parse(data)
    },
  })
}
