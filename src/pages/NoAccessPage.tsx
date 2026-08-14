import { Button, Center, Group, Paper, Stack, Text, ThemeIcon, Title } from '@mantine/core'
import { IconArrowLeft, IconLock, IconLogout, IconUsersGroup } from '@tabler/icons-react'
import { useAuth } from 'react-oidc-context'
import { useNavigate } from 'react-router'

import { WallpaperBackdrop } from '@/appearance/WallpaperBackdrop'
import { clearActiveSub } from '@/auth/profiles'
import { Trans, useTranslation } from 'react-i18next'

interface NoAccessPageProps {
  /** `app` blocks the whole workspace; `page` blocks one route inside it. */
  variant: 'app' | 'page'
  /**
   * Roles the server reports for this account, shown as context. Passed in
   * rather than read from `useAuthz()` because the app-level variant renders
   * *outside* the provider — it is what the gate shows when it decides the
   * account may not enter at all.
   */
  roles?: readonly string[]
}

export function NoAccessPage({ variant, roles = [] }: NoAccessPageProps) {
  const { t } = useTranslation()
  const auth = useAuth()
  const navigate = useNavigate()

  const profile = auth.user?.profile
  const who = profile?.name ?? profile?.preferred_username ?? 'This account'

  const switchAccount = () => {
    clearActiveSub()
    void auth.signoutRedirect({ post_logout_redirect_uri: `${window.location.origin}/login` })
  }

  const signOut = () => {
    clearActiveSub()
    void auth.signoutRedirect()
  }

  const body = (
    <Paper maw={440} w="100%" p="xl">
      <Stack gap="md">
        <Group gap="sm">
          <ThemeIcon color="red" variant="light" size={44} radius="md">
            <IconLock size={24} />
          </ThemeIcon>
          <div>
            <Title order={3}>{t('access.noAccess')}</Title>
            <Text c="dimmed" fz="sm">
              {variant === 'app' ? t('access.workspaceRestricted') : t('access.pageRestricted')}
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

        {variant === 'page' ? (
          <Group justify="flex-end" mt="xs">
            <Button
              variant="default"
              leftSection={<IconArrowLeft size={16} />}
              onClick={() => void navigate('/')}
            >
              {t('access.backToDashboard')}
            </Button>
          </Group>
        ) : (
          <Group justify="flex-end" mt="xs">
            <Button
              variant="default"
              leftSection={<IconUsersGroup size={16} />}
              onClick={switchAccount}
            >
              {t('nav.switchAccount')}
            </Button>
            <Button color="red" leftSection={<IconLogout size={16} />} onClick={signOut}>
              {t('nav.signOut')}
            </Button>
          </Group>
        )}
      </Stack>
    </Paper>
  )

  // A blocked page still sits inside the app shell, so only the app-level
  // variant takes over the whole viewport.
  if (variant === 'page') {
    return body
  }

  return (
    <Center mih="100vh" p="md">
      <WallpaperBackdrop />
      {body}
    </Center>
  )
}
