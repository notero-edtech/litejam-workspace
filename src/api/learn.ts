import type {
  LearnBase as GeneratedLearn,
  LearnSection as GeneratedLearnSection,
  LearnSectionItem as GeneratedLearnSectionItem,
  MediaItem as GeneratedMediaItem,
  UpdateMediaItemRequest,
  UpsertMediaItemBody,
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
 * The zod schemas here are load-bearing for two reasons beyond the usual "the
 * generated models are all-optional and never validated":
 *   1. `LearnList` / `LearnSectionList` are generated as bare `PaginationMeta`
 *      — the generator collapsed the allOf and dropped `items`. So the list
 *      wrappers below are hand-written `z.object`s, not drift-guarded.
 *   2. `CreateLearnBody` is an alias of `UpsertLearnBody` (everything optional),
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
 * `getLearn` also returns a `progression` object, but it is the *caller's own*
 * course progress — meaningless in this admin back office, so it is deliberately
 * not modelled or shown. Aggregate learner analytics will need a separate
 * endpoint.
 */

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

const learnSectionItemShape = {
  id: z.number(),
  name: z.string(),
  description: z.string().nullable().optional(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
  mediaItemCount: z.number().optional(),
} satisfies Partial<Record<keyof GeneratedLearnSectionItem, z.ZodType>>

export const learnSectionItemSchema = z.object(learnSectionItemShape).loose()

export const learnSectionItemListSchema = z
  .object({
    items: z.array(learnSectionItemSchema),
    total: z.number(),
    page: z.number().optional(),
    limit: z.number().optional(),
  })
  .loose()

/**
 * The media types this UI knows how to label and icon. The backend's
 * `/v1/learn/media-types` is the source of truth and already carries more than
 * this (e.g. SYNC_VIDEO_AND_SONG, VIDEO_SECTION), so `mediaType` is parsed as a
 * plain string everywhere — an unknown type falls back to a generic
 * label/icon instead of crashing the parse.
 */
export const MEDIA_TYPES = [
  'VIDEO',
  'QUIZ',
  'EXERCISE',
  'TAB',
  'BACKING_TRACK',
  'SONG_AI',
  'PROGRESSION',
] as const
export type MediaType = (typeof MEDIA_TYPES)[number]

/**
 * `userProgression` is intentionally left out: it is the *caller's own* progress
 * on the media item, which is meaningless in this admin back office (see the
 * note on `learnSchema` about the same decision for learn-level progression).
 */
const mediaItemShape = {
  id: z.number(),
  name: z.string(),
  description: z.string().nullable().optional(),
  // Parsed loosely (not `z.enum`): the backend has media types the generated
  // client doesn't know about, and a strict enum would reject the whole row.
  mediaType: z.string().optional(),
  tags: z.array(z.string()).optional(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
  fileUrl: z.string().nullable().optional(),
  durationMs: z.number().nullable().optional(),
} satisfies Partial<Record<keyof GeneratedMediaItem, z.ZodType>>

export const mediaItemSchema = z.object(mediaItemShape).loose()

export const mediaItemListSchema = z
  .object({
    items: z.array(mediaItemSchema),
    total: z.number(),
    page: z.number().optional(),
    limit: z.number().optional(),
  })
  .loose()

/** A media type paired with the MIME allow-list of files it accepts. `key` is a
 * plain string so a new backend type never breaks the whole list. */
const mediaTypeInfoSchema = z.object({ key: z.string(), mimetype: z.array(z.string()) }).loose()
export type MediaTypeInfo = z.infer<typeof mediaTypeInfoSchema>

/**
 * A media type is uploadable when its MIME allow-list is non-empty (`[]` means
 * upload is blocked, e.g. PROGRESSION).
 */
export function isUploadableType(info: MediaTypeInfo): boolean {
  return info.mimetype.length > 0
}

/**
 * File extensions per MIME type, for the `accept` attribute.
 *
 * A file dialog greys out anything it cannot map, and browsers report several of
 * these files as `application/octet-stream`, so the extension has to be listed
 * next to the MIME type. Hand-written rather than pulled from `mime-db`: the
 * backend's whole allow-list is `image/*`, `video/*`, `audio/mpeg`,
 * `application/json` and `application/gpx+xml` — the globs need no lookup, and
 * mime-db does not know the `.gp*` Guitar Pro extensions this system uses
 * anyway (which is why the reference implementation carries its own EXTRA_EXT).
 */
const MIME_EXTENSIONS: Record<string, string[]> = {
  'audio/mpeg': ['.mp3'],
  'application/json': ['.json'],
  'application/gpx+xml': ['.gpx', '.gp', '.gp3', '.gp4', '.gp5'],
}

/**
 * The tokens a file input should accept, or `null` for no restriction. An exact
 * MIME type with no extensions mapped still contributes itself, so an unknown
 * type widens the dialog rather than emptying it.
 */
function acceptTokens(mimetype: string[]): string[] | null {
  if (mimetype.length === 0 || mimetype.includes('*')) return null
  return mimetype.flatMap((mime) =>
    mime.endsWith('/*') ? [mime] : [mime, ...(MIME_EXTENSIONS[mime] ?? [])],
  )
}

/**
 * The `accept` attribute for a file input given a type's MIME allow-list.
 * `["*"]` (any) and `[]` map to no restriction (undefined).
 */
export function mediaAcceptAttr(mimetype: string[]): string | undefined {
  return acceptTokens(mimetype)?.join(',')
}

/**
 * The human-readable half of the same thing — "support: (.mp3, .json)". Built
 * from `acceptTokens` so the hint can never disagree with the attribute.
 */
export function mediaSupportHint(mimetype: string[]): string | undefined {
  const tokens = acceptTokens(mimetype)
  if (!tokens) return undefined
  const extensions = tokens.filter((token) => token.startsWith('.'))
  return (extensions.length > 0 ? extensions : tokens).join(', ')
}

/** Badges, styles and difficulties are all `{ id, name }` lookup lists. */
const referenceItemSchema = z.object({ id: z.number(), name: z.string() }).loose()

export type Learn = z.infer<typeof learnSchema>
export type LearnList = z.infer<typeof learnListSchema>
export type LearnSection = z.infer<typeof learnSectionSchema>
export type LearnSectionItem = z.infer<typeof learnSectionItemSchema>
export type MediaItem = z.infer<typeof mediaItemSchema>

/** Sections and section-items both carry just a name and description. */
export interface SectionDraft {
  name: string
  description?: string
}
export type SectionItemDraft = SectionDraft

/**
 * The editable part of a media item.
 *
 * `mediaType` is absent on purpose: it is fixed at creation and the edit form
 * locks it, so it is only part of the create payload. `fileUploadId` is optional
 * because omitting it is how "keep the current file" is expressed — see
 * `useUpdateMediaItem`.
 */
export interface MediaItemDraft {
  name: string
  description?: string
  tags?: string[]
  fileUploadId?: number
}

const MEDIA_TYPE_LABEL_KEYS: Record<MediaType, string> = {
  VIDEO: 'learn.mediaTypeVideo',
  QUIZ: 'learn.mediaTypeQuiz',
  EXERCISE: 'learn.mediaTypeExercise',
  TAB: 'learn.mediaTypeTab',
  BACKING_TRACK: 'learn.mediaTypeBackingTrack',
  SONG_AI: 'learn.mediaTypeSongAi',
  PROGRESSION: 'learn.mediaTypeProgression',
}

/**
 * A media type → a display label. Known types are localised; an unknown type
 * (one the backend added that this UI hasn't caught up to) is humanised from its
 * key, e.g. `SYNC_VIDEO_AND_SONG` → `Sync Video And Song`.
 */
export function mediaTypeLabel(type: string | undefined, t: TFunction): string {
  if (!type) return ''
  const key = MEDIA_TYPE_LABEL_KEYS[type as MediaType]
  if (key) return t(key)
  return type
    .split('_')
    .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
    .join(' ')
}

/**
 * A backing track is one MP3 plus one chord JSON, but `/match` links exactly one
 * file per media item — so creating one produces *two* items with the same name,
 * told apart by their tags.
 */
export const PAIR_MEDIA_TYPE = 'BACKING_TRACK'

/**
 * Types whose file is a quiz spec written in-app rather than picked from disk.
 * An EXERCISE is the same JSON as a QUIZ, only presented differently downstream.
 */
export const BUILDER_MEDIA_TYPES = ['QUIZ', 'EXERCISE'] as const

export function isQuizMediaType(mediaType: string | undefined): boolean {
  return mediaType != null && BUILDER_MEDIA_TYPES.includes(mediaType as 'QUIZ' | 'EXERCISE')
}

export type MediaFormBranch = 'single' | 'pair' | 'quiz'

/** Which shape the media form takes for a type. */
export function mediaFormBranch(mediaType: string, isEdit: boolean): MediaFormBranch {
  // Editing a backing track edits one half — an ordinary single-file item.
  if (mediaType === PAIR_MEDIA_TYPE && !isEdit) return 'pair'
  // Quizzes get the builder both ways round: on edit it is seeded from the file.
  if (isQuizMediaType(mediaType)) return 'quiz'
  return 'single'
}

/** Payload for create/edit — `name` required on create, everything else optional. */
export interface LearnDraft {
  name: string
  description?: string
  type?: LearnType
  isPremium?: boolean
  difficulty?: string
  badges?: string[]
  styles?: string[]
  /** Links an already-uploaded image as the cover. */
  fileUploadCoverId?: number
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
export const learnSectionKey = (id: number, lsId: number) =>
  ['learn', id, 'section', lsId] as const
export const learnSectionItemsKey = (id: number, lsId: number, params: LearnQuery) =>
  ['learn', id, 'section', lsId, 'items', params] as const
export const learnSectionItemKey = (id: number, lsId: number, lsiId: number) =>
  ['learn', id, 'section', lsId, 'item', lsiId] as const
export const mediaItemsKey = (id: number, lsId: number, lsiId: number, params: LearnQuery) =>
  ['learn', id, 'section', lsId, 'item', lsiId, 'media', params] as const
export const mediaTypesKey = ['learn', 'media-types'] as const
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
    queryFn: async (): Promise<Learn> => {
      const { data } = await hendrix.getLearn({ id })
      return learnSchema.parse(data)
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

/**
 * Sections and section-items below.
 *
 * Every mutation invalidates the whole `['learn', id]` subtree in one call: the
 * learn detail, its section list, each section detail and its item list all key
 * off that prefix, and they carry embedded counts (`sectionCount`, `itemCount`,
 * `mediaItemCount`) that a narrower invalidation would leave stale.
 */

export function useLearnSection(id: number, lsId: number) {
  return useQuery({
    queryKey: learnSectionKey(id, lsId),
    enabled: Number.isFinite(id) && Number.isFinite(lsId),
    queryFn: async (): Promise<LearnSection> => {
      const { data } = await hendrix.getLearnSection({ id, lsId })
      return learnSectionSchema.parse(data)
    },
  })
}

export function useCreateLearnSection() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, ...draft }: SectionDraft & { id: number }): Promise<LearnSection> => {
      const { data } = await hendrix.createLearnSection({ id, createLearnSectionBody: draft })
      return learnSectionSchema.parse(data)
    },
    onSuccess: (_result, { id }) => queryClient.invalidateQueries({ queryKey: ['learn', id] }),
  })
}

