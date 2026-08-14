import type {
  LearnBase as GeneratedLearn,
  LearnAttribute as GeneratedLearnAttribute,
  LearnAttributeGroup as GeneratedLearnAttributeGroup,
  LearnAttributeOption as GeneratedLearnAttributeOption,
  LearnSection as GeneratedLearnSection,
  LearnSectionItem as GeneratedLearnSectionItem,
  ListMediaTypes200ResponseInner as GeneratedMediaTypeInfo,
  MediaItem as GeneratedMediaItem,
  ReadinessFix as GeneratedReadinessFix,
  ReadinessFixArgs as GeneratedReadinessFixArgs,
  ReadinessReport as GeneratedReadinessReport,
  ReadinessViolation as GeneratedReadinessViolation,
  UpdateMediaItemRequest,
  UpsertMediaItemBody,
} from '@notero/litejam-api-client'
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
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
 * Learn taxonomy is an EAV: instead of fixed `difficulty` / `badges` / `styles`
 * columns, the backend keeps a list of **attribute definitions** (Level,
 * Instrument, Genre, …) and each Learn carries values for them.
 *
 * `type` decides where the values come from — `OPTION` values must be option
 * names under that attribute (unknown names are auto-created server side),
 * `TEXT` values are free text. `cardinality` decides how many are allowed.
 * Both drive which control the form renders, so they are modelled as enums
 * rather than bare strings.
 *
 * Definitions and options are **upserted by name**, and both deletes are soft
 * and cascading — see the mutation hooks further down.
 */
export const LEARN_ATTRIBUTE_TYPES = ['OPTION', 'TEXT'] as const
export type LearnAttributeType = (typeof LEARN_ATTRIBUTE_TYPES)[number]

export const LEARN_ATTRIBUTE_CARDINALITIES = ['SINGLE', 'MULTI'] as const
export type LearnAttributeCardinality = (typeof LEARN_ATTRIBUTE_CARDINALITIES)[number]

/** One selectable value under an `OPTION` attribute. */
const learnAttributeOptionShape = {
  id: z.number(),
  name: z.string(),
} satisfies Partial<Record<keyof GeneratedLearnAttributeOption, z.ZodType>>

const learnAttributeOptionSchema = z.object(learnAttributeOptionShape).loose()

export type LearnAttributeOption = z.infer<typeof learnAttributeOptionSchema>

/** A definition — `GET /v1/learn/attributes`. `options` is empty for `TEXT`. */
const learnAttributeShape = {
  id: z.number(),
  name: z.string(),
  type: z.string().optional(),
  cardinality: z.string().optional(),
  options: z.array(learnAttributeOptionSchema).optional(),
} satisfies Partial<Record<keyof GeneratedLearnAttribute, z.ZodType>>

export const learnAttributeSchema = z.object(learnAttributeShape).loose()

/**
 * One Learn's values for one attribute, as returned on the Learn itself. The
 * definition is repeated here (name/type/cardinality) so a reader needs no
 * second request.
 */
const learnAttributeGroupShape = {
  name: z.string(),
  type: z.string().optional(),
  cardinality: z.string().optional(),
  values: z.array(z.string()).optional(),
} satisfies Partial<Record<keyof GeneratedLearnAttributeGroup, z.ZodType>>

export const learnAttributeGroupSchema = z.object(learnAttributeGroupShape).loose()

