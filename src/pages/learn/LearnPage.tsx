import { useState } from 'react'
import {
  ActionIcon,
  Alert,
  Badge,
  Group,
  Menu,
  Paper,
  Select,
  Stack,
  Text,
  ThemeIcon,
} from '@mantine/core'
import { IconAlertTriangle, IconDots, IconSchool } from '@tabler/icons-react'
import { DataTable } from 'mantine-datatable'
import dayjs from 'dayjs'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'

import { errorMessage } from '@/api/client'
import { learnTypeLabel, useLearnList, type Learn } from '@/api/learn'
import {
  CreateLearnButton,
  DeleteLearnMenuItem,
  EditLearnMenuItem,
  ManageLearnAttributesButton,
} from '@/pages/learn/actions/LearnActions'
import { ToggleLearnEnabledMenuItem } from '@/pages/learn/actions/ToggleEnabledActions'
import { HiddenBadge } from '@/pages/learn/HiddenBadge'

const PAGE_SIZE_OPTIONS = ['10', '25', '50']

export function LearnPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()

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
        {/* Gated separately: the attribute taxonomy is `restricted` server side
            while creating a Learn is open to any signed-in caller. One shared
            wrapper would have had to be wrong about one of them. */}
        <Group gap="sm" wrap="wrap">
          <ManageLearnAttributesButton />
          <CreateLearnButton onCreated={(created) => void navigate(`/learn/${created.id}`)} />
        </Group>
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
              render: (learn) => (
                <Group gap="xs" wrap="nowrap">
                  <Text fw={500}>{learn.name}</Text>
                  <HiddenBadge isEnable={learn.isEnable} />
                </Group>
              ),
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
              accessor: 'ownerUser.displayName',
              title: t('learn.columnOwner'),
              // Display names are free text, so cap the column and ellipsize
              // rather than let one long name widen the whole table.
              ellipsis: true,
              width: 180,
              visibleMediaQuery: (theme) => `(min-width: ${theme.breakpoints.md})`,
              render: (learn) =>
                learn.ownerUser?.displayName ? (
                  <Text fz="sm">{learn.ownerUser.displayName}</Text>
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
              accessor: 'sectionItemCount',
              title: t('learn.columnItems'),
              noWrap: true,
              visibleMediaQuery: (theme) => `(min-width: ${theme.breakpoints.md})`,
              render: (learn) => <Text fz="sm">{learn.sectionItemCount ?? 0}</Text>,
            },
            {
              accessor: 'updatedAt',
              title: t('learn.columnUpdated'),
              noWrap: true,
              visibleMediaQuery: (theme) => `(min-width: ${theme.breakpoints.lg})`,
              // "5 minutes ago" answers "is this stale?" at a glance, which is
              // what the list is scanned for; the exact stamp stays on hover for
              // when an operator needs to pin down the edit.
              render: (learn) =>
                learn.updatedAt ? (
                  <Text fz="sm" title={dayjs(learn.updatedAt).format('LLL')}>
                    {dayjs(learn.updatedAt).fromNow()}
                  </Text>
                ) : (
                  <Text c="dimmed">{t('common.empty')}</Text>
                ),
            },
            {
              accessor: 'actions',
              title: '',
              width: 52,
              textAlign: 'right' as const,
              render: (learn: Learn) => (
                // Rows navigate on click, so the menu must not bubble.
                <div onClick={(event) => event.stopPropagation()}>
                  {/* The menu always opens; each item says for itself whether
                      it is available and why not. Better than one dead
                      three-dots button, which never told the operator which
                      action they were missing — or that ownership was the
                      reason rather than their account. */}
                  <Menu position="bottom-end" withinPortal>
                    <Menu.Target>
                      <ActionIcon variant="subtle" color="gray" aria-label={learn.name}>
                        <IconDots size={16} />
                      </ActionIcon>
                    </Menu.Target>
                    <Menu.Dropdown>
                      <EditLearnMenuItem learn={learn} />
                      <ToggleLearnEnabledMenuItem learn={learn} />
                      <DeleteLearnMenuItem learn={learn} />
                    </Menu.Dropdown>
                  </Menu>
                </div>
              ),
            },
          ]}
        />
      </Paper>
    </Stack>
  )
}
