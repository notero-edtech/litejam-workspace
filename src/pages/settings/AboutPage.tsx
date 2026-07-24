import { Anchor, Code, Group, Paper, Stack, Table, Text, ThemeIcon, Title } from '@mantine/core'
import { IconBolt, IconExternalLink } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

const info = __APP_INFO__

const KEYCLOAK_ISSUER = `${import.meta.env.VITE_KEYCLOAK_URL}/realms/${import.meta.env.VITE_KEYCLOAK_REALM}`

export function AboutPage() {
  const { t, i18n } = useTranslation()

  const rows: [string, React.ReactNode][] = [
    [t('settings.about.version'), <Code key="v">{info.version}</Code>],
    [t('settings.about.built'), new Date(info.buildTime).toLocaleString(i18n.resolvedLanguage)],
    ['React', info.deps.react],
    ['Mantine', info.deps.mantine],
    ['React Router', info.deps.reactRouter],
    ['Vite', info.deps.vite],
    [t('settings.about.authRealm'), <Code key="r">{KEYCLOAK_ISSUER}</Code>],
    [t('settings.about.authClient'), <Code key="c">{import.meta.env.VITE_KEYCLOAK_CLIENT_ID}</Code>],
  ]

  return (
    <Stack gap="xl" maw={780}>
      <div>
        <Title order={2}>{t('settings.about.title')}</Title>
        <Text c="dimmed" fz="sm">
          {t('settings.about.subtitle')}
        </Text>
      </div>

      <Paper>
        <Group gap="sm" mb="lg">
          <ThemeIcon size={44} radius="md" variant="light">
            <IconBolt size={24} />
          </ThemeIcon>
          <div>
            <Text fw={700} fz="lg" lh={1.2}>
              {info.name}
            </Text>
            <Text c="dimmed" fz="sm">
              {t('settings.about.adminWorkspace')}
            </Text>
          </div>
        </Group>

        <Table withRowBorders={false} verticalSpacing={6}>
          <Table.Tbody>
            {rows.map(([label, value]) => (
              <Table.Tr key={label}>
                <Table.Td w={140} c="dimmed" fz="sm">
                  {label}
                </Table.Td>
                <Table.Td fz="sm" style={{ wordBreak: 'break-all' }}>
                  {value}
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Paper>

      <Paper>
        <Text fw={600} mb={4}>
          {t('settings.about.wallpaperCredits')}
        </Text>
        <Text c="dimmed" fz="sm" mb="sm">
          {t('settings.about.wallpaperCreditsBody')}
        </Text>
        <Anchor href="/wallpapers/ATTRIBUTION.md" target="_blank" fz="sm">
          <Group gap={4} component="span">
            {t('settings.about.viewAttribution')}
            <IconExternalLink size={14} />
          </Group>
        </Anchor>
      </Paper>
    </Stack>
  )
}
