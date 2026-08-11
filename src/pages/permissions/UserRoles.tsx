import { useState } from 'react'
import { ActionIcon, Badge, Group, Select, Stack, Text } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconPlus, IconX } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

import {
  EVERYONE_ROLE,
  useAssignUserRole,
  useAuthzRoles,
  useRevokeUserRole,
} from '@/api/authz-admin'
import { errorMessage } from '@/api/client'
import { Restricted } from '@/auth/Restricted'

/**
 * The roles a user holds.
 *
 * Roles carry no permissions of their own here — they are containers for the
 * grants edited on the role pages — so this is membership, not authority. The
 * everyone role is never offered: it applies to every signed-in caller already
 * and is not something anyone is assigned.
 */
export function UserRoles({ uid, roles }: { uid: string; roles: readonly string[] }) {
  const { t } = useTranslation()
  const [adding, setAdding] = useState<string | null>(null)

  const { data: allRoles } = useAuthzRoles()
  const assign = useAssignUserRole()
  const revoke = useRevokeUserRole()

  const assignable = (allRoles ?? [])
    .map((summary) => summary.role)
    .filter((role) => role !== EVERYONE_ROLE && !roles.includes(role))

  const notify = (title: string, message: string) =>
    notifications.show({ title, message, color: 'teal' })

  const fail = (title: string) => (error: unknown) =>
    notifications.show({ title, message: errorMessage(error), color: 'red' })

  const add = () => {
    if (!adding) return
    assign.mutate(
      { uid, role: adding },
      {
        onSuccess: () => {
          notify(t('permissions.roleAssigned'), adding)
          setAdding(null)
        },
        onError: fail(t('permissions.roleAssignFailed')),
      },
    )
  }

  return (
    <Stack gap="sm">
      <div>
        <Text fw={600} mb={4}>
          {t('permissions.rolesTitle')}
        </Text>
        <Text c="dimmed" fz="sm">
          {t('permissions.rolesHelp')}
        </Text>
      </div>

      <Group gap="xs" wrap="wrap">
        {roles.length === 0 && (
          <Text c="dimmed" fz="sm">
            {t('permissions.noRolesHeld')}
          </Text>
        )}
        {roles.map((role) => (
          <Badge
            key={role}
            variant="light"
            size="lg"
            rightSection={
              <Restricted operation="revokeAuthzUserRole">
                <ActionIcon
                  size="xs"
                  variant="transparent"
                  color="gray"
                  aria-label={t('permissions.revokeRole', { role })}
                  onClick={() =>
                    revoke.mutate(
                      { uid, role },
                      {
                        onSuccess: () => notify(t('permissions.roleRevoked'), role),
                        onError: fail(t('permissions.roleRevokeFailed')),
                      },
                    )
                  }
                >
                  <IconX size={12} />
                </ActionIcon>
              </Restricted>
            }
          >
            {role}
          </Badge>
        ))}
      </Group>

      <Group gap="xs" wrap="nowrap">
        <Select
          size="xs"
          style={{ flex: 1, minWidth: 0 }}
          placeholder={t('permissions.assignRolePlaceholder')}
          aria-label={t('permissions.assignRolePlaceholder')}
          searchable
          data={assignable}
          value={adding}
          onChange={setAdding}
          nothingFoundMessage={t('permissions.noAssignableRoles')}
          comboboxProps={{ withinPortal: true }}
        />
        <Restricted operation="assignAuthzUserRole">
          <ActionIcon
            variant="light"
            size="input-xs"
            aria-label={t('permissions.assignRole')}
            disabled={!adding}
            loading={assign.isPending}
            onClick={add}
          >
            <IconPlus size={16} />
          </ActionIcon>
        </Restricted>
      </Group>
    </Stack>
  )
}