export function useUpdateLearnSection() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      id,
      lsId,
      ...patch
    }: SectionDraft & { id: number; lsId: number }): Promise<LearnSection> => {
      const { data } = await hendrix.updateLearnSection({ id, lsId, upsertLearnSectionBody: patch })
      return learnSectionSchema.parse(data)
    },
    onSuccess: (_result, { id }) => queryClient.invalidateQueries({ queryKey: ['learn', id] }),
  })
}

export function useDeleteLearnSection() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, lsId }: { id: number; lsId: number }): Promise<void> => {
      await hendrix.deleteLearnSection({ id, lsId })
    },
    onSuccess: (_result, { id }) => queryClient.invalidateQueries({ queryKey: ['learn', id] }),
  })
}

export function useLearnSectionItems(id: number, lsId: number, params: LearnQuery) {
  return useQuery({
    queryKey: learnSectionItemsKey(id, lsId, params),
    enabled: Number.isFinite(id) && Number.isFinite(lsId),
    queryFn: async () => {
      const { data } = await hendrix.listLearnSectionItems({
        id,
        lsId,
        page: params.page,
        limit: params.limit,
      })
      return learnSectionItemListSchema.parse(data)
    },
  })
}

export function useCreateLearnSectionItem() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      id,
      lsId,
      ...draft
    }: SectionItemDraft & { id: number; lsId: number }): Promise<LearnSectionItem> => {
      const { data } = await hendrix.createLearnSectionItem({
        id,
        lsId,
        createLearnSectionItemBody: draft,
      })
      return learnSectionItemSchema.parse(data)
    },
    onSuccess: (_result, { id }) => queryClient.invalidateQueries({ queryKey: ['learn', id] }),
  })
}

