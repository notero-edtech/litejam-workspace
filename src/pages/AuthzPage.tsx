import { useMemo, useState } from 'react'
import {
  Alert,
  Badge,
  Button,
  Group,
  Paper,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
} from '@mantine/core'
import { IconCheck, IconLock, IconRefresh, IconSearch, IconX } from '@tabler/icons-react'
import { DataTable } from 'mantine-datatable'
import { useTranslation } from 'react-i18next'
import { useAuth } from 'react-oidc-context'

import { routeKey, type OperationAccess } from '@/auth/authz/manifest'
import { useMyAuthzQuery } from '@/auth/authz/queries'
import { useAuthzState } from '@/auth/authz/useAuthz'

type RouteFilter = 'all' | 'allowed' | 'denied'

/** Colour per verb, so the table can be skimmed by shape rather than read. */
const METHOD_COLOR: Record<string, string> = {
  get: 'blue',
  post: 'teal',
  put: 'grape',
  patch: 'orange',
  delete: 'red',
}

/**
 * What `GET /v1/authz/me` says about the signed-in account, shown as-is.
 *
 * Read-only by design: this page explains the answers the rest of the app is
 * already acting on, so nothing here grants, requests or changes anything. It
 * is also where an account with no roles lands on its first visit — see
 * `RequireAuthz` — which is why the restricted notice lives here rather than on
 * a screen of its own.
 *
 * The route rows come from the built index rather than the raw response: the
 * index has already joined `/v1/authz/me` to the public catalogue, so each row
 * carries the `operationId` the app names it by. Capabilities come from the raw
 * response instead, because only it carries their descriptions — and it is the
 * very query the provider already ran, so this is a cache read, not a refetch.
 */