export type LearnAttribute = z.infer<typeof learnAttributeSchema>
export type LearnAttributeGroup = z.infer<typeof learnAttributeGroupSchema>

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
  type: z.string().optional(),
  isPremium: z.boolean().optional(),
  // False = hidden from learners. Set only through the dedicated is-enable
  // endpoint — the API is explicit that the update body never carries it.
  isEnable: z.boolean().optional(),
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
  fileUploadCoverUrl: z.string().nullable().optional(),
  attributes: z.array(learnAttributeGroupSchema).optional(),
  sectionCount: z.number().optional(),
  sectionItemCount: z.number().optional(),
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
  // False = hidden from learners. Set only through the dedicated is-enable
  // endpoint — the API is explicit that the update body never carries it.
  isEnable: z.boolean().optional(),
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
  // Not `.nullable()`: the backend sums the probed lengths under this item and
  // counts a file it has not probed yet as 0, so this is a number or absent.
  durationMs: z.number().optional(),
  // False = hidden from learners. Set only through the dedicated is-enable
  // endpoint — the API is explicit that the update body never carries it.
  isEnable: z.boolean().optional(),
  /**
   * Whether the item is assembled and usable, recomputed server side when the
   * item is written. Not the learner's progress — it was called `isCompleted`
   * until the spec renamed it to stop that being read the wrong way.
   *
   * Parsed but deliberately not rendered: on the live server every item reports
   * `false` here while the verify endpoint says three of four are fine, because
   * the flag is only refreshed on the next write. `ReadinessAlert` asks for the
   * live verdict instead of trusting this.
   */
  isReady: z.boolean().optional(),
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
  // False = hidden from learners. Set only through the dedicated is-enable
  // endpoint — the API is explicit that the update body never carries it.
  isEnable: z.boolean().optional(),
  // Whether a learner may save the file. The API is explicit that this is a
  // client-facing hint and nothing more — the file route serves every media
  // item the same way, so it is not enforced when the file is fetched.
  canDownload: z.boolean().optional(),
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

/**
 * The readiness checker's verdict for one section item.
 *
 * `code` and `fn` are parsed as plain strings rather than enums for the same
 * reason `mediaType` is: a rule the server adds tomorrow must not fail the
 * whole parse. Anything unrecognised falls through to "show the message, offer
 * no button", which `readinessFixPlan` below is what enforces.
 */
const readinessFixArgsShape = {
  mediaType: z.string().optional(),
  keep: z.number().optional(),
  mediaItemIds: z.array(z.number()).optional(),
  actions: z.array(z.string()).optional(),
  mediaTypes: z.array(z.string()).optional(),
} satisfies Partial<Record<keyof GeneratedReadinessFixArgs, z.ZodType>>

const readinessFixShape = {
  fn: z.string(),
  args: z.object(readinessFixArgsShape).loose(),
} satisfies Partial<Record<keyof GeneratedReadinessFix, z.ZodType>>

const readinessViolationShape = {
  code: z.string(),
  // Already localised by the server, off the Accept-Language header the client
  // sends — so it is rendered as-is and has no key in our locale files.
  message: z.string(),
  mediaType: z.string(),
  mediaItemIds: z.array(z.number()),
  fix: z.object(readinessFixShape).loose(),
} satisfies Partial<Record<keyof GeneratedReadinessViolation, z.ZodType>>

const readinessReportShape = {
  isReady: z.boolean(),
  violations: z.array(z.object(readinessViolationShape).loose()),
} satisfies Partial<Record<keyof GeneratedReadinessReport, z.ZodType>>

export const readinessReportSchema = z.object(readinessReportShape).loose()

export type ReadinessReport = z.infer<typeof readinessReportSchema>
export type ReadinessViolation = ReadinessReport['violations'][number]

/** What the UI can actually act on, once the flat args have been checked. */
export type ReadinessFixPlan =
  | {
      fn: 'reduceMediaType'
      mediaType: string
      keep: number
      mediaItemIds: number[]
      actions: ReadinessAction[]
    }
  | { fn: 'addMediaTypes'; mediaTypes: string[] }

export type ReadinessAction = 'DELETE' | 'DISABLE'

const READINESS_ACTIONS: readonly string[] = ['DELETE', 'DISABLE']

/**
 * Narrows a fix descriptor into something safe to render, or `null`.
 *
 * The generator flattened the union behind `args`, so every field arrives
 * optional regardless of which `fn` was sent. Rather than trust the pairing,
 * this checks that the fields that particular `fn` needs are actually present.
 * `null` means the caller shows the violation's message and no fix button —
 * the same "stop talking rather than guess" rule the glob matcher follows.
 */
