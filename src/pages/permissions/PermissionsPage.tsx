import { Alert, Badge, Group, Paper, Stack, Text, ThemeIcon } from '@mantine/core'
import { IconAlertTriangle, IconShieldLock } from '@tabler/icons-react'
import { DataTable } from 'mantine-datatable'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'

import { EVERYONE_ROLE, useAuthzRoles, type AuthzRoleSummary } from '@/api/authz-admin'
import { errorMessage } from '@/api/client'

/**
 * The roles the server knows about.
 *
 * A role exists here because it holds grants — there is no create-role
 * endpoint, and `listAuthzRoles` is documented as returning "every role that
 * has grants". So this list is the set of roles that currently mean something,
 * not a registry someone maintains.
 */
export function PermissionsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()

  const { data, isFetching, error } = useAuthzRoles()
  const roles = data ?? []

  return (
    <Stack gap="lg">
      <div>
        <Text fz={26} fw={600} lh={1.2}>
          {t('permissions.title')}
        </Text>
        <Text c="dimmed" fz="sm">
          {t('permissions.subtitle')}
        </Text>
      </div>

      {error && (
        <Alert color="red" icon={<IconAlertTriangle size={18} />} title={t('permissions.couldNotLoad')}>
          {errorMessage(error)}
        </Alert>
      )}

      <Paper p={0} withBorder={false}>
        <DataTable
          withTableBorder
          borderRadius="md"
          highlightOnHover
          minHeight={320}
          fetching={isFetching}
          records={roles}
          idAccessor="role"
          onRowClick={({ record }) =>
            void navigate(`/permissions/role/${encodeURIComponent(record.role)}`)
          }
          emptyState={
            <Stack align="center" gap="xs" py="xl">
              <ThemeIcon variant="light" color="gray" size={48} radius="xl">
                <IconShieldLock size={24} />
              </ThemeIcon>
              <Text c="dimmed" fz="sm">
                {t('permissions.noRoles')}
              </Text>
            </Stack>
          }
          columns={[
            {
              accessor: 'role',
              title: t('permissions.columnRole'),
              noWrap: true,
              render: (role: AuthzRoleSummary) => (
                <Group gap="xs" wrap="nowrap">
                  <Text fw={500}>
                    {role.role === EVERYONE_ROLE ? t('permissions.everyone') : role.role}
                  </Text>
                  {role.role === EVERYONE_ROLE && (
                    <Badge variant="light" color="grape" size="sm">
                      {EVERYONE_ROLE}
                    </Badge>
                  )}
                </Group>
              ),
            },
            {
              accessor: 'grants',
              title: t('permissions.columnGrants'),
              noWrap: true,
              render: (role: AuthzRoleSummary) => (
                <Text fz="sm">{t('permissions.grantCount', { count: role.grants })}</Text>
              ),
            },
            {
              accessor: 'note',
              title: '',
              // The everyone role is the one row whose name does not explain
              // itself, and the explanation is the first thing that stops
              // someone editing it by mistake.
              visibleMediaQuery: (theme) => `(min-width: ${theme.breakpoints.sm})`,
              render: (role: AuthzRoleSummary) =>
                role.role === EVERYONE_ROLE ? (
                  <Text c="dimmed" fz="sm">
                    {t('permissions.everyoneNote')}
                  </Text>
                ) : null,
            },
          ]}
        />
      </Paper>
    </Stack>
  )
}
