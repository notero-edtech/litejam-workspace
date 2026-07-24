import { Group, Paper, Text, ThemeIcon } from '@mantine/core'
import { IconArrowDownRight, IconArrowUpRight, type Icon } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

interface StatCardProps {
  label: string
  value: string
  diff: number
  icon: Icon
  color: string
  /** Optional marker, e.g. flagging the figure as placeholder data. */
  badge?: React.ReactNode
}

export function StatCard({ label, value, diff, icon: Icon, color, badge }: StatCardProps) {
  const { t } = useTranslation()
  const DiffIcon = diff >= 0 ? IconArrowUpRight : IconArrowDownRight

  return (
    <Paper>
      <Group justify="space-between" align="flex-start" wrap="nowrap">
        <div style={{ minWidth: 0 }}>
          <Group gap={6} wrap="nowrap">
            <Text size="xs" c="dimmed" tt="uppercase" fw={700} truncate>
              {label}
            </Text>
            {badge}
          </Group>
          <Text fw={700} fz={28} lh={1.2} mt={6}>
            {value}
          </Text>
        </div>
        <ThemeIcon color={color} variant="light" size={42} radius="md">
          <Icon size={22} />
        </ThemeIcon>
      </Group>
      <Group gap={4} mt="sm">
        <DiffIcon size={16} color={`var(--mantine-color-${diff >= 0 ? 'teal' : 'red'}-6)`} />
        <Text c={diff >= 0 ? 'teal' : 'red'} fw={600} fz="sm">
          {Math.abs(diff)}%
        </Text>
        <Text c="dimmed" fz="sm">
          {t('dashboard.vsLastMonth')}
        </Text>
      </Group>
    </Paper>
  )
}
