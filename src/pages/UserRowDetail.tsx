import { Badge, Code, Group, SimpleGrid, Stack, Text } from '@mantine/core'
import { IconAlertTriangle, IconCircleCheck } from '@tabler/icons-react'
import dayjs from 'dayjs'
import { useTranslation } from 'react-i18next'

import type { AdminUser } from '@/api/users'

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ minWidth: 0 }}>
      <Text fz="xs" c="dimmed" tt="uppercase" fw={700} mb={4}>
        {label}
      </Text>
      {children}
    </div>
  )
}

/**
 * Expanded row content.
 *
 * Carries the fields the API returns but the table has no room for — and, just
 * as importantly, the columns that get hidden on narrow screens, so nothing is
 * unreachable on mobile.
 */
export function UserRowDetail({ user }: { user: AdminUser }) {
  const { t } = useTranslation()
  const organizations = user.organizations ?? []

  return (
    <Stack gap="md" p="md">
      <SimpleGrid cols={{ base: 1, xs: 2, md: 3 }} spacing="md">
        <Field label={t('users.organizations')}>
          {organizations.length > 0 ? (
            <Group gap={4} wrap="wrap">
              {organizations.map((membership) => (
                <Badge key={membership.organization.id} variant="light" color="gray">
                  {membership.organization.name}
                </Badge>
              ))}
            </Group>
          ) : (
            <Text fz="sm" c="dimmed">
              {t('users.noOrganizations')}
            </Text>
          )}
        </Field>

        {/* The column shows only the app's own roles; the raw Keycloak list
            lives here so it stays inspectable. */}
        <Field label={t('users.allRoles')}>
          {user.roles.length > 0 ? (
            <Group gap={4} wrap="wrap">
              {user.roles.map((role) => (
                <Badge key={role} variant="outline" color="gray" size="sm" tt="none">
                  {role}
                </Badge>
              ))}
            </Group>
          ) : (
            <Text fz="sm" c="dimmed">
              {t('common.empty')}
            </Text>
          )}
        </Field>

        <Field label={t('users.emailStatus')}>
          <Group gap={4} wrap="nowrap">
            {user.emailVerified ? (
              <IconCircleCheck size={16} color="var(--mantine-color-teal-6)" />
            ) : (
              <IconAlertTriangle size={16} color="var(--mantine-color-yellow-6)" />
            )}
            <Text fz="sm">{user.emailVerified ? t('users.verified') : t('users.unverified')}</Text>
          </Group>
        </Field>

        <Field label={t('users.columnJoined')}>
          <Text fz="sm">
            {user.createdAt ? dayjs(user.createdAt).format('LL') : t('common.empty')}
          </Text>
        </Field>

        <Field label={t('users.lastUpdated')}>
          <Text fz="sm">
            {user.updatedAt ? dayjs(user.updatedAt).format('LL') : t('common.empty')}
          </Text>
        </Field>

        {!user.enabled && (
          <Field label={t('users.suspendedSince')}>
            <Text fz="sm">
              {user.disabledAt ? dayjs(user.disabledAt).format('LL') : t('common.empty')}
            </Text>
          </Field>
        )}

        <Field label={t('users.userId')}>
          <Code style={{ wordBreak: 'break-all' }}>{user.uid}</Code>
        </Field>
      </SimpleGrid>
    </Stack>
  )
}
