import { Button, Group, Stack, Textarea, TextInput } from '@mantine/core'
import { useForm } from '@mantine/form'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import { zod4Resolver } from 'mantine-form-zod-resolver'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'

import { errorMessage } from '@/api/client'
import { useCreateLearnSection, useUpdateLearnSection, type LearnSection } from '@/api/learn'
import { useUnsavedGuard } from '@/components/UnsavedGuard'

interface SectionFormModalProps {
  /** The learn this section belongs to. */
  learnId: number
  /** Omitted when creating. */
  section?: LearnSection
}

/** Create/edit a section — just a name and description. */
export function SectionFormModal({ learnId, section }: SectionFormModalProps) {
  const { t } = useTranslation()
  const create = useCreateLearnSection()
  const update = useUpdateLearnSection()
  const guard = useUnsavedGuard()

  const schema = z.object({
    name: z.string().trim().min(1, t('learn.sectionNameRequired')),
    description: z.string(),
  })

  const form = useForm({
    mode: 'uncontrolled',
    initialValues: {
      name: section?.name ?? '',
      description: section?.description ?? '',
    },
    validate: zod4Resolver(schema),
    onValuesChange: guard.markDirty,
  })

  const pending = create.isPending || update.isPending

  const handleSubmit = (values: { name: string; description: string }) => {
    const draft = {
      name: values.name.trim(),
      description: values.description.trim() || undefined,
    }

    if (section) {
      update.mutate(
        { id: learnId, lsId: section.id, ...draft },
        {
          onSuccess: () => {
            notifications.show({ title: t('learn.sectionUpdated'), message: draft.name, color: 'teal' })
            modals.closeAll()
          },
          onError: (error) =>
            notifications.show({
              title: t('learn.sectionUpdateFailed'),
              message: errorMessage(error),
              color: 'red',
            }),
        },
      )
      return
    }

    create.mutate(
      { id: learnId, ...draft },
      {
        onSuccess: (created) => {
          notifications.show({
            title: t('learn.sectionCreated'),
            message: created.name,
            color: 'teal',
          })
          modals.closeAll()
        },
        onError: (error) =>
          notifications.show({
            title: t('learn.sectionCreateFailed'),
            message: errorMessage(error),
            color: 'red',
          }),
      },
    )
  }

  return (
    <form onSubmit={form.onSubmit(handleSubmit)}>
      <Stack gap="md">
        <TextInput
          label={t('learn.sectionNameLabel')}
          placeholder={t('learn.sectionNamePlaceholder')}
          withAsterisk
          data-autofocus
          key={form.key('name')}
          {...form.getInputProps('name')}
        />
        <Textarea
          label={t('learn.sectionDescriptionLabel')}
          placeholder={t('learn.sectionDescriptionPlaceholder')}
          autosize
          minRows={2}
          maxRows={5}
          key={form.key('description')}
          {...form.getInputProps('description')}
        />

        <Group justify="flex-end" gap="sm">
          <Button variant="default" onClick={guard.requestClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" loading={pending}>
            {section ? t('learn.save') : t('learn.create')}
          </Button>
        </Group>
      </Stack>
      {guard.confirm}
    </form>
  )
}
