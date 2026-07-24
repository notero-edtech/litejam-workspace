import type {
  Organization as GeneratedOrganization,
  UserOnOrganization as GeneratedUserOnOrganization,
} from '@notero/litejam-api-client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'

import { hendrix } from './client'

/**
 * Organizations, backed by /v1/organization.
 *
 * Requests go through the generated OpenAPI client, so paths, HTTP verbs and
 * parameter names come from the spec rather than from string literals here.
 * That already caught the two things easiest to get wrong: creating uses
 * **PUT** (not POST), and the list endpoint returns a bare array with no
 * pagination envelope and no `q`, so filtering happens client side.
 *
 * The zod schemas below stay, because the generated models are *not* a runtime
 * contract: the generator marks every property optional and casts the response
 * without validating it. Parsing here keeps the non-optional domain types the
 * UI is written against (`org.name` is a `string`, not `string | undefined`)
 * and still fails loudly if the backend drifts from the spec.
 *
 * Reading is open to any signed-in user; every mutation is admin-only.
 */

/**
 * `satisfies` is the drift guard: it fails to compile if a key here is not a
 * property of the generated `Organization`, so a field renamed or dropped in the
 * spec breaks the build instead of silently parsing to `undefined`. It is
 * deliberately `Partial`, since parsing a subset of the response is fine.
 *
 * The value types stay ours, not the generator's — the generator drops
 * `nullable`, and the backend really does return `null` for optional text.
 */
const organizationShape = {
  id: z.number(),
  name: z.string(),
  description: z.string().nullable().optional(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
  deletedAt: z.string().nullable().optional(),
} satisfies Partial<Record<keyof GeneratedOrganization, z.ZodType>>

export const organizationSchema = z.object(organizationShape).loose()

/** The nested `user` here is thinner than AdminUser — notably it has no email. */
const userOnOrganizationShape = {
  id: z.number(),
  userUid: z.string(),
  organizationId: z.number(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
  deletedAt: z.string().nullable().optional(),
  user: z
    .object({
      uid: z.string(),
      displayName: z.string().nullable().optional(),
      firstName: z.string().nullable().optional(),
      lastName: z.string().nullable().optional(),
      picture: z.string().nullable().optional(),
    })
    .loose(),
} satisfies Partial<Record<keyof GeneratedUserOnOrganization, z.ZodType>>

export const userOnOrganizationSchema = z.object(userOnOrganizationShape).loose()

export type Organization = z.infer<typeof organizationSchema>
export type OrganizationMember = z.infer<typeof userOnOrganizationSchema>

export interface OrganizationDraft {
  name: string
  description?: string
}

/** Members carry no email, so the fallback chain differs from displayNameOf(). */
export function memberNameOf(member: OrganizationMember): string {
  const { user } = member
  if (user.displayName) return user.displayName

  const full = [user.firstName, user.lastName].filter(Boolean).join(' ').trim()
  return full || user.uid
}

export const organizationsKey = ['organizations'] as const
export const organizationKey = (id: number) => ['organization', id] as const
export const organizationMembersKey = (id: number) => ['organization', id, 'members'] as const

export function useOrganizations() {
  return useQuery({
    queryKey: organizationsKey,
    queryFn: async (): Promise<Organization[]> => {
      const { data } = await hendrix.listOrganizations()
      return organizationSchema.array().parse(data)
    },
  })
}

export function useOrganization(id: number) {
  return useQuery({
    queryKey: organizationKey(id),
    enabled: Number.isFinite(id),
    queryFn: async (): Promise<Organization> => {
      const { data } = await hendrix.getOrganization({ id })
      return organizationSchema.parse(data)
    },
  })
}

export function useOrganizationMembers(id: number) {
  return useQuery({
    queryKey: organizationMembersKey(id),
    enabled: Number.isFinite(id),
    queryFn: async (): Promise<OrganizationMember[]> => {
      const { data } = await hendrix.listOrganizationMembers({ id })
      return userOnOrganizationSchema.array().parse(data)
    },
  })
}

export function useCreateOrganization() {
  const queryClient = useQueryClient()

  return useMutation({
    // The generated method is PUT, not POST — the spec models create as an
    // idempotent upsert.
    mutationFn: async (draft: OrganizationDraft): Promise<Organization> => {
      const { data } = await hendrix.createOrganization({ createOrganizationBody: draft })
      return organizationSchema.parse(data)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: organizationsKey }),
  })
}

export function useUpdateOrganization() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      id,
      ...patch
    }: OrganizationDraft & { id: number }): Promise<Organization> => {
      const { data } = await hendrix.updateOrganization({ id, upsertOrganizationBody: patch })
      return organizationSchema.parse(data)
    },
    onSuccess: (organization) => {
      void queryClient.invalidateQueries({ queryKey: organizationsKey })
      void queryClient.invalidateQueries({ queryKey: organizationKey(organization.id) })
    },
  })
}

export function useDeleteOrganization() {
  const queryClient = useQueryClient()

  return useMutation({
    // Soft delete: 204 with no body, so nothing to parse.
    mutationFn: async (id: number): Promise<void> => {
      await hendrix.deleteOrganization({ id })
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: organizationsKey }),
  })
}

export function useAddOrganizationMember() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, uid }: { id: number; uid: string }): Promise<OrganizationMember> => {
      const { data } = await hendrix.addOrganizationMember({ id, uid })
      return userOnOrganizationSchema.parse(data)
    },
    onSuccess: (_result, { id }) => {
      void queryClient.invalidateQueries({ queryKey: organizationMembersKey(id) })
      // The picker filters on excludeOrganizationId, so its results change too.
      void queryClient.invalidateQueries({ queryKey: ['users'] })
    },
  })
}

export function useRemoveOrganizationMember() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, uid }: { id: number; uid: string }): Promise<void> => {
      await hendrix.removeOrganizationMember({ id, uid })
    },
    onSuccess: (_result, { id }) => {
      void queryClient.invalidateQueries({ queryKey: organizationMembersKey(id) })
      void queryClient.invalidateQueries({ queryKey: ['users'] })
    },
  })
}
