import { useState } from 'react'
import {
  ActionIcon,
  Alert,
  Avatar,
  Badge,
  Button,
  Group,
  Menu,
  Paper,
  Select,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
  Tooltip,
} from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import {
  IconAlertTriangle,
  IconBan,
  IconDots,
  IconRestore,
  IconSearch,
  IconUserPlus,
  IconUsersGroup,
  IconX,
  IconShieldLock,
} from '@tabler/icons-react'
import { DataTable } from 'mantine-datatable'
import dayjs from 'dayjs'
import { useAuth } from 'react-oidc-context'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'

import { errorMessage } from '@/api/client'
import { displayNameOf, useSetUserEnabled, useUsers, type AdminUser } from '@/api/users'
import { filterAppRoles } from '@/auth/access'
import { initials } from '@/auth/profiles'
import { Restricted } from '@/auth/Restricted'
import { SuspendUserModal } from '@/pages/SuspendUserModal'
import { UserRowDetail } from '@/pages/UserRowDetail'

const PAGE_SIZE_OPTIONS = ['10', '25', '50']

const ROLE_COLORS: Record<string, string> = {
  admin: 'indigo',
  creator: 'teal',
}

/** Active / Suspended / All maps onto the API's tri-state `enabled` filter. */
type StatusFilter = 'active' | 'suspended' | 'all'

const ENABLED_BY_FILTER: Record<StatusFilter, boolean | undefined> = {
  active: true,
  suspended: false,
  all: undefined,
}

