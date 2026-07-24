import {
  Button,
  Group,
  MultiSelect,
  Select,
  Stack,
  Switch,
  Textarea,
  TextInput,
} from '@mantine/core'
import { useForm } from '@mantine/form'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import { zod4Resolver } from 'mantine-form-zod-resolver'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'

import { errorMessage } from '@/api/client'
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
 * Create/edit form. Cover image and organization pinning are intentionally left
 * out of this first version — the cover needs the file-upload flow, and pinning
 * needs org membership handling.
 */
export function LearnFormModal({ learn, onCreated }: LearnFormModalProps) {
  const { t } = useTranslation()
  const create = useCreateLearn()
  const update = useUpdateLearn()

  const { data: badgeOptions } = useLearnBadges()
  const { data: styleOptions } = useLearnStyles()
  const { data: difficultyOptions } = useLearnDifficulties()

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
    const draft: LearnDraft = {
      name: values.name.trim(),
      description: values.description.trim() || undefined,
      type: values.type,
      isPremium: values.isPremium,
      difficulty: values.difficulty || undefined,
      badges: values.badges,
      styles: values.styles,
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
        <Select
          label={t('learn.difficultyLabel')}
          placeholder={t('learn.difficultyPlaceholder')}
          clearable
          data={withExisting(difficultyOptions, learn?.difficulty)}
          key={form.key('difficulty')}
          {...form.getInputProps('difficulty')}
        />
        <MultiSelect
          label={t('learn.badgesLabel')}
          placeholder={t('learn.badgesPlaceholder')}
          data={withExisting(badgeOptions, ...(learn?.badges ?? []))}
          searchable
          clearable
          key={form.key('badges')}
          {...form.getInputProps('badges')}
        />
        <MultiSelect
          label={t('learn.stylesLabel')}
          placeholder={t('learn.stylesPlaceholder')}
          data={withExisting(styleOptions, ...(learn?.styles ?? []))}
          searchable
          clearable
          key={form.key('styles')}
          {...form.getInputProps('styles')}
        />
        <Switch
          label={t('learn.premiumLabel')}
          key={form.key('isPremium')}
          {...form.getInputProps('isPremium', { type: 'checkbox' })}
        />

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
