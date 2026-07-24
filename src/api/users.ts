import type { AdminUser as GeneratedAdminUser } from '@notero/litejam-api-client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'

import { hendrix } from './client'

/**
 * Admin user management, backed by `GET /v1/user` and
 * `PATCH /v1/user/{uid}/enabled`, called through the generated OpenAPI client.
 *
 * Both endpoints are admin-only — callers must gate on `user:read` first, or
 * the request comes back 403.
 *
 * There is deliberately no create or delete here: the API exposes neither.
 * Removing an account is modelled as suspend/restore instead.
 *
 * As in organizations.ts, the generated models are types only — every field is
 * optional and nothing is validated at runtime — so responses are still parsed
 * with zod before the UI sees them.
 */

const organizationMembershipSchema = z
  .object({
    organization: z
      .object({
        id: z.number(),
        name: z.string(),
        description: z.string().nullable().optional(),
      })
      .loose(),
  })
  .loose()

/**
 * Mirrors the `AdminUser` schema. Unknown fields pass through untouched.
 *
 * The `satisfies` clause is a drift guard — see organizations.ts.
 */
const adminUserShape = {
  uid: z.string(),
  email: z.string().nullable().optional(),
  emailVerified: z.boolean().optional(),
  displayName: z.string().nullable().optional(),
  firstName: z.string().nullable().optional(),
  lastName: z.string().nullable().optional(),
  picture: z.string().nullable().optional(),
  roles: z.array(z.string()).default([]),
  enabled: z.boolean(),
  disabledAt: z.string().nullable().optional(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
  organizations: z.array(organizationMembershipSchema).optional(),
} satisfies Partial<Record<keyof GeneratedAdminUser, z.ZodType>>

export const adminUserSchema = z.object(adminUserShape).loose()

export const adminUserListSchema = z
  .object({
    items: z.array(adminUserSchema),
    total: z.number(),
    page: z.number().optional(),
    limit: z.number().optional(),
  })
  .loose()

export type AdminUser = z.infer<typeof adminUserSchema>
export type AdminUserList = z.infer<typeof adminUserListSchema>

/** Every name field is nullable, so fall through until something is printable. */
export function displayNameOf(user: AdminUser): string {
  if (user.displayName) return user.displayName

  const full = [user.firstName, user.lastName].filter(Boolean).join(' ').trim()
  if (full) return full

  return user.email ?? user.uid
}

export interface UsersQuery {
  page: number
  limit: number
  /** Tri-state: `true` active only, `false` suspended only, omitted for both. */
  enabled?: boolean
  q?: string
  /** Members of this organization only. */
  organizationId?: number
  /** Non-members only — the candidate list for an "add member" picker. */
  excludeOrganizationId?: number
}

export const usersKey = (params: UsersQuery) => ['users', params] as const

export function useUsers(params: UsersQuery, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: usersKey(params),
    enabled: options?.enabled ?? true,
    queryFn: async (): Promise<AdminUserList> => {
      // Passing `undefined` is how the generated client expresses "omit this
      // parameter", so the tri-state `enabled` maps across directly and the
      // hand-rolled query-string assembly this replaced is no longer needed.
      const { data } = await hendrix.listUsers({
        q: params.q || undefined,
        page: params.page,
        limit: params.limit,
        organizationId: params.organizationId,
        excludeOrganizationId: params.excludeOrganizationId,
        enabled: params.enabled,
      })
      return adminUserListSchema.parse(data)
    },
  })
}

/** Suspend (`enabled: false`) or restore (`true`) an account. Admin only. */
export function useSetUserEnabled() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ uid, enabled }: { uid: string; enabled: boolean }): Promise<AdminUser> => {
      const { data } = await hendrix.setUserEnabled({ uid, setUserEnabledRequest: { enabled } })
      return adminUserSchema.parse(data)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  })
}
