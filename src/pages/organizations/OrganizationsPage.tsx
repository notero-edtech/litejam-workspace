import { useMemo, useState } from 'react'
import {
  ActionIcon,
  Alert,
  Button,
  Group,
  Menu,
  Paper,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
} from '@mantine/core'
import { modals } from '@mantine/modals'
import {
  IconAlertTriangle,
  IconBuilding,
  IconDots,
  IconPencil,
  IconPlus,
  IconSearch,
  IconTrash,
  IconX,
} from '@tabler/icons-react'
import { DataTable } from 'mantine-datatable'
import dayjs from 'dayjs'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'

import { errorMessage } from '@/api/client'
import { useOrganizations, type Organization } from '@/api/organizations'
import { Restricted } from '@/auth/Restricted'
import { useRoles } from '@/auth/useRoles'
import { DeleteOrganizationModal } from '@/pages/organizations/DeleteOrganizationModal'
import { OrganizationFormModal } from '@/pages/organizations/OrganizationFormModal'

const PAGE_SIZE = 10

export function OrganizationsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { can } = useRoles()
  const canManage = can('org:manage')

  const { data: organizations = [], isFetching, error } = useOrganizations()

  const [filter, setFilter] = useState('')
  const [page, setPage] = useState(1)

  // The list endpoint returns everything at once with no `q`, so filtering and
  // paging both happen here.
  const filtered = useMemo(() => {
    const term = filter.trim().toLowerCase()
    if (!term) return organizations
    return organizations.filter((org) =>
      `${org.name} ${org.description ?? ''}`.toLowerCase().includes(term),
    )
  }, [organizations, filter])

  const lastPage = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, lastPage)
  const records = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  const changeFilter = (value: string) => {
    setFilter(value)
    setPage(1)
  }

  const openCreate = () =>
    modals.open({
      title: t('organizations.new'),
      children: (
        <OrganizationFormModal onCreated={(created) => void navigate(`/organizations/${created.id}`)} />
      ),
    })

  const openEdit = (organization: Organization) =>
    modals.open({
      title: t('organizations.editTitle'),
      children: <OrganizationFormModal organization={organization} />,
    })

  const openDelete = (organization: Organization) =>
    modals.open({
      title: t('organizations.deleteTitle', { name: organization.name }),
      children: <DeleteOrganizationModal organization={organization} />,
    })

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-end" wrap="wrap">
        <div>
          <Text fz={26} fw={600} lh={1.2}>
            {t('organizations.title')}
          </Text>
          <Text c="dimmed" fz="sm">
            {t('organizations.subtitle')}
          </Text>
        </div>
        <Restricted feature="org:manage">
          <Button leftSection={<IconPlus size={16} />} onClick={openCreate}>
            {t('organizations.new')}
          </Button>
        </Restricted>
      </Group>

      <Group gap="sm" wrap="wrap">
        <TextInput
          value={filter}
          onChange={(event) => changeFilter(event.currentTarget.value)}
          placeholder={t('organizations.filterPlaceholder')}
          leftSection={<IconSearch size={16} />}
          rightSection={
            filter ? (
              <ActionIcon
                variant="subtle"
                color="gray"
                aria-label={t('organizations.clearFilter')}
                onClick={() => changeFilter('')}
              >
                <IconX size={14} />
              </ActionIcon>
            ) : null
          }
          style={{ flex: 1, minWidth: 220 }}
        />
      </Group>

      {error && (
        <Alert
          color="red"
          icon={<IconAlertTriangle size={18} />}
          title={t('organizations.couldNotLoad')}
        >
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
          idAccessor="id"
          totalRecords={filtered.length}
          recordsPerPage={PAGE_SIZE}
          page={currentPage}
          onPageChange={setPage}
          pinLastColumn
          onRowClick={({ record }) => void navigate(`/organizations/${record.id}`)}
          emptyState={
            <Stack align="center" gap="xs" py="xl">
              <ThemeIcon variant="light" color="gray" size={48} radius="xl">
                <IconBuilding size={24} />
              </ThemeIcon>
              <Text c="dimmed" fz="sm">
                {filter.trim()
                  ? t('organizations.noResultsFor', { query: filter.trim() })
                  : t('organizations.noOrganizations')}
              </Text>
              {filter.trim() && (
                <Button
                  variant="subtle"
                  size="compact-sm"
                  onClick={() => changeFilter('')}
                  // The empty-state overlay is pointer-events:none so it cannot
                  // block the table; re-enable it or this button does nothing.
                  style={{ pointerEvents: 'auto' }}
                >
                  {t('organizations.clearFilter')}
                </Button>
              )}
            </Stack>
          }
          columns={[
            {
              accessor: 'name',
              title: t('organizations.columnName'),
              noWrap: true,
              render: (org) => <Text fw={500}>{org.name}</Text>,
            },
            {
              accessor: 'description',
              title: t('organizations.columnDescription'),
              ellipsis: true,
              visibleMediaQuery: (theme) => `(min-width: ${theme.breakpoints.sm})`,
              render: (org) =>
                org.description ? (
                  <Text fz="sm">{org.description}</Text>
                ) : (
                  <Text c="dimmed">{t('common.empty')}</Text>
                ),
            },
            {
              accessor: 'createdAt',
              title: t('organizations.columnCreated'),
              noWrap: true,
              visibleMediaQuery: (theme) => `(min-width: ${theme.breakpoints.md})`,
              render: (org) => (org.createdAt ? dayjs(org.createdAt).format('LL') : t('common.empty')),
            },
            {
              accessor: 'actions',
              title: '',
              width: 52,
              textAlign: 'right' as const,
              // The column stays for every role; without org:manage the trigger
              // is shown disabled with a reason instead of the column vanishing.
              render: (org: Organization) => (
                // Rows navigate on click, so the menu must not bubble.
                <div onClick={(event) => event.stopPropagation()}>
                  {canManage ? (
                    <Menu position="bottom-end" withinPortal>
                      <Menu.Target>
                        <ActionIcon variant="subtle" color="gray" aria-label={org.name}>
                          <IconDots size={16} />
                        </ActionIcon>
                      </Menu.Target>
                      <Menu.Dropdown>
                        <Menu.Item
                          leftSection={<IconPencil size={16} />}
                          onClick={() => openEdit(org)}
                        >
                          {t('organizations.edit')}
                        </Menu.Item>
                        <Menu.Item
                          color="red"
                          leftSection={<IconTrash size={16} />}
                          onClick={() => openDelete(org)}
                        >
                          {t('organizations.delete')}
                        </Menu.Item>
                      </Menu.Dropdown>
                    </Menu>
                  ) : (
                    <Restricted feature="org:manage">
                      <ActionIcon variant="subtle" color="gray" aria-label={org.name}>
                        <IconDots size={16} />
                      </ActionIcon>
                    </Restricted>
                  )}
                </div>
              ),
            },
          ]}
        />
      </Paper>
    </Stack>
  )
}
