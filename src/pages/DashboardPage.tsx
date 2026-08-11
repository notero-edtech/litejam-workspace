import { useState } from 'react'
import { Badge, Grid, Group, Paper, SimpleGrid, Stack, Text, ThemeIcon, Title } from '@mantine/core'
import { AreaChart, DonutChart } from '@mantine/charts'
import { DatePickerInput } from '@mantine/dates'
import type { DatesRangeValue } from '@mantine/dates'
import { IconCoin, IconEye, IconLock, IconUserPlus, IconUsers } from '@tabler/icons-react'

import { StatCard } from '@/components/StatCard'
import { useUsers } from '@/api/users'
import { useAuthz } from '@/auth/authz/useAuthz'
import { useTranslation } from 'react-i18next'

/**
 * Placeholder figures. There is no analytics endpoint in the API yet, so every
 * card and chart fed by this is labelled "Sample data" in the UI — only the
 * user counts below come from a real request.
 */
const SAMPLE_REVENUE = [
  { month: 'Jan', revenue: 4200, expenses: 2400 },
  { month: 'Feb', revenue: 3900, expenses: 2210 },
  { month: 'Mar', revenue: 5100, expenses: 2290 },
  { month: 'Apr', revenue: 4780, expenses: 3000 },
  { month: 'May', revenue: 6390, expenses: 3181 },
  { month: 'Jun', revenue: 7490, expenses: 3500 },
  { month: 'Jul', revenue: 8120, expenses: 3720 },
]

function SampleBadge() {
  const { t } = useTranslation()
  return (
    <Badge color="gray" variant="light" size="xs" style={{ flexShrink: 0 }}>
      {t('dashboard.sampleData')}
    </Badge>
  )
}

const ROLE_SLICE_COLORS = ['indigo.6', 'teal.6', 'yellow.6', 'grape.6', 'orange.6']

/**
 * Stands in for a users widget when the role can't read users (admin-only server
 * side). Keeps the slot in the grid so the layout doesn't reflow, and explains
 * the gap rather than leaving a silent hole. `h="100%"` matches the sibling
 * card/panel height.
 */
function LockedPanel({ label }: { label: string }) {
  const { t } = useTranslation()
  return (
    <Paper h="100%">
      <Group justify="space-between" align="flex-start" wrap="nowrap" mb="md">
        <Text size="xs" c="dimmed" tt="uppercase" fw={700} truncate>
          {label}
        </Text>
        <ThemeIcon color="gray" variant="light" size={42} radius="md">
          <IconLock size={22} />
        </ThemeIcon>
      </Group>
      <Text fw={600} fz="sm">
        {t('access.adminOnly')}
      </Text>
      <Text c="dimmed" fz="sm" mt={4}>
        {t('authz.reason.forbidden')}
      </Text>
    </Paper>
  )
}

export function DashboardPage() {
  const { t, i18n } = useTranslation()
  const [range, setRange] = useState<DatesRangeValue>(['2026-01-01', '2026-07-31'])

  // GET /v1/user is `restricted` server side, so a caller without the grant
  // must not even issue the request. The manifest has already resolved by the
  // time this renders, so the answer is correct on the first pass.
  const { can } = useAuthz()
  const canReadUsers = can('listUsers')

  const { data } = useUsers({ page: 1, limit: 100 }, { enabled: canReadUsers })
  const users = data?.items ?? []

  const roleBreakdown = Object.entries(
    users.reduce<Record<string, number>>((acc, user) => {
      for (const role of user.roles) acc[role] = (acc[role] ?? 0) + 1
      return acc
    }, {}),
  )
    .sort((a, b) => b[1] - a[1])
    .map(([name, value], index) => ({
      name,
      value,
      color: ROLE_SLICE_COLORS[index % ROLE_SLICE_COLORS.length],
    }))

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-end" wrap="wrap">
        <div>
          <Title order={2}>{t('dashboard.title')}</Title>
          <Text c="dimmed" fz="sm">
            {t('dashboard.subtitle')}
          </Text>
        </div>
        <Stack gap={4} align="flex-end">
          <SampleBadge />
          <DatePickerInput
            type="range"
            value={range}
            onChange={setRange}
            label={t('dashboard.period')}
            placeholder={t('dashboard.periodPlaceholder')}
            w={260}
            description={t('dashboard.periodNotWired')}
          />
        </Stack>
      </Group>

      <SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }}>
        <StatCard
          label={t('dashboard.revenue')}
          value="$40.0k"
          diff={12.4}
          icon={IconCoin}
          color="indigo"
          badge={<SampleBadge />}
        />
        {canReadUsers ? (
          <StatCard
            label={t('dashboard.users')}
            value={String(data?.total ?? 0)}
            diff={4.8}
            icon={IconUsers}
            color="teal"
          />
        ) : (
          <LockedPanel label={t('dashboard.users')} />
        )}
        <StatCard
          label={t('dashboard.newSignups')}
          value="38"
          diff={-2.1}
          icon={IconUserPlus}
          color="grape"
          badge={<SampleBadge />}
        />
        <StatCard
          label={t('dashboard.pageViews')}
          value="128.9k"
          diff={7.6}
          icon={IconEye}
          color="orange"
          badge={<SampleBadge />}
        />
      </SimpleGrid>

      <Grid>
        <Grid.Col span={{ base: 12, lg: 8 }}>
          <Paper h="100%">
            <Group justify="space-between" mb="md" wrap="nowrap">
              <Text fw={600}>{t('dashboard.revenueVsExpenses')}</Text>
              <SampleBadge />
            </Group>
            <AreaChart
              h={300}
              data={SAMPLE_REVENUE}
              dataKey="month"
              withLegend
              curveType="natural"
              valueFormatter={(value) => `$${value.toLocaleString(i18n.resolvedLanguage)}`}
              series={[
                { name: 'revenue', label: t('dashboard.revenueSeries'), color: 'indigo.6' },
                { name: 'expenses', label: t('dashboard.expensesSeries'), color: 'teal.6' },
              ]}
            />
          </Paper>
        </Grid.Col>

        <Grid.Col span={{ base: 12, lg: 4 }}>
          {canReadUsers ? (
            <Paper h="100%">
              <Text fw={600} mb="md">
                {t('dashboard.usersByRole')}
              </Text>
              <Group justify="center">
                {roleBreakdown.length > 0 ? (
                  <DonutChart
                    data={roleBreakdown}
                    size={220}
                    thickness={28}
                    withLabels
                    withLabelsLine
                    paddingAngle={2}
                  />
                ) : (
                  <Text c="dimmed" fz="sm" py="xl">
                    {t('dashboard.noRoleData')}
                  </Text>
                )}
              </Group>
            </Paper>
          ) : (
            <LockedPanel label={t('dashboard.usersByRole')} />
          )}
        </Grid.Col>
      </Grid>
    </Stack>
  )
}