export function readinessFixPlan(violation: ReadinessViolation): ReadinessFixPlan | null {
  const { fn, args } = violation.fix

  if (fn === 'reduceMediaType') {
    const actions = (args.actions ?? []).filter((action): action is ReadinessAction =>
      READINESS_ACTIONS.includes(action),
    )
    if (!args.mediaType || args.keep === undefined || !args.mediaItemIds?.length) return null
    if (actions.length === 0) return null
    return {
      fn: 'reduceMediaType',
      mediaType: args.mediaType,
      keep: args.keep,
      mediaItemIds: args.mediaItemIds,
      actions,
    }
  }

  if (fn === 'addMediaTypes') {
    if (!args.mediaTypes?.length) return null
    return { fn: 'addMediaTypes', mediaTypes: args.mediaTypes }
  }

  return null
}

/**
 * A media type paired with the picker section it belongs to and the MIME
 * allow-list of files it accepts.
 *
 * `key` and `group` are both plain strings, not `z.enum`: a type — or a section
 * — the backend added after this build must not break the whole list (same
 * reasoning as the note on `MEDIA_TYPES` above). `group` and `groupName` are
 * optional because a backend older than the release that introduced them sends
 * neither, and a picker with no sections is a fine fallback.
 */
const mediaTypeInfoShape = {
  key: z.string(),
  group: z.string().optional(),
  groupName: z.string().optional(),
  mimetype: z.array(z.string()),
} satisfies Partial<Record<keyof GeneratedMediaTypeInfo, z.ZodType>>

const mediaTypeInfoSchema = z.object(mediaTypeInfoShape).loose()
export type MediaTypeInfo = z.infer<typeof mediaTypeInfoSchema>

/**
 * A media type is uploadable when its MIME allow-list is non-empty (`[]` means
 * upload is blocked, e.g. PROGRESSION).
 */
export function isUploadableType(info: MediaTypeInfo): boolean {
  return info.mimetype.length > 0
}

/**
 * The order the picker's sections are shown in: what a lesson is built from
 * first, then the things that annotate or extend it, then the long tail.
 *
 * Keyed on `group` — the stable key — never on `groupName`, which is whatever
 * the server rendered for this request's `Accept-Language`. A group the backend
 * adds later is unknown here and falls to the end rather than disappearing.
 */
const MEDIA_TYPE_GROUP_ORDER = ['main', 'plugins', 'addons', 'secondary', 'other']

/** One picker section: the label to print, and the types under it. */
export interface MediaTypeGroup {
  /** `groupName` when the server sent one, else the raw key; empty = unsectioned. */
  label: string
  items: MediaTypeInfo[]
}

/**
 * Split media types into the picker's sections.
 *
 * Order within a section is the server's own — it owns the ordering, and
 * re-sorting here would fight it. A backend that sends no `group` at all yields
 * a single unlabelled section, which renders as the flat list this picker used
 * to be.
 */
export function groupMediaTypes(types: MediaTypeInfo[]): MediaTypeGroup[] {
  if (!types.some((info) => info.group)) {
    return types.length > 0 ? [{ label: '', items: types }] : []
  }

  const sections = new Map<string, MediaTypeGroup>()
  for (const info of types) {
    // A type the backend forgot to assign lands in `other`, which is where the
    // server puts them too — better than a section named "undefined".
    const key = info.group ?? 'other'
    const section = sections.get(key)
    if (section) {
      section.items.push(info)
    } else {
      sections.set(key, { label: info.groupName ?? key, items: [info] })
    }
  }

  // Unknown groups keep the order the server listed them in, after the known ones.
  const rank = (key: string) => {
    const index = MEDIA_TYPE_GROUP_ORDER.indexOf(key)
    return index === -1 ? MEDIA_TYPE_GROUP_ORDER.length : index
  }

  return [...sections.entries()]
    .sort(([a], [b]) => rank(a) - rank(b))
    .map(([, section]) => section)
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
  /** Defaults to false on create when omitted. */
  canDownload?: boolean
}

