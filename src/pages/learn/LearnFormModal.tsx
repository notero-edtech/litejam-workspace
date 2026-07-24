import { useState } from 'react'
import {
  Autocomplete,
  Button,
  FileButton,
  Group,
  Image,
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
import { IconPhoto } from '@tabler/icons-react'
import { zod4Resolver } from 'mantine-form-zod-resolver'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'

import { errorMessage, resolveFileUrl } from '@/api/client'
import { useUploadFile } from '@/api/files'
import {
  LEARN_TYPES,
  useCreateLearn,
  useLearnBadges,
  useLearnDifficulties,
  useLearnStyles,
  useUpdateLearn,
  type Learn,
  type LearnDraft,
  type LearnType,
} from '@/api/learn'

interface LearnFormModalProps {
  /** Omitted when creating. */
  learn?: Learn
  onCreated?: (learn: Learn) => void
}

/** Merge the lookup options with any values the record already carries, so an
 * existing badge/style/difficulty still renders even if the lookup lags. */
function withExisting(options: string[] | undefined, ...existing: (string | null | undefined)[]) {
  return Array.from(new Set([...(options ?? []), ...existing.filter((v): v is string => !!v)]))
}

/**
 * Create/edit form. Organization pinning is intentionally left out for now (it
 * needs org membership handling); removing an existing cover isn't offered yet
 * (the spec doesn't define an unset).
 */
export function LearnFormModal({ learn, onCreated }: LearnFormModalProps) {
  const { t } = useTranslation()
  const create = useCreateLearn()
  const update = useUpdateLearn()
  const uploadCover = useUploadFile()

  const { data: badgeOptions } = useLearnBadges()
  const { data: styleOptions } = useLearnStyles()
  const { data: difficultyOptions } = useLearnDifficulties()

  // `id` is set only after a new cover is uploaded this session, so an untouched
  // form never re-sends the cover. `preview` starts from the existing cover URL.
  const [cover, setCover] = useState<{ id?: number; preview?: string }>({
    preview: learn?.fileUploadCoverUrl ? resolveFileUrl(learn.fileUploadCoverUrl) : undefined,
  })

  const onPickCover = (file: File | null) => {
    if (!file) return
    uploadCover.mutate(file, {
      onSuccess: ({ id }) => setCover({ id, preview: URL.createObjectURL(file) }),
      onError: (error) =>
        notifications.show({
          title: t('learn.coverUploadFailed'),
          message: errorMessage(error),
          color: 'red',
        }),
    })
  }

  const schema = z.object({
    name: z.string().trim().min(1, t('learn.nameRequired')),
    description: z.string(),
    type: z.enum(LEARN_TYPES),
    isPremium: z.boolean(),
    difficulty: z.string(),
    badges: z.array(z.string()),
    styles: z.array(z.string()),
  })

  const form = useForm({
    mode: 'uncontrolled',
    initialValues: {
      name: learn?.name ?? '',
      description: learn?.description ?? '',
      type: (learn?.type ?? 'COURSE') as LearnType,
      isPremium: learn?.isPremium ?? false,
      difficulty: learn?.difficulty ?? '',
      badges: learn?.badges ?? [],
      styles: learn?.styles ?? [],
    },
    validate: zod4Resolver(schema),
  })

  const pending = create.isPending || update.isPending

  const handleError = (error: unknown, fallbackTitle: string) => {
    notifications.show({ title: fallbackTitle, message: errorMessage(error), color: 'red' })
  }

  const handleSubmit = (values: typeof form.values) => {
    const difficulty = values.difficulty.trim()
    const draft: LearnDraft = {
      name: values.name.trim(),
      description: values.description.trim() || undefined,
      type: values.type,
      isPremium: values.isPremium,
      // On edit, an empty difficulty is sent as "" so the API disconnects it
      // (per spec); on create an empty value is simply omitted.
      difficulty: learn ? difficulty : difficulty || undefined,
      badges: values.badges,
      styles: values.styles,
      // Only sent when a new cover was uploaded this session.
      fileUploadCoverId: cover.id,
    }

    if (learn) {
      update.mutate(
        { id: learn.id, ...draft },
        {
          onSuccess: () => {
            notifications.show({ title: t('learn.updated'), message: draft.name, color: 'teal' })
            modals.closeAll()
          },
          onError: (error) => handleError(error, t('learn.updateFailed')),
        },
      )
      return
    }

    create.mutate(draft, {
      onSuccess: (created) => {
        notifications.show({
          title: t('learn.created'),
          message: t('learn.createdBody', { name: created.name }),
          color: 'teal',
        })
        modals.closeAll()
        onCreated?.(created)
      },
      onError: (error) => handleError(error, t('learn.createFailed')),
    })
  }

  return (
    <form onSubmit={form.onSubmit(handleSubmit)}>
      <Stack gap="md">
        <TextInput
          label={t('learn.nameLabel')}
          placeholder={t('learn.namePlaceholder')}
          withAsterisk
          data-autofocus
          key={form.key('name')}
          {...form.getInputProps('name')}
        />
        <Textarea
          label={t('learn.descriptionLabel')}
          placeholder={t('learn.descriptionPlaceholder')}
          autosize
          minRows={2}
          maxRows={5}
          key={form.key('description')}
          {...form.getInputProps('description')}
        />
        <Select
          label={t('learn.typeLabel')}
          allowDeselect={false}
          data={[
            { value: 'COURSE', label: t('learn.typeCourse') },
            { value: 'BOOK', label: t('learn.typeBook') },
          ]}
          key={form.key('type')}
          {...form.getInputProps('type')}
        />
        <Autocomplete
          label={t('learn.difficultyLabel')}
          placeholder={t('learn.difficultyPlaceholder')}
          clearable
          data={withExisting(difficultyOptions, learn?.difficulty)}
          key={form.key('difficulty')}
          {...form.getInputProps('difficulty')}
        />
        <TagsInput
          label={t('learn.badgesLabel')}
          placeholder={t('learn.badgesPlaceholder')}
          data={withExisting(badgeOptions, ...(learn?.badges ?? []))}
          clearable
          key={form.key('badges')}
          {...form.getInputProps('badges')}
        />
        <TagsInput
          label={t('learn.stylesLabel')}
          placeholder={t('learn.stylesPlaceholder')}
          data={withExisting(styleOptions, ...(learn?.styles ?? []))}
          clearable
          key={form.key('styles')}
          {...form.getInputProps('styles')}
        />
        <Switch
          label={t('learn.premiumLabel')}
          key={form.key('isPremium')}
          {...form.getInputProps('isPremium', { type: 'checkbox' })}
        />

        <div>
          <Text fz="sm" fw={500} mb={4}>
            {t('learn.coverLabel')}
          </Text>
          <Group gap="sm" align="center">
            {cover.preview ? (
              <Image
                src={cover.preview}
                alt={t('learn.coverLabel')}
                w={96}
                h={64}
                radius="sm"
                fit="cover"
              />
            ) : (
              <div
                style={{
                  width: 96,
                  height: 64,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 'var(--mantine-radius-sm)',
                  border: '1px dashed var(--mantine-color-default-border)',
                  color: 'var(--mantine-color-dimmed)',
                }}
              >
                <IconPhoto size={22} />
              </div>
            )}
            <FileButton onChange={onPickCover} accept="image/*">
              {(props) => (
                <Button {...props} variant="default" loading={uploadCover.isPending}>
                  {cover.preview ? t('learn.coverChange') : t('learn.coverUpload')}
                </Button>
              )}
            </FileButton>
          </Group>
        </div>

        <Group justify="flex-end" gap="sm">
          <Button variant="default" onClick={() => modals.closeAll()}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" loading={pending}>
            {learn ? t('learn.save') : t('learn.create')}
          </Button>
        </Group>
      </Stack>
    </form>
  )
}
