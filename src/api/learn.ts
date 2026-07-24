import type {
  LearnBase as GeneratedLearn,
  LearnSection as GeneratedLearnSection,
} from '@notero/litejam-api-client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { TFunction } from 'i18next'
import { z } from 'zod'

import { hendrix } from './client'

/**
 * Learn catalogue, backed by /v1/learn.
 *
 * Requests go through the generated OpenAPI client, so paths, verbs and
 * parameter names come from the spec: create is **PUT** (`createLearn`), edits
 * are **PATCH** (`updateLearn`), and the list endpoint is **server-paginated**
 * (`page`/`limit`, no `q`) — unlike organizations, which returns a bare array.
 *
 * The zod schemas here are load-bearing for three reasons beyond the usual "the
 * generated models are all-optional and never validated":
 *   1. `LearnList` / `LearnSectionList` are generated as bare `PaginationMeta`
 *      — the generator collapsed the allOf and dropped `items`. So the list
 *      wrappers below are hand-written `z.object`s, not drift-guarded.
 *   2. `LearnWithProgression` collapsed to `LearnBase`, dropping `progression`.
 *      `learnDetailSchema` adds it back.
 *   3. `CreateLearnBody` is an alias of `UpsertLearnBody` (everything optional),
 *      but the spec requires `name` on create — enforced in the form's schema.
 *
 * Reading and every mutation are open to admin and creator (`learn:manage`).
 */

export const LEARN_TYPES = ['COURSE', 'BOOK'] as const
export type LearnType = (typeof LEARN_TYPES)[number]

/**
 * `satisfies` is the drift guard: a key that is not a property of the generated
 * `LearnBase` fails to compile, so a field renamed or dropped in the spec breaks
 * the build instead of silently parsing to `undefined`. Value types stay ours —
 * the generator drops `nullable`, and the backend really returns `null` for
 * optional text.
 */