/*
 * Media types, Learn types and attribute types are shown exactly as the server
 * names them. There used to be a translation table here; it mapped 7 of the 12
 * types the server actually serves, so most of them already fell through to a
 * humaniser and the screen showed a mix of translated and raw names. A back
 * office is better off saying the same word as the API — an operator reading
 * `SYNC_VIDEO_AND_LED` can search the spec for it, "Sync Video And Led" they
 * cannot.
 */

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
  /**
   * The `LearnAttributeOption` ids picked for this Learn — each id resolves its
   * own attribute, so nothing is named here.
   *
   * The array replaces **every** attribute value at once: leave an attribute's
   * ids out and it is cleared, and `[]` clears the lot. Only omitting the field
   * entirely (PATCH) leaves the existing values alone. TEXT attributes have no
   * option ids and so cannot be written through this body at all.
   */
  attributes?: number[]
  /** Links an already-uploaded image as the cover. */
  fileUploadCoverId?: number
}

/** Milliseconds → `m:ss`. Used for a single media item and for a section item's total. */
export function formatDurationMs(ms: number): string {
  const total = Math.round(ms / 1000)
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

export interface LearnQuery {
  page: number
  limit: number
}

/**
 * One generous page, shared by every child list (sections, section items, media).
 *
 * None of the detail pages paginate their child lists, so they all ask for a
 * single large page. The value lives here rather than once per page so the three
 * of them cannot drift apart — and because query keys are built from these
 * params, a page asking with a different object would open a second cache entry
 * for the same list.
 */
export const LEARN_CHILD_QUERY: LearnQuery = { page: 1, limit: 100 }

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
/**
 * Keyed by language: the catalogue carries `groupName`, which the server renders
 * for the request's `Accept-Language`. Without the language in the key, the
 * `staleTime: Infinity` below would pin the first language's section headings
 * for the rest of the session.
 */
export const mediaTypesKey = (language: string) => ['learn', 'media-types', language] as const
export const learnAttributesKey = ['learn', 'attributes'] as const

/**
 * This is a back office: an operator has to see what they hid, or hiding
 * something would be a one-way trip out of the UI. The server honours it only
 * for the Learn's owner or staff, and ignores it for everyone else.
 *
 * It belongs on the single-item reads as much as on the lists. A list that
 * shows a hidden row while its detail page answers "not found" is the same
 * dead end, one click further in.
 */
const REVEAL_HIDDEN = { includeDisabled: true } as const

export function useLearnList(params: LearnQuery) {
  return useQuery({
    queryKey: learnListKey(params),
    queryFn: async (): Promise<LearnList> => {
      const { data } = await hendrix.listLearn({
        page: params.page,
        limit: params.limit,
        ...REVEAL_HIDDEN,
      })
      return learnListSchema.parse(data)
    },
  })
}

export function useLearn(id: number) {
  return useQuery({
    queryKey: learnKey(id),
    enabled: Number.isFinite(id),
    queryFn: async (): Promise<Learn> => {
      const { data } = await hendrix.getLearn({ id, ...REVEAL_HIDDEN })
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
        ...REVEAL_HIDDEN,
      })
      return learnSectionListSchema.parse(data)
    },
  })
}

/**
 * Every attribute definition, with its options — what the Learn form renders a
 * field from, and what the attribute manager lists.
 */
export function useLearnAttributes() {
  return useQuery({
    queryKey: learnAttributesKey,
    queryFn: async (): Promise<LearnAttribute[]> => {
      const { data } = await hendrix.listLearnAttributes()
      return learnAttributeSchema.array().parse(data)
    },
  })
}

/**
 * Create or edit a definition. The endpoint keys on **name**, not id: sending a
 * name that already exists edits that attribute rather than adding a second one,
 * and there is no way to rename — the name is the identity. Editing therefore
 * only ever changes `type` / `cardinality`.
 */
export function useUpsertLearnAttribute() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (body: {
      name: string
      type: LearnAttributeType
      cardinality: LearnAttributeCardinality
    }): Promise<LearnAttribute> => {
      const { data } = await hendrix.upsertLearnAttribute({ upsertLearnAttributeRequest: body })
      return learnAttributeSchema.parse(data)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: learnAttributesKey }),
  })
}

