import { useRef, useState } from 'react'
import {
  Alert,
  Button,
  Group,
  Select,
  Stack,
  Switch,
  TagsInput,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core'
import { useForm } from '@mantine/form'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import { IconAlertTriangle } from '@tabler/icons-react'
import { zod4Resolver } from 'mantine-form-zod-resolver'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'

import { errorMessage } from '@/api/client'
import {
  emptyFileSource,
  fileSourceKey,
  resolveFileSource,
  useUploadFile,
  useUploadFileFromUrl,
  type FileSource,
  type FileSourceMode,
} from '@/api/files'
import {
  groupMediaTypes,
  isUploadableType,
  mediaAcceptAttr,
  mediaFormBranch,
  mediaSupportHint,
  useCreateBackingTrackPair,
  useMatchMediaItem,
  useMediaTypes,
  useUpdateMediaItem,
  type MediaItem,
} from '@/api/learn'
import { useUnsavedGuard } from '@/components/UnsavedGuard'
import { FileSourcePicker } from '@/pages/learn/FileSourcePicker'
import {
  buildSpec,
  EMPTY_META,
  loadSpec,
  quizFileName,
  validateQuestions,
  type QuestionForm,
  type QuizMetaForm,
} from '@/quiz/form'
import { QuizBuilder } from '@/quiz/QuizBuilder'
import { useQuizSpecFile } from '@/quiz/useQuizSpecFile'

/** The two halves of a backing track are always these MIME types. */
const MP3_MIME = ['audio/mpeg']
const JSON_MIME = ['application/json']

const EDIT_MODES: FileSourceMode[] = ['keep', 'upload', 'url', 'existing']
const CREATE_MODES: FileSourceMode[] = ['upload', 'url', 'existing']

interface MediaFormModalProps {
  learnId: number
  sectionId: number
  sectionItemId: number
  /** Omitted when creating. */
  item?: MediaItem
  /**
   * Ids already under this section item. Linking is an upsert and a media item
   * no longer reports its `fileUploadId`, so this is the only way to tell a
   * create from an update after the fact.
   */
  existingIds?: number[]
  /**
   * Media type to start on when creating. Set by the readiness fix dialog,
   * which already knows which type the item is missing.
   */
  initialMediaType?: string
}

/**
 * Add or edit a media item.
 *
 * Two steps behind one Save: the chosen file is uploaded (unless it is already
 * uploaded, or unchanged), then linked by id — the media endpoints are JSON only
 * and never take a file themselves.
 */
export function MediaFormModal({
  learnId,
  sectionId,
  sectionItemId,
  item,
  existingIds,
  initialMediaType,
}: MediaFormModalProps) {
  const { t } = useTranslation()
  const { data: mediaTypes, isLoading: typesLoading } = useMediaTypes()
  const guard = useUnsavedGuard()

  const uploadFile = useUploadFile()
  const uploadFromUrl = useUploadFileFromUrl()
  const match = useMatchMediaItem()
  const update = useUpdateMediaItem()
  const pair = useCreateBackingTrackPair()

  const isEdit = item !== undefined
  const pickerModes = isEdit ? EDIT_MODES : CREATE_MODES

  const [typeOverride, setTypeOverride] = useState<string | null>(null)
  const [fileSource, setFileSource] = useState<FileSource>(() => emptyFileSource(pickerModes[0]))
  const [mp3Source, setMp3Source] = useState<FileSource>(() => emptyFileSource('upload'))
  const [jsonSource, setJsonSource] = useState<FileSource>(() => emptyFileSource('upload'))
  const [fileError, setFileError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const [quizMeta, setQuizMeta] = useState<QuizMetaForm>(EMPTY_META)
  const [questions, setQuestions] = useState<QuestionForm[]>([])
  const [seeded, setSeeded] = useState(false)
  /** The quiz exactly as it was seeded, to tell "unchanged" from "edited". */
  const [seedJson, setSeedJson] = useState<string | null>(null)

  /**
   * What each source has already resolved to, so a save that uploaded fine but
   * failed to link reuses the upload on retry instead of orphaning it — and, for
   * a backing track, instead of creating a duplicate under a fresh file id.
   */
  const resolved = useRef(new Map<string, number>())

  const uploadable = (mediaTypes ?? []).filter(isUploadableType)
  // The type is fixed at creation, so on edit it is simply the item's own.
  const mediaType = typeOverride ?? item?.mediaType ?? initialMediaType ?? uploadable[0]?.key ?? ''
  /**
   * Options are sectioned by the server's `group`, with `groupName` — already
   * rendered in the caller's language — as the heading. The option labels stay
   * the raw type keys on purpose (see the note in `api/learn.ts`).
   *
   * On edit the type is locked to the item's own and the control is disabled, so
   * a single flat entry says more than a section of one.
   */
  const typeOptions = isEdit
    ? [{ value: mediaType, label: mediaType }].filter((option) => Boolean(option.value))
    : groupMediaTypes(uploadable).map(({ label, items }) => ({
        group: label,
        items: items.map((info) => ({ value: info.key, label: info.key })),
      }))

  const branch = mediaFormBranch(mediaType, isEdit)
  const mimetype = mediaTypes?.find((info) => info.key === mediaType)?.mimetype ?? []

  // Editing a quiz starts from the file it already points at.
  const existingQuiz = useQuizSpecFile(branch === 'quiz' && item ? item.fileUrl : null)

  // Seeded exactly once, the moment the file arrives: React's "adjust state when
  // a prop changes" pattern rather than an effect, so the builder never renders
  // empty for a frame — and so a late response cannot wipe out typing already
  // done.
  if (!seeded && existingQuiz.data) {
    const loaded = loadSpec(existingQuiz.data)
    setSeeded(true)
    setQuizMeta(loaded.meta)
    setQuestions(loaded.questions)
    // Rebuilt rather than kept as read, so the comparison at save time is
    // against what this editor would have written, not the original bytes.
    setSeedJson(JSON.stringify(buildSpec(loaded.meta, loaded.questions), null, 4))
  }

  const form = useForm({
    // Controlled: the selected media type drives the accept list, the support
    // hint and which branch of the form renders.
    mode: 'controlled',
    initialValues: {
      name: item?.name ?? '',
      description: item?.description ?? '',
      tags: item?.tags ?? [],
      // The API defaults this to false on create, so an unset item and a new
      // one start from the same place.
      canDownload: item?.canDownload ?? false,
    },
    onValuesChange: () => guard.markDirty(),
    validate: zod4Resolver(
      z.object({
        name: z.string().trim().min(1, t('learn.mediaNameRequired')),
        description: z.string(),
        canDownload: z.boolean(),
        // Checked on the array, not each element: an error on `tags.0` never
        // reaches the input, which would block submit with nothing shown.
        tags: z
          .array(z.string())
          .max(20, t('learn.mediaTagsTooMany'))
          .refine((tags) => tags.every((tag) => tag.length <= 50), t('learn.mediaTagTooLong')),
      }),
    ),
  })

  /**
   * Seed the name from a picked file so it does not have to be retyped. Only
   * when the field is still empty — anything already typed, or an edited item's
   * own name, wins over the file.
   */
  const suggestName = (fileName: string) => {
    if (form.getValues().name.trim()) return
    // Extension dropped: it is a display name, not a file name. A dotfile has
    // nothing left after stripping, so it keeps its full name.
    const base = fileName.replace(/\.[^.]+$/, '').trim()
    form.setFieldValue('name', base || fileName.trim())
  }

  const selectType = (next: string | null) => {
    if (!next || next === mediaType) return
    guard.markDirty()
    // A different type means a different accept list and a different branch, so
    // whatever was picked no longer applies.
    setTypeOverride(next)
    setFileSource(emptyFileSource(pickerModes[0]))
    setMp3Source(emptyFileSource('upload'))
    setJsonSource(emptyFileSource('upload'))
    setQuizMeta(EMPTY_META)
    setQuestions([])
    setSeeded(false)
    setSeedJson(null)
    setFileError(null)
    resolved.current.clear()
  }

  /** The file requirement, which zod cannot see. */
  const missingFile = (): string | null => {
    if (branch === 'pair') {
      return fileSourceKey(mp3Source) && fileSourceKey(jsonSource)
        ? null
        : t('learn.mediaBackingBothRequired')
    }
    if (branch === 'quiz') {
      // An untouched builder on edit means "leave the quiz file alone".
      if (isEdit && questions.length === 0) return null
      return validateQuestions(questions, t)
    }
    if (isEdit) return null
    return fileSourceKey(fileSource) ? null : t('learn.mediaFileSourceRequired')
  }

  const uploaders = {
    uploadFile: uploadFile.mutateAsync,
    uploadFromUrl: uploadFromUrl.mutateAsync,
  }

  const resolveCached = async (source: FileSource): Promise<number | undefined> => {
    const key = fileSourceKey(source)
    if (!key) return undefined
    const cached = resolved.current.get(key)
    if (cached !== undefined) return cached
    const id = await resolveFileSource(source, uploaders)
    if (id !== undefined) resolved.current.set(key, id)
    return id
  }

  /**
   * Turn the builder's questions into an uploaded file. `undefined` means the
   * builder is empty on edit, i.e. keep whatever file is linked now.
   *
   * Cached on the JSON text rather than through `fileSourceKey`: a generated
   * `File` gets a fresh `lastModified` every time, so a retry would mint a
   * second `fileUploadId` — and since matching upserts on that id, it would
   * create a duplicate media item instead of fixing the first attempt.
   */
  const resolveQuizFile = async (name: string): Promise<number | undefined> => {
    if (questions.length === 0) return undefined

    const json = JSON.stringify(buildSpec(quizMeta, questions), null, 4)
    // Nothing was changed, so there is no reason to upload the same file again
    // and leave the previous one orphaned.
    if (json === seedJson) return undefined

    const key = `quiz:${json}`
    const cached = resolved.current.get(key)
    if (cached !== undefined) return cached

    const file = new File([json], quizFileName(name, mediaType), { type: 'application/json' })
    const { id } = await uploadFile.mutateAsync(file)
    resolved.current.set(key, id)
    return id
  }

  const handleSubmit = async (values: typeof form.values) => {
    const problem = missingFile()
    if (problem) {
      setFileError(problem)
      return
    }

    setBusy(true)
    setFileError(null)

    const name = values.name.trim()
    const description = values.description.trim() || undefined
    const tags = values.tags
    const canDownload = values.canDownload
    const ids = { id: learnId, lsId: sectionId, lsiId: sectionItemId }

    try {
      if (branch === 'pair') {
        const mp3FileUploadId = await resolveCached(mp3Source)
        const jsonFileUploadId = await resolveCached(jsonSource)
        if (mp3FileUploadId === undefined || jsonFileUploadId === undefined) {
          setFileError(t('learn.mediaBackingBothRequired'))
          return
        }
        const created = await pair.mutateAsync({
          ...ids,
          name,
          description,
          mediaType,
          tags,
          canDownload,
          mp3FileUploadId,
          jsonFileUploadId,
        })
        // Either half lands on an existing item when its file was already linked
        // here — matching upserts, so that is an update, not a new item.
        const updated = [created.mp3.id, created.json.id].some(
          (id) => existingIds?.includes(id) ?? false,
        )
        notifications.show({
          title: t(updated ? 'learn.mediaUpdated' : 'learn.mediaCreated'),
          message: name,
          color: 'teal',
        })
      } else {
        const fileUploadId =
          branch === 'quiz' ? await resolveQuizFile(name) : await resolveCached(fileSource)
        if (item) {
          // `fileUploadId` stays undefined in keep mode, and the hook then omits
          // it so the linked file is left alone.
          await update.mutateAsync({
            ...ids,
            miId: item.id,
            name,
            description,
            tags,
            fileUploadId,
            canDownload,
          })
          notifications.show({ title: t('learn.mediaUpdated'), message: name, color: 'teal' })
        } else {
          const created = await match.mutateAsync({
            ...ids,
            name,
            description,
            fileUploadId: fileUploadId as number,
            mediaType,
            tags,
            canDownload,
          })
          const updated = existingIds?.includes(created.id) ?? false
          notifications.show({
            title: t(updated ? 'learn.mediaUpdated' : 'learn.mediaCreated'),
            message: name,
            color: 'teal',
          })
        }
      }
      modals.closeAll()
    } catch (error) {
      notifications.show({
        title: t(isEdit ? 'learn.mediaUpdateFailed' : 'learn.mediaCreateFailed'),
        message: errorMessage(error),
        color: 'red',
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      // Bound inside the handler, not during render: `handleSubmit` reads the
      // resolve cache ref, which must not be touched while rendering.
      onSubmit={(event) => form.onSubmit(handleSubmit, () => setFileError(missingFile()))(event)}
    >
      <Stack gap="md">
        <Select
          label={t('learn.mediaTypeSelectLabel')}
          description={isEdit ? t('learn.mediaTypeLocked') : undefined}
          allowDeselect={false}
          disabled={isEdit || busy}
          data={typeOptions}
          value={mediaType || null}
          onChange={selectType}
        />

        {branch === 'pair' ? (
          <>
            <Text fz="xs" c="dimmed">
              {t('learn.mediaBackingHint')}
            </Text>
            <FileSourcePicker
              label={t('learn.mediaBackingMp3Label')}
              modes={CREATE_MODES}
              value={mp3Source}
              onChange={(next) => {
                guard.markDirty()
                setMp3Source(next)
              }}
              onPickName={suggestName}
              accept={mediaAcceptAttr(MP3_MIME)}
              supportHint={mediaSupportHint(MP3_MIME)}
              mimetype={MP3_MIME}
              disabled={busy}
              error={fileError}
            />
            <FileSourcePicker
              label={t('learn.mediaBackingJsonLabel')}
              modes={CREATE_MODES}
              value={jsonSource}
              onChange={(next) => {
                guard.markDirty()
                setJsonSource(next)
              }}
              onPickName={suggestName}
              accept={mediaAcceptAttr(JSON_MIME)}
              supportHint={mediaSupportHint(JSON_MIME)}
              mimetype={JSON_MIME}
              disabled={busy}
            />
          </>
        ) : branch === 'quiz' ? (
          <>
            {existingQuiz.isError && (
              <Alert color="yellow" icon={<IconAlertTriangle size={16} />}>
                {t('quiz.prefillFailed')}
              </Alert>
            )}
            <QuizBuilder
              meta={quizMeta}
              onMetaChange={(next) => {
                guard.markDirty()
                setQuizMeta(next)
              }}
              questions={questions}
              onQuestionsChange={(next) => {
                guard.markDirty()
                setQuestions(next)
              }}
              disabled={busy}
              loading={existingQuiz.isLoading}
              error={fileError}
              hint={isEdit && questions.length === 0 ? t('quiz.keepExisting') : t('quiz.builderHint')}
            />
          </>
        ) : (
          <FileSourcePicker
            key={mediaType}
            modes={pickerModes}
            value={fileSource}
            onChange={(next) => {
              guard.markDirty()
              setFileSource(next)
            }}
            onPickName={suggestName}
            accept={mediaAcceptAttr(mimetype)}
            supportHint={mediaSupportHint(mimetype)}
            mimetype={mimetype}
            currentFileUrl={item?.fileUrl}
            disabled={busy}
            error={fileError}
          />
        )}

        <TextInput
          label={t('learn.mediaNameLabel')}
          placeholder={t('learn.mediaNamePlaceholder')}
          withAsterisk
          data-autofocus
          key={form.key('name')}
          {...form.getInputProps('name')}
        />
        <TagsInput
          label={t('learn.mediaTagsLabel')}
          placeholder={t('learn.mediaTagsPlaceholder')}
          maxTags={20}
          clearable
          key={form.key('tags')}
          {...form.getInputProps('tags')}
        />
        <Textarea
          label={t('learn.mediaDescriptionLabel')}
          placeholder={t('learn.mediaDescriptionPlaceholder')}
          autosize
          minRows={2}
          maxRows={5}
          key={form.key('description')}
          {...form.getInputProps('description')}
        />

        {/* The description spells out that this is a hint to the learner app
            rather than a lock: the API serves the file the same way either
            way, so anyone with the URL can still fetch it. Saying so here is
            what stops it being mistaken for content protection. */}
        <Switch
          label={t('learn.mediaCanDownloadLabel')}
          description={t('learn.mediaCanDownloadHint')}
          key={form.key('canDownload')}
          {...form.getInputProps('canDownload', { type: 'checkbox' })}
        />

        <Group justify="flex-end" gap="sm">
          {(uploadFile.isPending || uploadFromUrl.isPending) && (
            <Text fz="xs" c="dimmed">
              {t('learn.uploading')}
            </Text>
          )}
          <Button variant="default" disabled={busy} onClick={guard.requestClose}>
            {t('common.cancel')}
          </Button>
          <Button
            type="submit"
            loading={busy}
            // Counted on `uploadable`, not `typeOptions`: the latter is a list of
            // sections now, so an empty picker is not a length of zero there.
            disabled={
              typesLoading || existingQuiz.isLoading || (!isEdit && uploadable.length === 0)
            }
          >
            {isEdit ? t('learn.save') : t('learn.create')}
          </Button>
        </Group>
      </Stack>
      {guard.confirm}
    </form>
  )
}
