import { Button, Group, Stack, Textarea, TextInput } from '@mantine/core'
import { useForm } from '@mantine/form'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import { zod4Resolver } from 'mantine-form-zod-resolver'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'

import { errorMessage } from '@/api/client'
import {
  useCreateLearnSectionItem,
  useUpdateLearnSectionItem,
  type LearnSectionItem,
} from '@/api/learn'
import { useUnsavedGuard } from '@/components/UnsavedGuard'

interface SectionItemFormModalProps {
  learnId: number
  sectionId: number
  /** Omitted when creating. */
  item?: LearnSectionItem
}

/** Create/edit a section item — just a name and description. */
export function SectionItemFormModal({ learnId, sectionId, item }: SectionItemFormModalProps) {
  const { t } = useTranslation()
  const create = useCreateLearnSectionItem()
  const update = useUpdateLearnSectionItem()
  const guard = useUnsavedGuard()

  const schema = z.object({
    name: z.string().trim().min(1, t('learn.itemNameRequired')),
    description: z.string(),
  })

  const form = useForm({
    mode: 'uncontrolled',
    initialValues: {
      name: item?.name ?? '',
      description: item?.description ?? '',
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

    if (item) {
      update.mutate(
        { id: learnId, lsId: sectionId, lsiId: item.id, ...draft },
        {
          onSuccess: () => {
            notifications.show({ title: t('learn.itemUpdated'), message: draft.name, color: 'teal' })
            modals.closeAll()
          },
          onError: (error) =>
            notifications.show({
              title: t('learn.itemUpdateFailed'),
              message: errorMessage(error),
              color: 'red',
            }),
        },
      )
      return
    }

    create.mutate(
      { id: learnId, lsId: sectionId, ...draft },
      {
        onSuccess: (created) => {
          notifications.show({ title: t('learn.itemCreated'), message: created.name, color: 'teal' })
          modals.closeAll()
        },
        onError: (error) =>
          notifications.show({
            title: t('learn.itemCreateFailed'),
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
          label={t('learn.itemNameLabel')}
          placeholder={t('learn.itemNamePlaceholder')}
          withAsterisk
          data-autofocus
          key={form.key('name')}
          {...form.getInputProps('name')}
        />
        <Textarea
          label={t('learn.itemDescriptionLabel')}
          placeholder={t('learn.itemDescriptionPlaceholder')}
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
            {item ? t('learn.save') : t('learn.create')}
          </Button>
        </Group>
      </Stack>
      {guard.confirm}
    </form>
  )
}