export function AuthzPage() {
  const { t } = useTranslation()
  const { index, refetch } = useAuthzState()
  const auth = useAuth()
  const uid = auth.user?.profile.sub ?? null
  const { data: me, isFetching } = useMyAuthzQuery(uid)

  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<RouteFilter>('all')

  const roles = index?.roles ?? []
  const capabilities = me?.capabilities ?? []

  const routes = useMemo(() => {
    const rows = [...(index?.byRoute.values() ?? [])]
    return rows.sort(
      (a, b) => a.path.localeCompare(b.path) || a.method.localeCompare(b.method),
    )
  }, [index])

  const visibleRoutes = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return routes.filter((route) => {
      if (filter === 'allowed' && !route.allowed) return false
      if (filter === 'denied' && route.allowed) return false
      if (!needle) return true
      return (
        route.path.toLowerCase().includes(needle) ||
        route.method.toLowerCase().includes(needle) ||
        (route.operationId?.toLowerCase().includes(needle) ?? false)
      )
    })
  }, [routes, query, filter])

  const allowedRoutes = routes.filter((route) => route.allowed).length
  const allowedCapabilities = capabilities.filter((capability) => capability.allowed).length

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-start" wrap="nowrap" gap="sm">
        <div style={{ minWidth: 0 }}>
          <Text fz={26} fw={600} lh={1.2}>
            {t('authz.page.title')}
          </Text>
          <Text c="dimmed" fz="sm">
            {t('authz.page.subtitle')}
          </Text>
        </div>
        {/* The heading is the half that gives way at 360px — it wraps, having
            `minWidth: 0` above; without this the row shrinks the button
            instead and its label is clipped mid-word. */}
        <Button
          variant="default"
          style={{ flexShrink: 0 }}
          leftSection={<IconRefresh size={16} />}
          loading={isFetching}
          onClick={refetch}
        >
          {t('authz.page.refresh')}
        </Button>
      </Group>

      {/* The one piece of this page that is not neutral information: an account
          with no roles was sent here by the gate and needs to be told why. */}
      {roles.length === 0 && (
        <Alert color="red" variant="light" icon={<IconLock size={18} />} title={t('access.noAccess')}>
          <Text fz="sm" fw={500}>
            {t('access.workspaceRestricted')}
          </Text>
          <Text fz="sm" c="dimmed" mt={4}>
            {t('authz.page.noRolesBody')}
          </Text>
        </Alert>
      )}

      <SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }} spacing="md">
        <InfoTile label={t('authz.page.uid')}>
          <Text ff="monospace" fz="sm" truncate>
            {index?.uid ?? uid ?? '—'}
          </Text>
        </InfoTile>

        <InfoTile label={t('authz.page.roles')}>
          {roles.length > 0 ? (
            <Group gap={6}>
              {roles.map((role) => (
                <Badge key={role} variant="light" size="sm">
                  {role}
                </Badge>
              ))}
            </Group>
          ) : (
            <Text c="dimmed" fz="sm">
              {t('authz.page.none')}
            </Text>
          )}
        </InfoTile>

        <InfoTile label={t('authz.page.routesAllowed')}>
          <Text fw={700} fz={22} lh={1.2}>
            {allowedRoutes} / {routes.length}
          </Text>
        </InfoTile>

        <InfoTile label={t('authz.page.capabilitiesAllowed')}>
          <Text fw={700} fz={22} lh={1.2}>
            {allowedCapabilities} / {capabilities.length}
          </Text>
        </InfoTile>
      </SimpleGrid>

      <Paper>
        <Stack gap="sm">
          <div>
            <Text fw={600}>{t('authz.page.capabilities')}</Text>
            <Text c="dimmed" fz="sm">
              {t('authz.page.capabilitiesHint')}
            </Text>
          </div>

          {capabilities.length === 0 ? (
            <Text c="dimmed" fz="sm">
              {t('authz.page.noCapabilities')}
            </Text>
          ) : (
            capabilities.map((capability) => (
              <Group key={capability.key} gap="sm" wrap="nowrap" align="flex-start">
                <VerdictIcon allowed={capability.allowed} />
                <div style={{ minWidth: 0 }}>
                  <Text ff="monospace" fz="sm">
                    {capability.key}
                  </Text>
                  <Text c="dimmed" fz="sm">
                    {capability.description}
                  </Text>
                </div>
              </Group>
            ))
          )}
        </Stack>
      </Paper>

      <Paper>
        <Stack gap="sm">
          <div>
            <Text fw={600}>{t('authz.page.routes')}</Text>
            <Text c="dimmed" fz="sm">
              {t('authz.page.routesHint')}
            </Text>
          </div>

          <Group gap="sm" wrap="wrap">
            <TextInput
              flex="1 1 220px"
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
              placeholder={t('authz.page.searchPlaceholder')}
              leftSection={<IconSearch size={16} />}
              aria-label={t('authz.page.searchPlaceholder')}
            />
            <SegmentedControl
              w={{ base: '100%', sm: 'auto' }}
              value={filter}
              onChange={(value) => setFilter(value as RouteFilter)}
              data={[
                { value: 'all', label: t('authz.page.filterAll') },
                { value: 'allowed', label: t('authz.page.filterAllowed') },
                { value: 'denied', label: t('authz.page.filterDenied') },
              ]}
            />
          </Group>

          <DataTable
            withTableBorder
            borderRadius="md"
            highlightOnHover
            minHeight={240}
            records={visibleRoutes}
            idAccessor={(route: OperationAccess) => routeKey(route.method, route.path)}
            noRecordsText={t('authz.page.noMatches')}
            columns={[
              {
                // First, not last. The verdict is the column this page exists
                // for, and the paths are long enough that a table wide enough
                // to hold them scrolls sideways — parked on the right, the one
                // answer the reader came for is the first thing to disappear.
                accessor: 'allowed',
                title: t('authz.page.columnStatus'),
                noWrap: true,
                width: 130,
                render: (route: OperationAccess) => (
                  <Group gap={6} wrap="nowrap">
                    <VerdictIcon allowed={route.allowed} />
                    <Text fz="sm" c={route.allowed ? undefined : 'dimmed'}>
                      {route.allowed ? t('authz.page.allowed') : t('authz.page.denied')}
                    </Text>
                  </Group>
                ),
              },
              {
                accessor: 'method',
                title: t('authz.page.columnMethod'),
                noWrap: true,
                // The other columns are pinned so the path, much the longest
                // value here, cannot squeeze them — left to share the width
                // evenly it shrank the guard badges to "AN…".
                width: 92,
                render: (route: OperationAccess) => (
                  <Badge
                    variant="light"
                    size="sm"
                    color={METHOD_COLOR[route.method.toLowerCase()] ?? 'gray'}
                  >
                    {route.method.toUpperCase()}
                  </Badge>
                ),
              },
              {
                accessor: 'path',
                title: t('authz.page.columnPath'),
                // The one column allowed to wrap: the longest paths run past 80
                // characters, and holding them on one line is what pushed the
                // table wider than the viewport in the first place.
                width: 360,
                render: (route: OperationAccess) => <PathText path={route.path} />,
              },
              {
                accessor: 'operationId',
                title: t('authz.page.columnOperation'),
                noWrap: true,
                width: 230,
                visibleMediaQuery: (theme) => `(min-width: ${theme.breakpoints.sm})`,
                render: (route: OperationAccess) =>
                  route.operationId ? (
                    <Text fz="sm">{route.operationId}</Text>
                  ) : (
                    <Text c="dimmed" fz="sm">
                      —
                    </Text>
                  ),
              },
              {
                accessor: 'guards',
                title: t('authz.page.columnGuards'),
                width: 240,
                visibleMediaQuery: (theme) => `(min-width: ${theme.breakpoints.md})`,
                render: (route: OperationAccess) =>
                  route.guards.length > 0 ? (
                    <Group gap={4}>
                      {route.guards.map((guard, position) => (
                        // `tt="none"` because these are server vocabulary read
                        // verbatim, and uppercasing `rateLimit` into RATELIMIT
                        // only makes it longer and harder to match against the
                        // manifest.
                        <Badge
                          key={`${guard.kind}-${position}`}
                          variant="outline"
                          color="gray"
                          size="sm"
                          tt="none"
                        >
                          {guard.resource ? `${guard.kind}: ${guard.resource}` : guard.kind}
                        </Badge>
                      ))}
                    </Group>
                  ) : (
                    <Text c="dimmed" fz="sm">
                      —
                    </Text>
                  ),
              },
            ]}
          />
        </Stack>
      </Paper>
    </Stack>
  )
}

/**
 * A route path that breaks between segments and nowhere else.
 *
 * A path has no spaces in it, so the browser's choices are one long line or a
 * break mid-word — at 360px `wordBreak` turned `/health` into "/he alt h". An
 * explicit `<wbr>` before each slash gives it somewhere sensible to break, and
 * a path stacked one segment per line still reads as a path.
 */
function PathText({ path }: { path: string }) {
  const segments = path.split('/')

  return (
    <Text ff="monospace" fz="sm">
      {segments.map((segment, position) => (
        <span key={`${position}-${segment}`}>
          {position > 0 && <wbr />}
          {position > 0 ? `/${segment}` : segment}
        </span>
      ))}
    </Text>
  )
}

function InfoTile({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Paper p="md">
      <Text size="xs" c="dimmed" tt="uppercase" fw={700} truncate>
        {label}
      </Text>
      <div style={{ minWidth: 0, marginTop: 6 }}>{children}</div>
    </Paper>
  )
}

function VerdictIcon({ allowed }: { allowed: boolean }) {
  return (
    <ThemeIcon variant="light" color={allowed ? 'teal' : 'gray'} size={22} radius="xl">
      {allowed ? <IconCheck size={14} /> : <IconX size={14} />}
    </ThemeIcon>
  )
}