/** Also keyed by name — an option deleted earlier is restored, not duplicated. */
export function useUpsertLearnAttributeOption() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ attrId, name }: { attrId: number; name: string }) => {
      const { data } = await hendrix.upsertLearnAttributeOption({
        attrId,
        upsertLearnAttributeOptionRequest: { name },
      })
      return learnAttributeOptionSchema.parse(data)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: learnAttributesKey }),
  })
}

/**
 * Both deletes are soft and **cascade into every learn** that carries a value
 * for the attribute or option, so they invalidate the whole `['learn']` prefix —
 * the catalogue and any open detail page are stale the moment this returns, not
 * just the taxonomy list.
 */
export function useDeleteLearnAttribute() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ attrId }: { attrId: number }) => {
      await hendrix.deleteLearnAttribute({ attrId })
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['learn'] }),
  })
}

export function useDeleteLearnAttributeOption() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ attrId, optionId }: { attrId: number; optionId: number }) => {
      await hendrix.deleteLearnAttributeOption({ attrId, optionId })
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['learn'] }),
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
    // Attributes too: an OPTION value the operator typed by hand is created
    // server side, so the cached option lists are one save out of date.
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['learn', 'list'] })
      void queryClient.invalidateQueries({ queryKey: learnAttributesKey })
    },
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
      // See `useCreateLearn` — editing can mint options as well.
      void queryClient.invalidateQueries({ queryKey: learnAttributesKey })
    },
  })
}

/**
 * Reassign a learn to a different owner — `PATCH /v1/learn/{id}/owner`.
 *
 * A separate endpoint from `updateLearn` on purpose: `UpsertLearnBody` carries no
 * owner field, so ownership cannot move as part of an ordinary edit. **Admin
 * only**, unlike every other mutation in this file — a creator gets a 403, so
 * callers gate on `learn:changeOwner` first.
 */
export function useChangeLearnOwner() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, ownerUid }: { id: number; ownerUid: string }): Promise<Learn> => {
      const { data } = await hendrix.changeLearnOwner({ id, changeLearnOwnerBody: { ownerUid } })
      return learnSchema.parse(data)
    },
    // The same pair as `useUpdateLearn`: the catalogue's Owner column and the
    // detail page's "By …" line both move. `['users']` is deliberately left alone —
    // no user record changed, only which one this learn points at.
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

/**
 * The subtree *and* the catalogue list, for the mutations that move a count the
 * list renders — `sectionCount` and `sectionItemCount` are both columns on
 * `/learn`, so adding a section item under a learn changes a row two levels up.
 */
function invalidateLearnAndCatalogue(queryClient: QueryClient, id: number) {
  void queryClient.invalidateQueries({ queryKey: ['learn', id] })
  void queryClient.invalidateQueries({ queryKey: ['learn', 'list'] })
}

/**
 * Show or hide content, at each of the four levels.
 *
 * Visibility has its own endpoint per level and is deliberately kept out of the
 * update bodies — the spec says so outright ("Set through PATCH .../is-enable,
 * never through the update body"), which is why these are separate hooks rather
 * than another field on the drafts.
 *
 * Hiding does **not** cascade: a hidden section keeps its items enabled, and the
 * same holds at every level. The server owns that rule; nothing here compensates
 * for it, so the UI has to say so.
 */
export function useSetLearnIsEnable() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, isEnable }: { id: number; isEnable: boolean }): Promise<Learn> => {
      const { data } = await hendrix.setLearnIsEnable({ id, setIsEnableBody: { isEnable } })
      return learnSchema.parse(data)
    },
    onSuccess: (_result, { id }) => invalidateLearnAndCatalogue(queryClient, id),
  })
}

export function useSetLearnSectionIsEnable() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      id,
      lsId,
      isEnable,
    }: {
      id: number
      lsId: number
      isEnable: boolean
    }): Promise<LearnSection> => {
      const { data } = await hendrix.setLearnSectionIsEnable({
        id,
        lsId,
        setIsEnableBody: { isEnable },
      })
      return learnSectionSchema.parse(data)
    },
    onSuccess: (_result, { id }) => queryClient.invalidateQueries({ queryKey: ['learn', id] }),
  })
}

