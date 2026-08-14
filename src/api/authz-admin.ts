import type {
  AuthzGrant as GeneratedAuthzGrant,
  AuthzRoleGrants as GeneratedAuthzRoleGrants,
  AuthzRoleSummary as GeneratedAuthzRoleSummary,
  AuthzUserPermissions as GeneratedAuthzUserPermissions,
  AuthzUserRoles as GeneratedAuthzUserRoles,
} from '@notero/litejam-api-client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'

import { hendrix } from './client'

/**
 * Administration of the permission catalogue — the write side of what
 * `src/auth/authz/` reads.
 *
 * A grant names its target one of two ways and never both: a `permissionKey`
 * for one concrete endpoint (`"GET /v1/learn/:id"`), or a `pattern` glob over
 * the manifest (`"* /v1/learn/attributes/**"`). Granting is an upsert (PATCH,
 * no POST), so setting an effect and changing it are the same call, and the
 * role row is created on demand — there is no "create role" endpoint, a role
 * exists because it has grants.
 *
 * Effects are ALLOW and DENY, and the server resolves them with **a DENY
 * anywhere beating every ALLOW**.
 */

const authzGrantShape = {
  id: z.number(),
  // The generated model declares both of these as required, non-nullable
  // strings, but the server sends `null` for whichever form the grant does not
  // use. Trusting the type here would fail the parse on literally every row.
  permissionKey: z.string().nullable(),
  pattern: z.string().nullable(),
  // Read as a plain string, written as `GrantEffect`. A `z.enum` here would
  // reject the whole grants response the day the server learns a third effect,
  // taking down the Permissions screen over a value we only display.
  effect: z.string(),
  covers: z.number(),
} satisfies Partial<Record<keyof GeneratedAuthzGrant, z.ZodType>>

export const authzGrantSchema = z.object(authzGrantShape).loose()

const authzRoleSummaryShape = {
  role: z.string(),
  grants: z.number(),
} satisfies Partial<Record<keyof GeneratedAuthzRoleSummary, z.ZodType>>

export const authzRoleSummarySchema = z.object(authzRoleSummaryShape).loose()

const authzRoleGrantsShape = {
  role: z.string(),
  grants: z.array(authzGrantSchema),
} satisfies Partial<Record<keyof GeneratedAuthzRoleGrants, z.ZodType>>

export const authzRoleGrantsSchema = z.object(authzRoleGrantsShape).loose()

const authzUserPermissionsShape = {
  uid: z.string(),
  roles: z.array(z.string()),
  overrides: z.array(authzGrantSchema),
  // The server's own resolution of role grants plus overrides — the one place
  // effective access is available without reasoning about globs ourselves.
  keys: z.array(z.string()),
} satisfies Partial<Record<keyof GeneratedAuthzUserPermissions, z.ZodType>>

export const authzUserPermissionsSchema = z.object(authzUserPermissionsShape).loose()

const authzUserRolesShape = {
  uid: z.string(),
  roles: z.array(z.string()),
} satisfies Partial<Record<keyof GeneratedAuthzUserRoles, z.ZodType>>

export const authzUserRolesSchema = z.object(authzUserRolesShape).loose()

export type AuthzGrant = z.infer<typeof authzGrantSchema>
export type AuthzRoleSummary = z.infer<typeof authzRoleSummarySchema>
export type AuthzRoleGrants = z.infer<typeof authzRoleGrantsSchema>
export type AuthzUserPermissions = z.infer<typeof authzUserPermissionsSchema>

/**
 * The effects this app can *set*. Deliberately narrower than what it can read:
 * a grant arrives as whatever string the server stored, but the two values
 * offered in the UI are the two this client understands the meaning of. Same
 * split as the Learn form's closed `Select` over a `z.string()` field.
 */
export type GrantEffect = 'ALLOW' | 'DENY'

/**
 * Whether an effect read back from the server is one this build knows.
 *
 * Display sites must ask rather than assume. Every one of them used to be
 * `effect === 'ALLOW' ? allow : deny`, which would label an unrecognised third
 * effect as a denial — stating the opposite of an ALLOW-like value with full
 * confidence. Unknown is shown as itself instead.
 */
export function isKnownEffect(effect: string): effect is GrantEffect {
  return effect === 'ALLOW' || effect === 'DENY'
}

/** The role every caller implicitly holds. Not a role anyone is assigned. */
export const EVERYONE_ROLE = '*'

export const authzRolesKey = ['authz', 'roles'] as const
export const authzRoleGrantsKey = (role: string) => ['authz', 'role', role] as const
export const authzUserPermissionsKey = (uid: string) => ['authz', 'user', uid] as const

/**
 * Every mutation here can change the *caller's own* effective permissions — an
 * admin editing a role they hold. Invalidating the manifest keeps the rest of
 * the app honest about what the signed-in account may now do.
 *
 * It does not blank the screen: `RequireAuthz` gates on `isPending`, which
 * stays false once data exists, so this refetches in the background and the
 * controls simply re-render in their new state.
 */
const MY_AUTHZ_KEY = ['authz', 'me'] as const

/**
 * Refresh after a role's grants change.
 *
 * The grants query is **returned**, not fired and forgotten: react-query awaits
 * whatever `onSuccess` returns before marking the mutation settled, so this is
 * what keeps a row busy until fresh server data has arrived rather than
 * releasing it onto a value the server has not confirmed.
 *
 * The rest are deliberately not awaited — nothing on screen is waiting for them.
 * Note the prefix used for the caller's own manifest is `['authz','me']` and
 * never bare `['authz']`, which would also match the public route catalogue
 * that `queries.ts` pins at `staleTime: Infinity` on purpose.
 */
