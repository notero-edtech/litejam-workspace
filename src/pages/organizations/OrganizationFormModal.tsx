import { Button, Group, Stack, Textarea, TextInput } from '@mantine/core'
import { useForm } from '@mantine/form'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import { zod4Resolver } from 'mantine-form-zod-resolver'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'

import { ApiError, errorMessage } from '@/api/client'
import {
  useCreateOrganization,
  useUpdateOrganization,
  type Organization,
} from '@/api/organizations'
import { useUnsavedGuard } from '@/components/UnsavedGuard'

interface OrganizationFormModalProps {
  /** Omitted when creating. */
  organization?: Organization
  onCreated?: (organization: Organization) => void
}

/**
 * Create/edit form. The API answers 409 when the name is taken, which belongs
 * on the name field rather than in a toast the user has to map back themselves.
 */
export function OrganizationFormModal({ organization, onCreated }: OrganizationFormModalProps) {
  const { t } = useTranslation()
  const create = useCreateOrganization()
  const update = useUpdateOrganization()
  const guard = useUnsavedGuard()

  const schema = z.object({
    name: z.string().trim().min(1, t('organizations.nameRequired')),
    description: z.string(),
  })

  const form = useForm({
    mode: 'uncontrolled',
    initialValues: {
      name: organization?.name ?? '',
      description: organization?.description ?? '',
    },
    validate: zod4Resolver(schema),
    onValuesChange: guard.markDirty,
  })

  const pending = create.isPending || update.isPending

  const handleError = (error: unknown, fallbackTitle: string) => {
    if (error instanceof ApiError && error.status === 409) {
      form.setFieldError('name', t('organizations.nameExists'))
      return
    }
    notifications.show({ title: fallbackTitle, message: errorMessage(error), color: 'red' })
  }

  const handleSubmit = (values: { name: string; description: string }) => {
    const draft = {
      name: values.name.trim(),
      description: values.description.trim() || undefined,
    }

    if (organization) {
      update.mutate(
        { id: organization.id, ...draft },
        {
          onSuccess: () => {
            notifications.show({ title: t('organizations.updated'), message: draft.name, color: 'teal' })
            modals.closeAll()
          },
          onError: (error) => handleError(error, t('organizations.updateFailed')),
        },
      )
      return
    }

    create.mutate(draft, {
      onSuccess: (created) => {
        notifications.show({
          title: t('organizations.created'),
          message: t('organizations.createdBody', { name: created.name }),
          color: 'teal',
        })
        modals.closeAll()
        onCreated?.(created)
      },
      onError: (error) => handleError(error, t('organizations.createFailed')),
    })
  }

  return (
    <form onSubmit={form.onSubmit(handleSubmit)}>
      <Stack gap="md">
        <TextInput
          label={t('organizations.nameLabel')}
          placeholder={t('organizations.namePlaceholder')}
          withAsterisk
          data-autofocus
          key={form.key('name')}
          {...form.getInputProps('name')}
        />
        <Textarea
          label={t('organizations.descriptionLabel')}
          placeholder={t('organizations.descriptionPlaceholder')}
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
            {organization ? t('organizations.save') : t('organizations.create')}
          </Button>
        </Group>
      </Stack>
      {guard.confirm}
    </form>
  )
}
