import { useState } from 'react'
import { Button, Code, Group, Stack, Text, TextInput } from '@mantine/core'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import { useTranslation } from 'react-i18next'

import { errorMessage } from '@/api/client'
import { useDeleteLearn, type Learn } from '@/api/learn'

/**
 * Delete confirmation with a typed-name guard, matching the organization and
 * user flows. The delete is soft server side but removes it from the catalogue.
 */
export function DeleteLearnModal({ learn, onDeleted }: { learn: Learn; onDeleted?: () => void }) {
  const { t } = useTranslation()
  const [value, setValue] = useState('')
  const deleteLearn = useDeleteLearn()

  const matches = value.trim().toLowerCase() === learn.name.toLowerCase()

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!matches || deleteLearn.isPending) return

    deleteLearn.mutate(learn.id, {
      onSuccess: () => {
        notifications.show({
          title: t('learn.deleted'),
          message: t('learn.deletedBody', { name: learn.name }),
          color: 'teal',
        })
        modals.closeAll()
        onDeleted?.()
      },
      onError: (error) =>
        notifications.show({
          title: t('learn.deleteFailed'),
          message: errorMessage(error),
          color: 'red',
        }),
    })
  }

  return (
    <form onSubmit={handleSubmit}>
      <Stack gap="md">
        <Text size="sm">{t('learn.deleteBody')}</Text>

        <Code style={{ wordBreak: 'break-all' }}>{learn.name}</Code>

        <TextInput
          value={value}
          onChange={(event) => setValue(event.currentTarget.value)}
          placeholder={learn.name}
          aria-label={t('learn.deleteInputLabel')}
          autoComplete="off"
          spellCheck={false}
          data-autofocus
        />

        <Group justify="flex-end" gap="sm">
          <Button variant="default" onClick={() => modals.closeAll()}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" color="red" disabled={!matches} loading={deleteLearn.isPending}>
            {t('learn.delete')}
          </Button>
        </Group>
      </Stack>
    </form>
  )
}
