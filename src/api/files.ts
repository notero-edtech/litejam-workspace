import type { FileUpload as GeneratedFileUpload } from '@notero/litejam-api-client'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'

import { hendrix } from './client'

/**
 * File uploads, backed by /v1/file.
 *
 * Every endpoint that links a file (media items, learn cover images) is JSON
 * only and takes a `fileUploadId` — the file itself is uploaded here first.
 * Two ways in: multipart (`POST /v1/file`) or server-side fetch of a remote URL
 * (`POST /v1/file/from-url`). Both answer with the stored `FileUpload`.
 */

export const fileListKey = ['file', 'list'] as const

const fileUploadShape = {
  id: z.number(),
  fileName: z.string().optional(),
  mimeType: z.string().optional(),
  createdAt: z.string().optional(),
} satisfies Partial<Record<keyof GeneratedFileUpload, z.ZodType>>

const fileUploadSchema = z.object(fileUploadShape).loose()
export type FileUploadRow = z.infer<typeof fileUploadSchema>

/** Only the id is needed off an uploaded file — it becomes the `fileUploadId`. */
const uploadedFileSchema = z.object({ id: z.number() }).loose()

/**
 * Where a form's file comes from. `keep` means "leave the linked file alone",
 * which is why resolving it yields `undefined` rather than an id: the caller
 * then omits `fileUploadId` from the PATCH entirely (sending `null` would be a
 * different, unsupported request).
 */
export type FileSourceMode = 'keep' | 'upload' | 'url' | 'existing'

export type FileSource =
  | { mode: 'keep' }
  | { mode: 'upload'; file: File | null }
  | { mode: 'url'; url: string }
  | { mode: 'existing'; fileUploadId: number | null }

/** A blank source for a mode, used to reset the picker. */
export function emptyFileSource(mode: FileSourceMode): FileSource {
  switch (mode) {
    case 'upload':
      return { mode, file: null }
    case 'url':
      return { mode, url: '' }
    case 'existing':
      return { mode, fileUploadId: null }
    default:
      return { mode: 'keep' }
  }
}

/**
 * A stable identity for what the source currently points at, or `null` when it
 * points at nothing yet. Callers key their resolve cache on this so that a
 * submit which uploaded successfully but failed at the link step does not
 * upload the same bytes again on retry.
 */
export function fileSourceKey(source: FileSource): string | null {
  switch (source.mode) {
    case 'upload':
      return source.file
        ? `upload:${source.file.name}:${source.file.size}:${source.file.lastModified}`
        : null
    case 'url':
      return source.url.trim() ? `url:${source.url.trim()}` : null
    case 'existing':
      return source.fileUploadId == null ? null : `existing:${source.fileUploadId}`
    default:
      return null
  }
}

export interface FileUploaders {
  uploadFile: (file: File) => Promise<{ id: number }>
  uploadFromUrl: (url: string) => Promise<{ id: number }>
}

/**
 * Turn a source into a `fileUploadId`, uploading if that is what the mode
 * implies. Deliberately resolved at submit time, not at pick time, so nothing
 * is uploaded for a form the user abandons. `undefined` means "no file chosen"
 * — an error when creating, and "keep the current one" when editing. Upload
 * failures propagate to the caller.
 */
export async function resolveFileSource(
  source: FileSource,
  uploaders: FileUploaders,
): Promise<number | undefined> {
  switch (source.mode) {
    case 'upload':
      if (!source.file) return undefined
      return (await uploaders.uploadFile(source.file)).id
    case 'url': {
      const url = source.url.trim()
      if (!url) return undefined
      return (await uploaders.uploadFromUrl(url)).id
    }
    case 'existing':
      return source.fileUploadId ?? undefined
    default:
      return undefined
  }
}

/** What the HLS worker rewrites a converted audio/video file's MIME type to. */
const HLS_MIME = 'application/x-mpegurl'

/**
 * Whether a stored file's MIME type looks usable for a media type's allow-list.
 *
 * A hint, never a gate: the backend stopped cross-checking MIME against
 * mediaType (backend-spec §10), an mp4/mp3 becomes `application/x-mpegURL` once
 * the HLS worker is done, and Guitar Pro files land as
 * `application/octet-stream`. So this is used to pre-filter a long file list,
 * with a way to see everything anyway.
 */
export function mimeMatches(mime: string | undefined, patterns: string[]): boolean {
  if (patterns.length === 0) return false
  if (patterns.includes('*')) return true
  if (!mime) return false

  const value = mime.toLowerCase()
  const converted = value === HLS_MIME

  return patterns.some((pattern) => {
    const allowed = pattern.toLowerCase()
    if (allowed === value) return true
    if (allowed.endsWith('/*')) {
      const family = allowed.slice(0, -1)
      if (value.startsWith(family)) return true
      return converted && (family === 'video/' || family === 'audio/')
    }
    // The two MIME types the worker converts away from.
    return converted && (allowed === 'audio/mpeg' || allowed === 'video/mp4')
  })
}

/** Every already-uploaded file, newest first. Unpaginated, so fetched lazily. */
export function useFileList(enabled: boolean) {
  return useQuery({
    queryKey: fileListKey,
    enabled,
    staleTime: 60_000,
    queryFn: async (): Promise<FileUploadRow[]> => {
      const { data } = await hendrix.listFile()
      return fileUploadSchema.array().parse(data)
    },
  })
}

export function useUploadFile() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (file: File): Promise<{ id: number }> => {
      // axios v1 strips the generated `multipart/form-data` header for a FormData
      // body and lets the browser set it with a boundary; the Bearer token is
      // added by the request interceptor in client.ts.
      const { data } = await hendrix.uploadFile({ file })
      return uploadedFileSchema.parse(data)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: fileListKey }),
  })
}

export function useUploadFileFromUrl() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (url: string): Promise<{ id: number }> => {
      const { data } = await hendrix.uploadFileFromUrl({ uploadFromUrlBody: { url } })
      return uploadedFileSchema.parse(data)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: fileListKey }),
  })
}
