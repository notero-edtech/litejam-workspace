import { useState } from 'react'
import { Button, Code, Group, Stack, Text, TextInput } from '@mantine/core'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import { useTranslation } from 'react-i18next'

import { errorMessage } from '@/api/client'
import { useDeleteOrganization, type Organization } from '@/api/organizations'

/**
 * Delete confirmation, using the same typed-name guard as suspending a user —
 * the deletion is soft server side, but it still detaches every membership.
 */
export function DeleteOrganizationModal({
  organization,
  onDeleted,
}: {
  organization: Organization
  onDeleted?: () => void
}) {
  const { t } = useTranslation()
  const [value, setValue] = useState('')
  const deleteOrganization = useDeleteOrganization()

  const matches = value.trim().toLowerCase() === organization.name.toLowerCase()

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!matches || deleteOrganization.isPending) return

    deleteOrganization.mutate(organization.id, {
      onSuccess: () => {
        notifications.show({
          title: t('organizations.deleted'),
          message: t('organizations.deletedBody', { name: organization.name }),
          color: 'teal',
        })
        modals.closeAll()
        onDeleted?.()
      },
      onError: (error) =>
        notifications.show({
          title: t('organizations.deleteFailed'),
          message: errorMessage(error),
          color: 'red',
        }),
    })
  }

  return (
    <form onSubmit={handleSubmit}>
      <Stack gap="md">
        <Text size="sm">{t('organizations.deleteBody')}</Text>

        <Code style={{ wordBreak: 'break-all' }}>{organization.name}</Code>

        <TextInput
          value={value}
          onChange={(event) => setValue(event.currentTarget.value)}
          placeholder={organization.name}
          aria-label={t('organizations.deleteInputLabel')}
          autoComplete="off"
          spellCheck={false}
          data-autofocus
        />

        <Group justify="flex-end" gap="sm">
          <Button variant="default" onClick={() => modals.closeAll()}>
            {t('common.cancel')}
          </Button>
          <Button
            type="submit"
            color="red"
            disabled={!matches}
            loading={deleteOrganization.isPending}
          >
            {t('organizations.delete')}
          </Button>
        </Group>
      </Stack>
    </form>
  )
}