function refreshAfterRoleChange(queryClient: ReturnType<typeof useQueryClient>, role: string) {
  // The role list carries a grant count, which just changed.
  void queryClient.invalidateQueries({ queryKey: authzRolesKey })
  void queryClient.invalidateQueries({ queryKey: MY_AUTHZ_KEY })
  // Any cached per-user resolution folds in this role's grants.
  void queryClient.invalidateQueries({ queryKey: ['authz', 'user'] })
  return queryClient.invalidateQueries({ queryKey: authzRoleGrantsKey(role) })
}

/** Same await-the-one-being-watched rule as above, for the per-user endpoints. */
function refreshAfterUserChange(queryClient: ReturnType<typeof useQueryClient>, uid: string) {
  void queryClient.invalidateQueries({ queryKey: MY_AUTHZ_KEY })
  return queryClient.invalidateQueries({ queryKey: authzUserPermissionsKey(uid) })
}

export function useAuthzRoles() {
  return useQuery({
    queryKey: authzRolesKey,
    queryFn: async (): Promise<AuthzRoleSummary[]> => {
      const { data } = await hendrix.listAuthzRoles()
      return authzRoleSummarySchema.array().parse(data)
    },
  })
}

export function useAuthzRoleGrants(role: string, enabled = true) {
  return useQuery({
    queryKey: authzRoleGrantsKey(role),
    enabled: enabled && Boolean(role),
    queryFn: async (): Promise<AuthzRoleGrants> => {
      const { data } = await hendrix.getAuthzRoleGrants({ role })
      return authzRoleGrantsSchema.parse(data)
    },
  })
}

export function useAuthzUserPermissions(uid: string) {
  return useQuery({
    queryKey: authzUserPermissionsKey(uid),
    enabled: Boolean(uid),
    queryFn: async (): Promise<AuthzUserPermissions> => {
      const { data } = await hendrix.getAuthzUserPermissions({ uid })
      return authzUserPermissionsSchema.parse(data)
    },
  })
}

/** Names one grant. Exactly one of the two fields, as the API requires. */
export type GrantTarget = { permissionKey: string; pattern?: never } | { pattern: string; permissionKey?: never }

export function useGrantRolePermission() {
  const queryClient = useQueryClient()

  return useMutation({
    // PATCH is the only verb: granting and re-granting with a different effect
    // are the same upsert.
    mutationFn: async ({
      role,
      effect,
      ...target
    }: GrantTarget & { role: string; effect: GrantEffect }): Promise<AuthzGrant> => {
      const { data } = await hendrix.grantAuthzRolePermission({
        role,
        authzGrantInput: { ...target, effect },
      })
      return authzGrantSchema.parse(data)
    },
    onSuccess: (_result, { role }) => refreshAfterRoleChange(queryClient, role),
  })
}

export function useRevokeRolePermission() {
  const queryClient = useQueryClient()

  return useMutation({
    // 204 with no body.
    mutationFn: async ({ role, ...target }: GrantTarget & { role: string }): Promise<void> => {
      await hendrix.revokeAuthzRolePermission({ role, authzGrantTargetInput: target })
    },
    onSuccess: (_result, { role }) => refreshAfterRoleChange(queryClient, role),
  })
}

export function useGrantUserPermission() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      uid,
      effect,
      ...target
    }: GrantTarget & { uid: string; effect: GrantEffect }): Promise<AuthzGrant> => {
      const { data } = await hendrix.grantAuthzUserPermission({
        uid,
        authzGrantInput: { ...target, effect },
      })
      return authzGrantSchema.parse(data)
    },
    onSuccess: (_result, { uid }) => refreshAfterUserChange(queryClient, uid),
  })
}

export function useRevokeUserPermission() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ uid, ...target }: GrantTarget & { uid: string }): Promise<void> => {
      await hendrix.revokeAuthzUserPermission({ uid, authzGrantTargetInput: target })
    },
    onSuccess: (_result, { uid }) => refreshAfterUserChange(queryClient, uid),
  })
}

export function useAssignUserRole() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ uid, role }: { uid: string; role: string }): Promise<string[]> => {
      const { data } = await hendrix.assignAuthzUserRole({ uid, role })
      return authzUserRolesSchema.parse(data).roles
    },
    onSuccess: (_result, { uid }) => refreshAfterRoleAssignment(queryClient, uid),
  })
}

export function useRevokeUserRole() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ uid, role }: { uid: string; role: string }): Promise<void> => {
      await hendrix.revokeAuthzUserRole({ uid, role })
    },
    onSuccess: (_result, { uid }) => refreshAfterRoleAssignment(queryClient, uid),
  })
}

/**
 * `['users']` is included on the assumption that the role badges the user table
 * shows and the roles `/v1/authz/user/{uid}/role` writes are the same set. They
 * may not be — the table's roles arrive with the Keycloak-backed admin user,
 * while these are documented as coming from the DB's `UserRole` — so this is
 * one cheap refetch bought against the chance that they are mirrored.
 */
function refreshAfterRoleAssignment(queryClient: ReturnType<typeof useQueryClient>, uid: string) {
  void queryClient.invalidateQueries({ queryKey: MY_AUTHZ_KEY })
  void queryClient.invalidateQueries({ queryKey: ['users'] })
  return queryClient.invalidateQueries({ queryKey: authzUserPermissionsKey(uid) })
}