const learnShape = {
  id: z.number(),
  name: z.string(),
  description: z.string().nullable().optional(),
  type: z.enum(LEARN_TYPES).optional(),
  isPremium: z.boolean().optional(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
  ownerUser: z
    .object({
      uid: z.string().optional(),
      displayName: z.string().nullable().optional(),
      organization: z
        .object({
          name: z.string().optional(),
          description: z.string().nullable().optional(),
        })
        .loose()
        .nullable()
        .optional(),
    })
    .loose()
    .nullable()
    .optional(),
  difficulty: z.string().nullable().optional(),
  fileUploadCoverUrl: z.string().nullable().optional(),
  badges: z.array(z.string()).optional(),
  styles: z.array(z.string()).optional(),
  sectionCount: z.number().optional(),
} satisfies Partial<Record<keyof GeneratedLearn, z.ZodType>>

export const learnSchema = z.object(learnShape).loose()

/**
 * getLearn's response. `progression` is added back here because the generated
 * `LearnWithProgression` type lost it (see file header).
 */
export const learnDetailSchema = learnSchema.extend({
  progression: z
    .object({
      totalItems: z.number(),
      completedItems: z.number(),
      completionRatio: z.number(),
    })
    .loose()
    .optional(),
})

/** Hand-written because the generated `LearnList` dropped `items`. */
export const learnListSchema = z
  .object({
    items: z.array(learnSchema),
    total: z.number(),
    page: z.number().optional(),
    limit: z.number().optional(),
  })
  .loose()

const learnSectionShape = {
  id: z.number(),
  name: z.string(),
  description: z.string().nullable().optional(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
  itemCount: z.number().optional(),
} satisfies Partial<Record<keyof GeneratedLearnSection, z.ZodType>>

export const learnSectionSchema = z.object(learnSectionShape).loose()

export const learnSectionListSchema = z
  .object({
    items: z.array(learnSectionSchema),
    total: z.number(),
    page: z.number().optional(),
    limit: z.number().optional(),
  })
  .loose()

/** Badges, styles and difficulties are all `{ id, name }` lookup lists. */
const referenceItemSchema = z.object({ id: z.number(), name: z.string() }).loose()

export type Learn = z.infer<typeof learnSchema>
export type LearnDetail = z.infer<typeof learnDetailSchema>
export type LearnList = z.infer<typeof learnListSchema>
export type LearnSection = z.infer<typeof learnSectionSchema>

/** Payload for create/edit — `name` required on create, everything else optional. */
export interface LearnDraft {
  name: string
  description?: string
  type?: LearnType
  isPremium?: boolean
  difficulty?: string
  badges?: string[]
  styles?: string[]
}

/** COURSE / BOOK → a localised label. */
export function learnTypeLabel(type: LearnType | undefined, t: TFunction): string {
  return type === 'BOOK' ? t('learn.typeBook') : t('learn.typeCourse')
}

export interface LearnQuery {
  page: number
  limit: number
}

export const learnListKey = (params: LearnQuery) => ['learn', 'list', params] as const
export const learnKey = (id: number) => ['learn', id] as const
export const learnSectionsKey = (id: number, params: LearnQuery) =>
  ['learn', id, 'sections', params] as const
export const learnBadgesKey = ['learn', 'badges'] as const
export const learnStylesKey = ['learn', 'styles'] as const
export const learnDifficultiesKey = ['learn', 'difficulties'] as const

export function useLearnList(params: LearnQuery) {
  return useQuery({
    queryKey: learnListKey(params),
    queryFn: async (): Promise<LearnList> => {
      const { data } = await hendrix.listLearn({ page: params.page, limit: params.limit })
      return learnListSchema.parse(data)
    },
  })
}

export function useLearn(id: number) {
  return useQuery({
    queryKey: learnKey(id),
    enabled: Number.isFinite(id),
    queryFn: async (): Promise<LearnDetail> => {
      const { data } = await hendrix.getLearn({ id })
      return learnDetailSchema.parse(data)
    },
  })
}

export function useLearnSections(id: number, params: LearnQuery) {
  return useQuery({
    queryKey: learnSectionsKey(id, params),
    enabled: Number.isFinite(id),
    queryFn: async () => {
      const { data } = await hendrix.listLearnSections({
        id,
        page: params.page,
        limit: params.limit,
      })
      return learnSectionListSchema.parse(data)
    },
  })
}

/** Names only — that is what the form's Select/MultiSelect bind to. */
function referenceNames(data: unknown): string[] {
  return referenceItemSchema
    .array()
    .parse(data)
    .map((item) => item.name)
}

export function useLearnBadges() {
  return useQuery({
    queryKey: learnBadgesKey,
    queryFn: async (): Promise<string[]> => referenceNames((await hendrix.listLearnBadges()).data),
  })
}

export function useLearnStyles() {
  return useQuery({
    queryKey: learnStylesKey,
    queryFn: async (): Promise<string[]> => referenceNames((await hendrix.listLearnStyles()).data),
  })
}

export function useLearnDifficulties() {
  return useQuery({
    queryKey: learnDifficultiesKey,
    queryFn: async (): Promise<string[]> =>
      referenceNames((await hendrix.listLearnDifficulties()).data),
  })
}

export function useCreateLearn() {
  const queryClient = useQueryClient()

  return useMutation({
    // Create is PUT, not POST — the spec models it as an upsert.
    mutationFn: async (draft: LearnDraft): Promise<Learn> => {
      const { data } = await hendrix.createLearn({ createLearnBody: draft })
      return learnSchema.parse(data)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['learn', 'list'] }),
  })
}

export function useUpdateLearn() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, ...patch }: LearnDraft & { id: number }): Promise<Learn> => {
      const { data } = await hendrix.updateLearn({ id, upsertLearnBody: patch })
      return learnSchema.parse(data)
    },
    onSuccess: (learn) => {
      void queryClient.invalidateQueries({ queryKey: ['learn', 'list'] })
      void queryClient.invalidateQueries({ queryKey: learnKey(learn.id) })
    },
  })
}

export function useDeleteLearn() {
  const queryClient = useQueryClient()

  return useMutation({
    // Soft delete: 204 with no body, so nothing to parse.
    mutationFn: async (id: number): Promise<void> => {
      await hendrix.deleteLearn({ id })
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['learn', 'list'] }),
  })
}
