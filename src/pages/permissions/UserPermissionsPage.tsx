import { useMemo } from 'react'
import { Alert, Anchor, Button, Center, Code, Divider, Group, Loader, Stack, Text } from '@mantine/core'
import { IconAlertTriangle, IconArrowLeft } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router'

import { EVERYONE_ROLE, useAuthzRoleGrants, useAuthzUserPermissions } from '@/api/authz-admin'
import { errorMessage } from '@/api/client'
import { AppBreadcrumbs } from '@/components/AppBreadcrumbs'
import { PermissionScopeEditor } from './PermissionScopeEditor'
import { UserRoles } from './UserRoles'

/**
 * One person's roles and their personal permission overrides.
 *
 * The toggles here edit overrides only — grants attached to this user alone,
 * which sit on top of whatever their roles give them. What they can actually do
 * is a separate question, and one the server answers itself: the `keys` list is
 * documented as the effective set after roles and overrides are resolved, so
 * the tick beside each row is reported rather than computed here.
 */
export function UserPermissionsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const params = useParams()
  const uid = params.uid ?? ''

  const { data, isLoading, error } = useAuthzUserPermissions(uid)
  const everyone = useAuthzRoleGrants(EVERYONE_ROLE)

  const effectiveKeys = useMemo(() => new Set(data?.keys ?? []), [data?.keys])

  if (isLoading) {
    return (
      <Center py="xl">
        <Loader />
      </Center>
    )
  }

  if (error || !data) {
    return (
      <Stack gap="md" maw={520}>
        <Alert color="red" icon={<IconAlertTriangle size={18} />} title={t('permissions.userNotFound')}>
          {error ? errorMessage(error) : null}
        </Alert>
        <Button
          variant="light"
          leftSection={<IconArrowLeft size={16} />}
          onClick={() => void navigate('/users')}
        >
          {t('common.back')}
        </Button>
      </Stack>
    )
  }

  return (
    <Stack gap="lg">
      <AppBreadcrumbs
        items={[{ label: t('nav.users'), to: '/users' }, { label: t('permissions.userTitle') }]}
      />

      <Group justify="space-between" align="flex-start" wrap="wrap" gap="sm">
        <div style={{ minWidth: 0 }}>
          <Text fz={26} fw={600} lh={1.2}>
            {t('permissions.userTitle')}
          </Text>
          <Code style={{ wordBreak: 'break-all' }}>{data.uid}</Code>
        </div>
        <Anchor component={Link} to="/users" fz="sm">
          <Group gap={4} component="span" wrap="nowrap">
            <IconArrowLeft size={14} />
            {t('permissions.backToUsers')}
          </Group>
        </Anchor>
      </Group>

      <UserRoles uid={uid} roles={data.roles} />

      <Divider />

      <div>
        <Text fw={600} mb={4}>
          {t('permissions.overridesTitle')}
        </Text>
        <Text c="dimmed" fz="sm">
          {t('permissions.overridesHelp')}
        </Text>
      </div>

      <PermissionScopeEditor
        scope={{ kind: 'user', uid }}
        grants={data.overrides}
        everyoneGrants={everyone.data?.grants ?? []}
        effectiveKeys={effectiveKeys}
        grantOperation="grantAuthzUserPermission"
        revokeOperation="revokeAuthzUserPermission"
      />
    </Stack>
  )
}
