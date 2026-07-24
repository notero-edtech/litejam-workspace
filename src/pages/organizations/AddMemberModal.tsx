import { useState } from 'react'
import { Avatar, Group, Loader, ScrollArea, Stack, Text, TextInput, UnstyledButton } from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import { IconSearch } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

import { errorMessage } from '@/api/client'
import { useAddOrganizationMember, type Organization } from '@/api/organizations'
import { displayNameOf, useUsers } from '@/api/users'
import { initials } from '@/auth/profiles'

/**
 * Member picker.
 *
 * Uses `excludeOrganizationId`, which the API provides precisely for this — the
 * server filters out existing members, so no client-side reconciliation and no
 * fetching the whole user table.
 */
export function AddMemberModal({ organization }: { organization: Organization }) {
  const { t } = useTranslation()
  const [search, setSearch] = useState('')
  const [debouncedSearch] = useDebouncedValue(search, 300)
  const addMember = useAddOrganizationMember()

  const { data, isFetching } = useUsers({
    page: 1,
    limit: 10,
    excludeOrganizationId: organization.id,
    q: debouncedSearch.trim() || undefined,
  })

  const candidates = data?.items ?? []

  const add = (uid: string, name: string) =>
    addMember.mutate(
      { id: organization.id, uid },
      {
        onSuccess: () => {
          notifications.show({
            title: t('organizations.memberAdded'),
            message: t('organizations.memberAddedBody', { name, organization: organization.name }),
            color: 'teal',
          })
          modals.closeAll()
        },
        onError: (error) =>
          notifications.show({
            title: t('organizations.memberAddFailed'),
            message: errorMessage(error),
            color: 'red',
          }),
      },
    )

  return (
    <Stack gap="sm">
      <TextInput
        value={search}
        onChange={(event) => setSearch(event.currentTarget.value)}
        placeholder={t('organizations.memberSearchPlaceholder')}
        leftSection={<IconSearch size={16} />}
        rightSection={isFetching ? <Loader size={14} /> : null}
        data-autofocus
      />

      <ScrollArea.Autosize mah={320}>
        {candidates.length === 0 ? (
          <Text c="dimmed" fz="sm" ta="center" py="lg">
            {t('organizations.noCandidates')}
          </Text>
        ) : (
          <Stack gap={4}>
            {candidates.map((user) => {
              const name = displayNameOf(user)
              return (
                <UnstyledButton
                  key={user.uid}
                  onClick={() => add(user.uid, name)}
                  disabled={addMember.isPending}
                  p="xs"
                  style={{ borderRadius: 'var(--mantine-radius-sm)' }}
                >
                  <Group gap="sm" wrap="nowrap">
                    <Avatar src={user.picture ?? undefined} radius="xl" size={32} color="initials">
                      {initials(name)}
                    </Avatar>
                    <div style={{ minWidth: 0 }}>
                      <Text fz="sm" fw={500} truncate>
                        {name}
                      </Text>
                      {user.email && (
                        <Text fz="xs" c="dimmed" truncate>
                          {user.email}
                        </Text>
                      )}
                    </div>
                  </Group>
                </UnstyledButton>
              )
            })}
          </Stack>
        )}
      </ScrollArea.Autosize>
    </Stack>
  )
}
