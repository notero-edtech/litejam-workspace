import { useState } from 'react'
import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Group,
  Menu,
  Paper,
  Select,
  Stack,
  Text,
  ThemeIcon,
} from '@mantine/core'
import { modals } from '@mantine/modals'
import {
  IconAlertTriangle,
  IconDots,
  IconPencil,
  IconPlus,
  IconSchool,
  IconTrash,
} from '@tabler/icons-react'
import { DataTable } from 'mantine-datatable'
import dayjs from 'dayjs'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'

import { errorMessage } from '@/api/client'
import { learnTypeLabel, useLearnList, type Learn } from '@/api/learn'
import { Restricted } from '@/auth/Restricted'
import { useRoles } from '@/auth/useRoles'
import { DeleteLearnModal } from '@/pages/learn/DeleteLearnModal'
import { LearnFormModal } from '@/pages/learn/LearnFormModal'

const PAGE_SIZE_OPTIONS = ['10', '25', '50']

export function LearnPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { can } = useRoles()
  const canManage = can('learn:manage')

  // The list endpoint is server-paginated (page/limit) and has no `q`, so there
  // is no search box yet — see the note in src/api/learn.ts.
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const { data, isFetching, error } = useLearnList({ page, limit: pageSize })
  const records = data?.items ?? []
  const total = data?.total ?? 0

  const changePageSize = (value: string | null) => {
    setPageSize(Number(value) || 10)
    setPage(1)
  }

  const openCreate = () =>
    modals.open({
      title: t('learn.new'),
      children: <LearnFormModal onCreated={(created) => void navigate(`/learn/${created.id}`)} />,
    })

  const openEdit = (learn: Learn) =>
    modals.open({
      title: t('learn.editTitle'),
      children: <LearnFormModal learn={learn} />,
    })

  const openDelete = (learn: Learn) =>
    modals.open({
      title: t('learn.deleteTitle', { name: learn.name }),
      children: <DeleteLearnModal learn={learn} />,
    })

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-end" wrap="wrap">
        <div>
          <Text fz={26} fw={600} lh={1.2}>
            {t('learn.title')}
          </Text>
          <Text c="dimmed" fz="sm">
            {t('learn.subtitle')}
          </Text>
        </div>
        <Restricted feature="learn:manage">
          <Button leftSection={<IconPlus size={16} />} onClick={openCreate}>
            {t('learn.new')}
          </Button>
        </Restricted>
      </Group>

      <Group gap="sm" wrap="wrap" justify="flex-end">
        <Select
          value={String(pageSize)}
          onChange={changePageSize}
          aria-label={t('learn.perPage')}
          allowDeselect={false}
          w={110}
          visibleFrom="sm"
          data={PAGE_SIZE_OPTIONS}
        />
      </Group>

      {error && (
        <Alert color="red" icon={<IconAlertTriangle size={18} />} title={t('learn.couldNotLoad')}>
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
          totalRecords={total}
          recordsPerPage={pageSize}
          page={page}
          onPageChange={setPage}
          pinLastColumn
          onRowClick={({ record }) => void navigate(`/learn/${record.id}`)}
          emptyState={
            <Stack align="center" gap="xs" py="xl">
              <ThemeIcon variant="light" color="gray" size={48} radius="xl">
                <IconSchool size={24} />
              </ThemeIcon>
              <Text c="dimmed" fz="sm">
                {t('learn.noLearn')}
              </Text>
            </Stack>
          }
          columns={[
            {
              accessor: 'name',
              title: t('learn.columnName'),
              noWrap: true,
              render: (learn) => <Text fw={500}>{learn.name}</Text>,
            },
            {
              accessor: 'type',
              title: t('learn.columnType'),
              noWrap: true,
              render: (learn) => (
                <Badge variant="light" color={learn.type === 'BOOK' ? 'grape' : 'indigo'}>
                  {learnTypeLabel(learn.type, t)}
                </Badge>
              ),
            },
            {
              accessor: 'difficulty',
              title: t('learn.columnDifficulty'),
              noWrap: true,
              visibleMediaQuery: (theme) => `(min-width: ${theme.breakpoints.sm})`,
              render: (learn) =>
                learn.difficulty ? (
                  <Text fz="sm" tt="capitalize">
                    {learn.difficulty}
                  </Text>
                ) : (
                  <Text c="dimmed">{t('common.empty')}</Text>
                ),
            },
            {
              accessor: 'isPremium',
              title: t('learn.columnPremium'),
              noWrap: true,
              visibleMediaQuery: (theme) => `(min-width: ${theme.breakpoints.md})`,
              render: (learn) =>
                learn.isPremium ? (
                  <Badge variant="light" color="yellow">
                    {t('learn.premium')}
                  </Badge>
                ) : (
                  <Text c="dimmed">{t('common.empty')}</Text>
                ),
            },
            {
              accessor: 'sectionCount',
              title: t('learn.columnSections'),
              noWrap: true,
              visibleMediaQuery: (theme) => `(min-width: ${theme.breakpoints.md})`,
              render: (learn) => <Text fz="sm">{learn.sectionCount ?? 0}</Text>,
            },
            {
              accessor: 'createdAt',
              title: t('learn.columnCreated'),
              noWrap: true,
              visibleMediaQuery: (theme) => `(min-width: ${theme.breakpoints.lg})`,
              render: (learn) =>
                learn.createdAt ? dayjs(learn.createdAt).format('LL') : t('common.empty'),
            },
            {
              accessor: 'actions',
              title: '',
              width: 52,
              textAlign: 'right' as const,
              render: (learn: Learn) => (
                // Rows navigate on click, so the menu must not bubble.
                <div onClick={(event) => event.stopPropagation()}>
                  {canManage ? (
                    <Menu position="bottom-end" withinPortal>
                      <Menu.Target>
                        <ActionIcon variant="subtle" color="gray" aria-label={learn.name}>
                          <IconDots size={16} />
                        </ActionIcon>
                      </Menu.Target>
                      <Menu.Dropdown>
                        <Menu.Item
                          leftSection={<IconPencil size={16} />}
                          onClick={() => openEdit(learn)}
                        >
                          {t('learn.edit')}
                        </Menu.Item>
                        <Menu.Item
                          color="red"
                          leftSection={<IconTrash size={16} />}
                          onClick={() => openDelete(learn)}
                        >
                          {t('learn.delete')}
                        </Menu.Item>
                      </Menu.Dropdown>
                    </Menu>
                  ) : (
                    <Restricted feature="learn:manage">
                      <ActionIcon variant="subtle" color="gray" aria-label={learn.name}>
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
