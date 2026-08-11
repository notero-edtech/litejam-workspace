import { Alert, Anchor, Badge, Button, Center, Group, Loader, Stack, Text } from '@mantine/core'
import { IconAlertTriangle, IconArrowLeft } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router'

import { EVERYONE_ROLE, useAuthzRoleGrants } from '@/api/authz-admin'
import { errorMessage } from '@/api/client'
import { AppBreadcrumbs } from '@/components/AppBreadcrumbs'
import { PermissionScopeEditor } from './PermissionScopeEditor'

/**
 * One role's grants.
 *
 * Worth knowing before editing: removing a permission from a role you hold
 * yourself takes effect for you as soon as the manifest refetches. Revoke
 * `listAuthzRoles` from your own role and this page will replace itself with
 * the no-access screen — recovering needs a second administrator. There is no
 * confirmation guarding that on purpose; the alternative was a dialog in front
 * of every edit.
 */
export function RolePermissionsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const params = useParams()
  const role = params.role ?? ''

  const { data, isLoading, error } = useAuthzRoleGrants(role)
  const isEveryone = role === EVERYONE_ROLE
  // The everyone role is its own provenance — comparing it against itself would
  // annotate every row with a note repeating the toggle beside it.
  const everyone = useAuthzRoleGrants(EVERYONE_ROLE, !isEveryone)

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
        <Alert color="red" icon={<IconAlertTriangle size={18} />} title={t('permissions.roleNotFound')}>
          {error ? errorMessage(error) : null}
        </Alert>
        <Button
          variant="light"
          leftSection={<IconArrowLeft size={16} />}
          onClick={() => void navigate('/permissions')}
        >
          {t('common.back')}
        </Button>
      </Stack>
    )
  }

  return (
    <Stack gap="lg">
      <AppBreadcrumbs
        items={[{ label: t('nav.permissions'), to: '/permissions' }, { label: role }]}
      />

      <Group justify="space-between" align="flex-start" wrap="wrap" gap="sm">
        <div style={{ minWidth: 0 }}>
          <Group gap="xs" wrap="wrap">
            <Text fz={26} fw={600} lh={1.2} style={{ overflowWrap: 'anywhere' }}>
              {isEveryone ? t('permissions.everyone') : role}
            </Text>
            {isEveryone && (
              <Badge variant="light" color="grape">
                {EVERYONE_ROLE}
              </Badge>
            )}
          </Group>
          <Text c="dimmed" fz="sm" mt={4}>
            {isEveryone
              ? t('permissions.everyoneNote')
              : t('permissions.grantCount', { count: data.grants.length })}
          </Text>
        </div>
        <Anchor component={Link} to="/permissions" fz="sm">
          <Group gap={4} component="span" wrap="nowrap">
            <IconArrowLeft size={14} />
            {t('permissions.backToRoles')}
          </Group>
        </Anchor>
      </Group>

      <PermissionScopeEditor
        scope={{ kind: 'role', role }}
        grants={data.grants}
        everyoneGrants={isEveryone ? [] : (everyone.data?.grants ?? [])}
        grantOperation="grantAuthzRolePermission"
        revokeOperation="revokeAuthzRolePermission"
      />
    </Stack>
  )
}
