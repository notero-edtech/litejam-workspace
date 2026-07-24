import { useState } from 'react'
import { Button, Code, Group, Stack, Text, TextInput } from '@mantine/core'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'

import { errorMessage } from '@/api/client'
import { displayNameOf, useSetUserEnabled, type AdminUser } from '@/api/users'
import { useTranslation } from 'react-i18next'

/**
 * Body of the suspend confirmation modal.
 *
 * Suspending terminates the account's sessions and revokes its tokens
 * immediately, so the operator retypes the email first — mistyping a
 * neighbouring row is the failure this guards against.
 *
 * Restoring is not destructive and uses a plain confirm dialog instead.
 */
export function SuspendUserModal({ user }: { user: AdminUser }) {
  const { t } = useTranslation()
  const [value, setValue] = useState('')
  const setEnabled = useSetUserEnabled()

  // An account may have no email, in which case the uid is the only stable
  // thing to confirm against.
  const expected = user.email ?? user.uid

  // Email addresses are not case sensitive, and demanding exact casing would
  // only add friction without adding safety.
  const matches = value.trim().toLowerCase() === expected.toLowerCase()

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!matches || setEnabled.isPending) return

    setEnabled.mutate(
      { uid: user.uid, enabled: false },
      {
        onSuccess: () => {
          notifications.show({
            title: t('users.suspendedTitle'),
            message: t('users.suspendedBody', { name: displayNameOf(user) }),
            color: 'teal',
          })
          modals.closeAll()
        },
        onError: (error) =>
          notifications.show({
            title: t('users.suspendFailed'),
            message: errorMessage(error),
            color: 'red',
          }),
      },
    )
  }

  return (
    <form onSubmit={handleSubmit}>
      <Stack gap="md">
        <Text size="sm">{t('users.suspendBody')}</Text>

        <Code style={{ wordBreak: 'break-all' }}>{expected}</Code>

        <TextInput
          value={value}
          onChange={(event) => setValue(event.currentTarget.value)}
          placeholder={expected}
          aria-label={t('users.suspendInputLabel')}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          data-autofocus
        />

        <Group justify="flex-end" gap="sm">
          <Button variant="default" onClick={() => modals.closeAll()}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" color="red" disabled={!matches} loading={setEnabled.isPending}>
            {t('users.suspend')}
          </Button>
        </Group>
      </Stack>
    </form>
  )
}
