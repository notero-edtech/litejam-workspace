import { Button, Group, Paper, Stack, Text, ThemeIcon, Title } from '@mantine/core'
import { IconArrowLeft, IconLock } from '@tabler/icons-react'
import { Trans, useTranslation } from 'react-i18next'
import { useAuth } from 'react-oidc-context'
import { useNavigate } from 'react-router'

interface NoAccessPageProps {
  /** Roles the server reports for this account, shown as context. */
  roles?: readonly string[]
}

/**
 * What one blocked route shows in place of its page.
 *
 * Only ever one page, never the workspace: the app-wide variant of this screen
 * — the one that answered "No access / This workspace is restricted" over the
 * whole viewport, with sign-out as the only way forward — is gone. Every
 * signed-in account may now enter, and the account-level version of that
 * message lives on the authorization page, where it sits next to the manifest
 * that explains it.
 *
 * So this renders inside the app shell, and the way out is the dashboard rather
 * than the door.
 */
export function NoAccessPage({ roles = [] }: NoAccessPageProps) {
  const { t } = useTranslation()
  const auth = useAuth()
  const navigate = useNavigate()

  const profile = auth.user?.profile
  const who = profile?.name ?? profile?.preferred_username ?? 'This account'

  return (
    <Paper maw={440} w="100%" p="xl">
      <Stack gap="md">
        <Group gap="sm">
          <ThemeIcon color="red" variant="light" size={44} radius="md">
            <IconLock size={24} />
          </ThemeIcon>
          <div>
            <Title order={3}>{t('access.noAccess')}</Title>
            <Text c="dimmed" fz="sm">
              {t('access.pageRestricted')}
            </Text>
          </div>
        </Group>

        {/* Built with interpolation rather than concatenation: word order
            around the name and role list differs per language. `Trans`, not
            `t`, because the strings wrap the name in <0> to bold it — under
            plain `t` those tags reach the screen as literal text. */}
        <Text fz="sm">
          <Trans
            i18nKey={roles.length > 0 ? 'access.hasRoles' : 'access.hasNoRoles'}
            values={{ name: who, roles: roles.join(', ') }}
            components={[<Text key="name" span fw={600} />]}
          />
        </Text>

        <Text fz="sm" c="dimmed">
          {t('authz.reason.forbidden')}
        </Text>

        <Group justify="flex-end" mt="xs">
          <Button
            variant="default"
            leftSection={<IconArrowLeft size={16} />}
            onClick={() => void navigate('/')}
          >
            {t('access.backToDashboard')}
          </Button>
        </Group>
      </Stack>
    </Paper>
  )
}