export function useSetLearnSectionItemIsEnable() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      id,
      lsId,
      lsiId,
      isEnable,
    }: {
      id: number
      lsId: number
      lsiId: number
      isEnable: boolean
    }): Promise<LearnSectionItem> => {
      const { data } = await hendrix.setLearnSectionItemIsEnable({
        id,
        lsId,
        lsiId,
        setIsEnableBody: { isEnable },
      })
      return learnSectionItemSchema.parse(data)
    },
    onSuccess: (_result, { id }) => queryClient.invalidateQueries({ queryKey: ['learn', id] }),
  })
}

export function useSetMediaItemIsEnable() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      id,
      lsId,
      lsiId,
      miId,
      isEnable,
    }: {
      id: number
      lsId: number
      lsiId: number
      miId: number
      isEnable: boolean
    }): Promise<MediaItem> => {
      const { data } = await hendrix.setMediaItemIsEnable({
        id,
        lsId,
        lsiId,
        miId,
        setIsEnableBody: { isEnable },
      })
      return mediaItemSchema.parse(data)
    },
    onSuccess: (_result, { id }) => queryClient.invalidateQueries({ queryKey: ['learn', id] }),
  })
}

export function useLearnSection(id: number, lsId: number) {
  return useQuery({
    queryKey: learnSectionKey(id, lsId),
    enabled: Number.isFinite(id) && Number.isFinite(lsId),
    queryFn: async (): Promise<LearnSection> => {
      const { data } = await hendrix.getLearnSection({ id, lsId, ...REVEAL_HIDDEN })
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
    onSuccess: (_result, { id }) => invalidateLearnAndCatalogue(queryClient, id),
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
        ...REVEAL_HIDDEN,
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
    onSuccess: (_result, { id }) => invalidateLearnAndCatalogue(queryClient, id),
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
    onSuccess: (_result, { id }) => invalidateLearnAndCatalogue(queryClient, id),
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
      const { data } = await hendrix.getLearnSectionItem({ id, lsId, lsiId, ...REVEAL_HIDDEN })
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
        ...REVEAL_HIDDEN,
      })
      return mediaItemListSchema.parse(data)
    },
  })
}

/**
 * Whether a section item is assembled well enough to ship, checked live.
 *
 * The report is recomputed on the spot, so it is the one trustworthy answer:
 * the `isReady` stored on the item itself is only refreshed when the item is
 * next written, and on the live server it currently says `false` for items the
 * checker considers fine.
 *
 * The key sits under `['learn', id]`, which every media mutation already
 * invalidates — so applying a fix refreshes the verdict with no extra wiring.
 */
export const readinessKey = (id: number, lsId: number, lsiId: number) =>
  ['learn', id, 'section', lsId, 'item', lsiId, 'readiness'] as const

export function useLearnSectionItemReadiness(
  id: number,
  lsId: number,
  lsiId: number,
  enabled = true,
) {
  return useQuery({
    queryKey: readinessKey(id, lsId, lsiId),
    enabled: enabled && Number.isFinite(id) && Number.isFinite(lsId) && Number.isFinite(lsiId),
    queryFn: async (): Promise<ReadinessReport> => {
      const { data } = await hendrix.verifyLearnSectionItemReadiness({ id, lsId, lsiId })
      return readinessReportSchema.parse(data)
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
      canDownload,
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
      if (canDownload !== undefined) body.canDownload = canDownload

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
 * a `fileUploadId`, then link it. Linking goes through `PATCH .../match`, not the
 * create-only `PUT .../media-item`: match upserts on the
 * (section item, file upload) pair and restores an item that had been
 * soft-deleted, where create answers 409 for both cases.
 */

export function useMediaTypes() {
  // `useTranslation` rather than the i18n singleton: this has to re-render — and
  // so re-key the query — the moment the language changes, or the cached
  // catalogue would keep its old `groupName`s.
  const { i18n } = useTranslation()

  return useQuery({
    queryKey: mediaTypesKey(i18n.language),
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
  canDownload?: boolean
}

/** `PATCH .../match`, shared by the single-file and backing-track paths. */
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
