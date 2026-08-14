import { ActionIcon, Badge, Group, Paper, Stack, Text } from '@mantine/core'
import { IconTrash } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

import type { AuthzGrant } from '@/api/authz-admin'
import { Restricted } from '@/auth/Restricted'
import type { PermissionEntry } from '@/auth/authz/glob'
import type { OperationId } from '@/auth/authz/operations'
import type { PermissionScopeApi } from './usePermissionScope'

/**
 * Grants naming a concrete endpoint that the catalogue no longer contains.
 *
 * The permission list is built from the catalogue, so these have no row to
 * attach to — the everyone role currently holds six, left behind by routes that
 * were removed. Without somewhere to stand they would be both invisible and
 * impossible to revoke from this screen, which is the one way it could be worse
 * than calling the API by hand.
 *
 * Presented plainly rather than as a problem to fix: an endpoint disappearing
 * from the manifest is not the operator's doing, and the only thing they can
 * usefully do here is tidy up.
 */
export function UncataloguedGrants({
  grants,
  catalogue,
  scope,
  revokeOperation,
}: {
  grants: AuthzGrant[]
  catalogue: PermissionEntry[]
  scope: PermissionScopeApi
  revokeOperation: OperationId
}) {
  const { t } = useTranslation()

  const known = new Set(catalogue.map((entry) => entry.key))
  const orphans = grants.filter((grant) => grant.permissionKey && !known.has(grant.permissionKey))

  if (orphans.length === 0) return null

  return (
    <Stack gap="sm">
      <div>
        <Text fw={600} mb={4}>
          {t('permissions.uncataloguedTitle')}
        </Text>
        <Text c="dimmed" fz="sm">
          {t('permissions.uncataloguedHelp')}
        </Text>
      </div>

      <Paper p="xs">
        <Stack gap={2}>
          {orphans.map((grant) => (
            <Group key={grant.id} justify="space-between" wrap="nowrap" gap="sm" px="xs" py={6}>
              <Group gap="xs" wrap="nowrap" style={{ minWidth: 0, flex: 1 }}>
                <Badge
                  size="xs"
                  variant="light"
                  color="gray"
                  style={{ flexShrink: 0 }}
                >
                  {grant.effect === 'ALLOW'
                    ? t('permissions.effect.allow')
                    : grant.effect === 'DENY'
                      ? t('permissions.effect.deny')
                      : grant.effect}
                </Badge>
                <Text fz="sm" c="dimmed" style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                  {grant.permissionKey}
                </Text>
              </Group>
              <Restricted operation={revokeOperation}>
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  size="sm"
                  style={{ flexShrink: 0 }}
                  aria-label={t('permissions.removeGrant', { key: grant.permissionKey })}
                  loading={scope.pending.has(grant.permissionKey ?? '')}
                  onClick={() => grant.permissionKey && scope.setEffect(grant.permissionKey, null)}
                >
                  <IconTrash size={16} />
                </ActionIcon>
              </Restricted>
            </Group>
          ))}
        </Stack>
      </Paper>
    </Stack>
  )
}