export function useUpdateLearnSectionItem() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      id,
      lsId,
      lsiId,
      ...patch
    }: SectionItemDraft & { id: number; lsId: number; lsiId: number }): Promise<LearnSectionItem> => {
      const { data } = await hendrix.updateLearnSectionItem({
        id,
        lsId,
        lsiId,
        upsertLearnSectionItemBody: patch,
      })
      return learnSectionItemSchema.parse(data)
    },
    onSuccess: (_result, { id }) => queryClient.invalidateQueries({ queryKey: ['learn', id] }),
  })
}

export function useDeleteLearnSectionItem() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      id,
      lsId,
      lsiId,
    }: {
      id: number
      lsId: number
      lsiId: number
    }): Promise<void> => {
      await hendrix.deleteLearnSectionItem({ id, lsId, lsiId })
    },
    onSuccess: (_result, { id }) => queryClient.invalidateQueries({ queryKey: ['learn', id] }),
  })
}

/**
 * Media items — the leaf content under a section item. Every one of them points
 * at exactly one uploaded file, so creating or relinking always starts with an
 * upload from `api/files.ts`.
 */

export function useLearnSectionItem(id: number, lsId: number, lsiId: number) {
  return useQuery({
    queryKey: learnSectionItemKey(id, lsId, lsiId),
    enabled: Number.isFinite(id) && Number.isFinite(lsId) && Number.isFinite(lsiId),
    queryFn: async (): Promise<LearnSectionItem> => {
      const { data } = await hendrix.getLearnSectionItem({ id, lsId, lsiId })
      return learnSectionItemSchema.parse(data)
    },
  })
}

