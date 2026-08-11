import { useMemo } from 'react'
import { Divider, Stack } from '@mantine/core'

import type { AuthzGrant } from '@/api/authz-admin'
import { permissionCatalogue } from '@/auth/authz/glob'
import type { OperationId } from '@/auth/authz/operations'
import { useAuthzRoutesQuery } from '@/auth/authz/queries'
import { PatternGrants } from './PatternGrants'
import { PermissionGroups } from './PermissionGroups'
import { UncataloguedGrants } from './UncataloguedGrants'
import { buildCoverageIndex, patternGrantsOf } from './provenance'
import { usePermissionScope, type PermissionScope } from './usePermissionScope'

/**
 * The editor itself, shared by the role page and the user page.
 *
 * Roles and users differ only in which endpoints their grants are written
 * through, which `usePermissionScope` resolves — everything visible is the same
 * on both, so it is built once here.
 */
export function PermissionScopeEditor({
  scope,
  grants,
  everyoneGrants,
  effectiveKeys,
  grantOperation,
  revokeOperation,
}: {
  scope: PermissionScope
  /** Grants belonging to the role or user being edited. */
  grants: AuthzGrant[]
  /** The everyone role's grants, for provenance. Empty when editing `*` itself. */
  everyoneGrants: AuthzGrant[]
  /** The server's resolved access, when this view has it (per-user only). */
  effectiveKeys?: ReadonlySet<string>
  grantOperation: OperationId
  revokeOperation: OperationId
}) {
  const routes = useAuthzRoutesQuery()
  const catalogue = useMemo(() => permissionCatalogue(routes.data ?? null), [routes.data])
  const api = usePermissionScope(scope)

  const coverage = useMemo(
    () => buildCoverageIndex({ ownGrants: grants, everyoneGrants, catalogue }),
    [grants, everyoneGrants, catalogue],
  )

  const canEdit = api.canGrant && api.canRevoke

  return (
    <Stack gap="lg">
      <PermissionGroups
        catalogue={catalogue}
        coverage={coverage}
        effectiveKeys={effectiveKeys}
        pendingKeys={api.pending}
        disabled={!canEdit}
        onChange={api.setEffect}
      />

      <Divider />

      <PatternGrants
        grants={patternGrantsOf(grants)}
        scope={api}
        grantOperation={grantOperation}
        revokeOperation={revokeOperation}
      />

      <UncataloguedGrants
        grants={grants}
        catalogue={catalogue}
        scope={api}
        revokeOperation={revokeOperation}
      />
    </Stack>
  )
}
