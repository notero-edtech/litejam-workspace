import { Button, Center, Group, Paper, Stack, Text, ThemeIcon, Title } from '@mantine/core'
import { IconArrowLeft, IconLock, IconLogout, IconUsersGroup } from '@tabler/icons-react'
import { useAuth } from 'react-oidc-context'
import { useLocation, useNavigate } from 'react-router'

import { WallpaperBackdrop } from '@/appearance/WallpaperBackdrop'
import { rolesForPath } from '@/auth/access'
import { clearActiveSub } from '@/auth/profiles'
import { useRoles } from '@/auth/useRoles'
import { useTranslation } from 'react-i18next'

interface NoAccessPageProps {
  /** `app` blocks the whole workspace; `page` blocks one route inside it. */
  variant: 'app' | 'page'
}

export function NoAccessPage({ variant }: NoAccessPageProps) {
  const { t } = useTranslation()
  const auth = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { roles } = useRoles()

  const profile = auth.user?.profile
  const who = profile?.name ?? profile?.preferred_username ?? 'This account'
  const required = variant === 'app' ? ['admin', 'creator'] : rolesForPath(pathname)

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
            around the name and role list differs per language. */}
        <Text fz="sm">
          {roles.length > 0
            ? t('access.hasRoles', { name: who, roles: roles.join(', ') })
            : t('access.hasNoRoles', { name: who })}
        </Text>

        <Text fz="sm" c="dimmed">
          {t('access.requires', { roles: required.join(' / ') })}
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