export function useMediaItems(id: number, lsId: number, lsiId: number, params: LearnQuery) {
  return useQuery({
    queryKey: mediaItemsKey(id, lsId, lsiId, params),
    enabled: Number.isFinite(id) && Number.isFinite(lsId) && Number.isFinite(lsiId),
    queryFn: async () => {
      const { data } = await hendrix.listMediaItems({
        id,
        lsId,
        lsiId,
        page: params.page,
        limit: params.limit,
      })
      return mediaItemListSchema.parse(data)
    },
  })
}

export function useUpdateMediaItem() {
  const queryClient = useQueryClient()

  return useMutation({
    // PATCH — the body is `updateMediaItemRequest` and every field is optional.
    mutationFn: async ({
      id,
      lsId,
      lsiId,
      miId,
      name,
      description,
      tags,
      fileUploadId,
    }: MediaItemDraft & {
      id: number
      lsId: number
      lsiId: number
      miId: number
    }): Promise<MediaItem> => {
      // Built field by field rather than spread: leaving `fileUploadId` out is
      // what keeps the currently linked file, and sending `null` instead is a
      // different request the API does not accept. `mediaType` is never sent —
      // it is fixed at creation.
      const body: UpdateMediaItemRequest = { name, description, tags }
      if (fileUploadId !== undefined) body.fileUploadId = fileUploadId

      const { data } = await hendrix.updateMediaItem({
        id,
        lsId,
        lsiId,
        miId,
        updateMediaItemRequest: body,
      })
      return mediaItemSchema.parse(data)
    },
    onSuccess: (_result, { id }) => queryClient.invalidateQueries({ queryKey: ['learn', id] }),
  })
}