export function UsersPage() {
  const { t } = useTranslation()
  const auth = useAuth()
  const navigate = useNavigate()

  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [status, setStatus] = useState<StatusFilter>('active')
  const [search, setSearch] = useState('')
  const [debouncedSearch] = useDebouncedValue(search, 300)

  const { data, isFetching, error } = useUsers({
    page,
    limit: pageSize,
    enabled: ENABLED_BY_FILTER[status],
    q: debouncedSearch.trim() || undefined,
  })

  const setEnabled = useSetUserEnabled()

  const records = data?.items ?? []
  const total = data?.total ?? 0

  // The API forbids an admin from disabling their own account (403).
  const currentSub = auth.user?.profile.sub

  /** Any change to the result set has to send the user back to page 1. */
  const changeSearch = (value: string) => {
    setSearch(value)
    setPage(1)
  }

  const changeStatus = (value: string | null) => {
    setStatus((value as StatusFilter | null) ?? 'active')
    setPage(1)
  }

  const changePageSize = (value: string | null) => {
    setPageSize(Number(value) || 10)
    setPage(1)
  }

  const confirmSuspend = (user: AdminUser) =>
    modals.open({
      title: t('users.suspendTitle', { name: displayNameOf(user) }),
      children: <SuspendUserModal user={user} />,
    })

  const confirmRestore = (user: AdminUser) =>
    modals.openConfirmModal({
      title: t('users.restoreTitle', { name: displayNameOf(user) }),
      children: <Text size="sm">{t('users.restoreBody')}</Text>,
      labels: { confirm: t('users.restore'), cancel: t('common.cancel') },
      onConfirm: () =>
        setEnabled.mutate(
          { uid: user.uid, enabled: true },
          {
            onSuccess: () =>
              notifications.show({
                title: t('users.restoredTitle'),
                message: t('users.restoredBody', { name: displayNameOf(user) }),
                color: 'teal',
              }),
            onError: (err) =>
              notifications.show({
                title: t('users.restoreFailed'),
                message: errorMessage(err),
                color: 'red',
              }),
          },
        ),
    })

  const countLabel =
    status === 'suspended'
      ? t('users.countSuspended', { count: total })
      : status === 'active'
        ? t('users.countActive', { count: total })
        : t('users.countTotal', { count: total })

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-end" wrap="wrap">
        <div>
          <Text fz={26} fw={600} lh={1.2}>
            {t('users.title')}
          </Text>
          <Text c="dimmed" fz="sm">
            {countLabel}
          </Text>
        </div>
        <Restricted feature="user:create">
          <Button component={Link} to="/users/new" leftSection={<IconUserPlus size={16} />}>
            {t('nav.newUser')}
          </Button>
        </Restricted>
      </Group>

      {/* Toolbar: search grows, the selects stay compact and wrap on narrow screens. */}
      <Group gap="sm" wrap="wrap" align="flex-end">
        <TextInput
          value={search}
          onChange={(event) => changeSearch(event.currentTarget.value)}
          placeholder={t('users.searchPlaceholder')}
          leftSection={<IconSearch size={16} />}
          rightSection={
            search ? (
              <ActionIcon
                variant="subtle"
                color="gray"
                aria-label={t('users.clearSearch')}
                onClick={() => changeSearch('')}
              >
                <IconX size={14} />
              </ActionIcon>
            ) : null
          }
          style={{ flex: 1, minWidth: 220 }}
        />
        <Select
          value={status}
          onChange={changeStatus}
          aria-label={t('users.statusFilter')}
          allowDeselect={false}
          w={150}
          data={[
            { value: 'active', label: t('users.filterActive') },
            { value: 'suspended', label: t('users.filterSuspended') },
            { value: 'all', label: t('users.filterAll') },
          ]}
        />
        <Select
          value={String(pageSize)}
          onChange={changePageSize}
          aria-label={t('users.perPage')}
          allowDeselect={false}
          w={110}
          visibleFrom="sm"
          data={PAGE_SIZE_OPTIONS}
        />
      </Group>

      {error && (
        <Alert color="red" icon={<IconAlertTriangle size={18} />} title={t('users.couldNotLoad')}>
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
          records={records}
          idAccessor="uid"
          totalRecords={total}
          recordsPerPage={pageSize}
          page={page}
          onPageChange={setPage}
          pinLastColumn
          emptyState={
            <Stack align="center" gap="xs" py="xl">
              <ThemeIcon variant="light" color="gray" size={48} radius="xl">
                <IconUsersGroup size={24} />
              </ThemeIcon>
              <Text c="dimmed" fz="sm">
                {debouncedSearch.trim()
                  ? t('users.noResultsFor', { query: debouncedSearch.trim() })
                  : status === 'suspended'
                    ? t('users.noSuspended')
                    : t('users.noUsers')}
              </Text>
              {debouncedSearch.trim() && (
                <Button
                  variant="subtle"
                  size="compact-sm"
                  onClick={() => changeSearch('')}
                  // The library sets pointer-events:none on the empty-state
                  // overlay so it cannot block the table; re-enable it here or
                  // this button is decorative.
                  style={{ pointerEvents: 'auto' }}
                >
                  {t('users.clearSearch')}
                </Button>
              )}
            </Stack>
          }
          rowExpansion={{
            trigger: 'click',
            allowMultiple: false,
            content: ({ record }) => <UserRowDetail user={record} />,
          }}
          // Columns are not sortable: GET /v1/user has no sort parameter, and
          // sorting only the current page would misrepresent the whole set.
          columns={[
            {
              accessor: 'user',
              title: t('users.columnName'),
              noWrap: true,
              render: (user) => (
                <Group gap="sm" wrap="nowrap">
                  <Avatar src={user.picture ?? undefined} radius="xl" size={36} color="initials">
                    {initials(displayNameOf(user))}
                  </Avatar>
                  <div style={{ minWidth: 0 }}>
                    <Text fw={500} truncate>
                      {displayNameOf(user)}
                    </Text>
                    <Group gap={4} wrap="nowrap">
                      <Text c="dimmed" fz="xs" truncate>
                        {user.email ?? t('common.empty')}
                      </Text>
                      {user.email && !user.emailVerified && (
                        <Tooltip label={t('users.unverified')} withArrow>
                          <IconAlertTriangle
                            size={13}
                            color="var(--mantine-color-yellow-6)"
                            style={{ flexShrink: 0 }}
                          />
                        </Tooltip>
                      )}
                    </Group>
                  </div>
                </Group>
              ),
            },
            {
              accessor: 'roles',
              title: t('users.columnRoles'),
              visibleMediaQuery: (theme) => `(min-width: ${theme.breakpoints.sm})`,
              // Only the roles that mean something here; Keycloak's own
              // bookkeeping roles are listed in the expanded row instead.
              render: (user) => {
                const roles = filterAppRoles(user.roles)
                if (roles.length === 0) return <Text c="dimmed">{t('common.empty')}</Text>

                return (
                  <Group gap={4} wrap="wrap">
                    {roles.map((role) => (
                      <Badge
                        key={role}
                        color={ROLE_COLORS[role] ?? 'gray'}
                        variant="light"
                        tt="capitalize"
                      >
                        {role}
                      </Badge>
                    ))}
                  </Group>
                )
              },
            },
            {
              accessor: 'createdAt',
              title: t('users.columnJoined'),
              noWrap: true,
              visibleMediaQuery: (theme) => `(min-width: ${theme.breakpoints.md})`,
              render: (user) =>
                user.createdAt ? dayjs(user.createdAt).format('LL') : t('common.empty'),
            },
            // Redundant while a single status is being filtered — every row
            // would read the same.
            ...(status === 'all'
              ? [
                  {
                    accessor: 'enabled',
                    title: t('users.columnStatus'),
                    noWrap: true,
                    render: (user: AdminUser) => (
                      <Badge color={user.enabled ? 'teal' : 'red'} variant="dot">
                        {user.enabled ? t('users.statusActive') : t('users.statusSuspended')}
                      </Badge>
                    ),
                  },
                ]
              : []),
            {
              accessor: 'actions',
              title: '',
              width: 52,
              textAlign: 'right' as const,
              // The menu always opens; each item says for itself whether it is
              // available and why not. It used to be a single-item menu behind a
              // ternary, which had nowhere to put a second action.
              render: (user: AdminUser) => {
                const isSelf = user.uid === currentSub

                return (
                  // Row expansion triggers on click, so the menu has to
                  // stop the event or opening it would also toggle the row.
                  <div onClick={(event) => event.stopPropagation()}>
                    <Menu position="bottom-end" withinPortal>
                      <Menu.Target>
                        <ActionIcon
                          variant="subtle"
                          color="gray"
                          aria-label={t('users.rowActions', { name: displayNameOf(user) })}
                        >
                          <IconDots size={16} />
                        </ActionIcon>
                      </Menu.Target>
                      <Menu.Dropdown>
                        <Restricted operation="getAuthzUserPermissions">
                          <Menu.Item
                            leftSection={<IconShieldLock size={16} />}
                            onClick={() => void navigate(`/permissions/user/${user.uid}`)}
                          >
                            {t('permissions.managePermissions')}
                          </Menu.Item>
                        </Restricted>
                        {/* Suspending yourself is refused by the API, so that
                            case is blocked here with its own reason rather than
                            left to come back as a 403. */}
                        <Restricted
                          operation="setUserEnabled"
                          disabled={isSelf}
                          reason={isSelf ? t('users.cannotSuspendSelf') : undefined}
                        >
                          {user.enabled ? (
                            <Menu.Item
                              color="red"
                              leftSection={<IconBan size={16} />}
                              onClick={() => confirmSuspend(user)}
                            >
                              {t('users.suspend')}
                            </Menu.Item>
                          ) : (
                            <Menu.Item
                              leftSection={<IconRestore size={16} />}
                              onClick={() => confirmRestore(user)}
                            >
                              {t('users.restore')}
                            </Menu.Item>
                          )}
                        </Restricted>
                      </Menu.Dropdown>
                    </Menu>
                  </div>
                )
              },
            },
          ]}
        />
      </Paper>
    </Stack>
  )
}
