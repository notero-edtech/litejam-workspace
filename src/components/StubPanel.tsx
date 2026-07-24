import { Badge, Group, List, Paper, Stack, Text, ThemeIcon, Title } from '@mantine/core'
import { IconPointFilled, type Icon } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

interface StubPanelProps {
  icon: Icon
  /** i18n keys, resolved here so callers stay declarative. */
  titleKey: string
  descriptionKey: string
  /** What this panel is expected to hold once it is built. */
  itemKeys: string[]
}

/** Placeholder for a settings category that has not been built yet. */
export function StubPanel({ icon: Icon, titleKey, descriptionKey, itemKeys }: StubPanelProps) {
  const { t } = useTranslation()

  return (
    <Stack gap="xl" maw={780}>
      <Group justify="space-between" align="flex-start" wrap="nowrap">
        <div>
          <Title order={2}>{t(titleKey)}</Title>
          <Text c="dimmed" fz="sm">
            {t(descriptionKey)}
          </Text>
        </div>
        <Badge variant="light" color="gray" style={{ flexShrink: 0 }}>
          {t('common.comingSoon')}
        </Badge>
      </Group>

      <Paper>
        <Group align="flex-start" gap="md" wrap="nowrap">
          <ThemeIcon size={44} radius="md" variant="light" color="gray">
            <Icon size={24} />
          </ThemeIcon>
          <div>
            <Text fw={600} mb={4}>
              {t('settings.stubHeading')}
            </Text>
            <Text c="dimmed" fz="sm" mb="sm">
              {t('settings.stubIntro')}
            </Text>
            <List
              spacing={4}
              fz="sm"
              c="dimmed"
              icon={<IconPointFilled size={12} style={{ display: 'block' }} />}
            >
              {itemKeys.map((key) => (
                <List.Item key={key}>{t(key)}</List.Item>
              ))}
            </List>
          </div>
        </Group>
      </Paper>
    </Stack>
  )
}