export function useDeleteMediaItem() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      id,
      lsId,
      lsiId,
      miId,
    }: {
      id: number
      lsId: number
      lsiId: number
      miId: number
    }): Promise<void> => {
      await hendrix.deleteMediaItem({ id, lsId, lsiId, miId })
    },
    onSuccess: (_result, { id }) => queryClient.invalidateQueries({ queryKey: ['learn', id] }),
  })
}

/**
 * Media creation.
 *
 * Adding a media item is two steps: upload the file (see `api/files.ts`) to get
 * a `fileUploadId`, then link it. Linking goes through `PUT .../match`, not the
 * create-only `PUT .../media-item`: match upserts on the
 * (section item, file upload) pair and restores an item that had been
 * soft-deleted, where create answers 409 for both cases.
 */

export function useMediaTypes() {
  return useQuery({
    queryKey: mediaTypesKey,
    // Server config, not content: it can be fetched once and kept for the session.
    staleTime: Infinity,
    queryFn: async (): Promise<MediaTypeInfo[]> => {
      const { data } = await hendrix.listMediaTypes()
      return mediaTypeInfoSchema.array().parse(data)
    },
  })
}

export interface MediaMatchPayload {
  id: number
  lsId: number
  lsiId: number
  name: string
  description?: string
  fileUploadId: number
  mediaType: string
  tags?: string[]
}

/** `PUT .../match`, shared by the single-file and backing-track paths. */
async function matchMediaItem({
  id,
  lsId,
  lsiId,
  ...body
}: MediaMatchPayload): Promise<MediaItem> {
  const { data } = await hendrix.matchMediaItem({
    id,
    lsId,
    lsiId,
    // `mediaType` is a string (the generated enum is stale) — cast to the
    // generated body type; the value is validated server side.
    upsertMediaItemBody: {
      ...body,
      mediaType: body.mediaType as UpsertMediaItemBody['mediaType'],
    },
  })
  return mediaItemSchema.parse(data)
}

export function useMatchMediaItem() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: matchMediaItem,
    onSuccess: (_result, { id }) => queryClient.invalidateQueries({ queryKey: ['learn', id] }),
  })
}

/**
 * Create both halves of a backing track: the MP3 and the chord JSON, as two
 * media items sharing a name and separated by their tags.
 *
 * Takes ids that were already uploaded so a retry after a failed link never
 * re-uploads — that would mint a new `fileUploadId`, and since match upserts on
 * that id it would create a duplicate rather than fix the first attempt.
 * Matched one after the other, MP3 first: consumers order these by id, and the
 * MP3 belongs on top.
 */
export function useCreateBackingTrackPair() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      mp3FileUploadId,
      jsonFileUploadId,
      tags = [],
      ...common
    }: Omit<MediaMatchPayload, 'fileUploadId'> & {
      mp3FileUploadId: number
      jsonFileUploadId: number
    }): Promise<{ mp3: MediaItem; json: MediaItem }> => {
      const mp3 = await matchMediaItem({
        ...common,
        fileUploadId: mp3FileUploadId,
        tags: ['mp3', ...tags],
      })
      const json = await matchMediaItem({
        ...common,
        fileUploadId: jsonFileUploadId,
        tags: ['json', ...tags],
      })
      return { mp3, json }
    },
    // Invalidated once for the pair, so the list does not refetch twice.
    onSuccess: (_result, { id }) => queryClient.invalidateQueries({ queryKey: ['learn', id] }),
  })
}
