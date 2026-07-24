import { Badge, Group, List, Paper, SegmentedControl, Stack, Text, Title } from '@mantine/core'
import { IconPointFilled } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

import { LANGUAGES, setLanguage, type LanguageCode } from '@/i18n'

export function GeneralPage() {
  const { t, i18n } = useTranslation()

  return (
    <Stack gap="xl" maw={780}>
      <div>
        <Title order={2}>{t('settings.general.title')}</Title>
        <Text c="dimmed" fz="sm">
          {t('settings.general.subtitle')}
        </Text>
      </div>

      <div>
        <Text fw={600} mb={4}>
          {t('settings.general.language')}
        </Text>
        <Text c="dimmed" fz="sm" mb="sm">
          {t('settings.general.languageHint')}
        </Text>
        <SegmentedControl
          value={i18n.resolvedLanguage ?? 'en'}
          onChange={(value) => setLanguage(value as LanguageCode)}
          data={LANGUAGES.map((language) => ({ value: language.code, label: language.label }))}
        />
      </div>

      <div>
        <Group gap="sm" mb="sm">
          <Text fw={600}>{t('settings.general.planned')}</Text>
          <Badge variant="light" color="gray">
            {t('common.comingSoon')}
          </Badge>
        </Group>
        <Paper>
          <List
            spacing={4}
            fz="sm"
            c="dimmed"
            icon={<IconPointFilled size={12} style={{ display: 'block' }} />}
          >
            <List.Item>{t('settings.general.item1')}</List.Item>
            <List.Item>{t('settings.general.item2')}</List.Item>
            <List.Item>{t('settings.general.item3')}</List.Item>
          </List>
        </Paper>
      </div>
    </Stack>
  )
}
