import { useState } from 'react'
import {
  ActionIcon,
  Alert,
  Avatar,
  Badge,
  Box,
  Button,
  Center,
  Divider,
  Group,
  Paper,
  Stack,
  Text,
  Title,
  Tooltip,
  UnstyledButton,
} from '@mantine/core'
import { modals } from '@mantine/modals'
import { IconAlertTriangle, IconBolt, IconLock, IconPlus, IconX } from '@tabler/icons-react'
import { useAuth } from 'react-oidc-context'
import { Navigate, useLocation } from 'react-router'

import { WallpaperBackdrop } from '@/appearance/WallpaperBackdrop'
import { ColorSchemeToggle } from '@/components/ColorSchemeToggle'
import { RETURN_TO_KEY } from '@/auth/userManager'
import {
  forgetProfile,
  getActiveSub,
  initials,
  loadProfiles,
  INTENDED_SUB_KEY,
  type SavedProfile,
} from '@/auth/profiles'

import classes from './LoginPage.module.css'
import { useTranslation } from 'react-i18next'

interface LocationState {
  from?: { pathname?: string }
}

export function LoginPage() {
  const { t } = useTranslation()
  const auth = useAuth()
  const location = useLocation()
  const [profiles, setProfiles] = useState<SavedProfile[]>(loadProfiles)
  const activeSub = getActiveSub()

  if (auth.isAuthenticated) {
    return <Navigate to="/" replace />
  }

  const rememberReturnTo = () => {
    const from = (location.state as LocationState | null)?.from?.pathname
    if (from && from !== '/') {
      sessionStorage.setItem(RETURN_TO_KEY, from)
    }
  }

  /**
   * Keycloak ignores `login_hint` when an SSO session is already live, so only
   * take the silent path for the account that owns that session. Any other
   * profile needs `prompt=login` to actually reach Keycloak's form.
   */
  const signInAs = (profile: SavedProfile) => {
    rememberReturnTo()
    sessionStorage.setItem(INTENDED_SUB_KEY, profile.sub)

    void auth.signinRedirect({
      login_hint: profile.username || undefined,
      ...(profile.sub === activeSub ? {} : { prompt: 'login' }),
    })
  }

  const signInFresh = () => {
    rememberReturnTo()
    sessionStorage.removeItem(INTENDED_SUB_KEY)
    void auth.signinRedirect(profiles.length > 0 ? { prompt: 'login' } : {})
  }

  const confirmForget = (profile: SavedProfile) =>
    modals.openConfirmModal({
      title: t('login.removeTitle'),
      children: (
        <Text size="sm">{t('login.removeBody', { name: profile.name })}</Text>
      ),
      labels: { confirm: t('login.remove'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: () => {
        forgetProfile(profile.sub)
        setProfiles(loadProfiles())
      },
    })

  const busy = auth.activeNavigator === 'signinRedirect' || auth.isLoading

  return (
    <Center mih="100vh" p="md">
      <WallpaperBackdrop />

      <Box pos="absolute" top={16} right={16}>
        <ColorSchemeToggle />
      </Box>

      <Paper maw={400} w="100%" p="xl">
        <Stack gap="lg">
          <Group gap="xs">
            <IconBolt size={26} color="var(--mantine-primary-color-filled)" />
            <Title order={3}>litejam</Title>
          </Group>

          <Text c="dimmed" fz="sm">
            {profiles.length > 0
              ? t('login.choosePrompt')
              : t('login.signInPrompt')}
          </Text>

          {auth.error && (
            <Alert color="red" icon={<IconAlertTriangle size={18} />} title={t('login.signInFailed')}>
              <Text fz="sm">{auth.error.message}</Text>
            </Alert>
          )}

          {profiles.length > 0 ? (
            <>
              <Stack gap={0}>
                {profiles.map((profile, index) => (
                  <Box key={profile.sub} className={classes.rowWrap}>
                    {index > 0 && <Divider />}
                    <Group gap={0} wrap="nowrap" align="center">
                      <UnstyledButton
                        className={classes.row}
                        onClick={() => signInAs(profile)}
                        disabled={busy}
                        style={{ flex: 1, minWidth: 0 }}
                      >
                        <Group gap="sm" wrap="nowrap">
                          <Avatar radius="xl" size={40} color="var(--mantine-primary-color-filled)">
                            {initials(profile.name)}
                          </Avatar>
                          <div style={{ minWidth: 0 }}>
                            <Group gap={6} wrap="nowrap">
                              <Text fw={500} truncate>
                                {profile.name}
                              </Text>
                              {profile.sub === activeSub && (
                                <Badge size="xs" variant="light" style={{ flexShrink: 0 }}>
                                  {t('login.signedIn')}
                                </Badge>
                              )}
                              {/* Amber, not red, and "limited" rather than "no
                                  access": an account with no roles signs in and
                                  gets into the workspace like any other — it
                                  just finds most pages closed one at a time. */}
                              {profile.status === 'denied' && (
                                <Tooltip
                                  label={t('login.limitedTooltip')}
                                  withArrow
                                  multiline
                                  w={240}
                                >
                                  <Badge
                                    size="xs"
                                    color="yellow"
                                    variant="light"
                                    style={{ flexShrink: 0 }}
                                  >
                                    {t('login.limitedBadge')}
                                  </Badge>
                                </Tooltip>
                              )}
                            </Group>
                            {profile.username && (
                              <Text c="dimmed" fz="xs" truncate>
                                @{profile.username}
                              </Text>
                            )}
                          </div>
                        </Group>
                      </UnstyledButton>

                      <ActionIcon
                        className={classes.remove}
                        variant="subtle"
                        color="gray"
                        aria-label={t('login.removeLabel', { name: profile.name })}
                        onClick={() => confirmForget(profile)}
                      >
                        <IconX size={16} />
                      </ActionIcon>
                    </Group>
                  </Box>
                ))}
              </Stack>

              <Button
                fullWidth
                variant="default"
                leftSection={<IconPlus size={16} />}
                loading={busy}
                onClick={signInFresh}
              >
                {t('login.useAnotherAccount')}
              </Button>
            </>
          ) : (
            <Button
              fullWidth
              size="md"
              leftSection={<IconLock size={18} />}
              loading={busy}
              onClick={signInFresh}
            >
              {t('login.signInWithKeycloak')}
            </Button>
          )}
        </Stack>
      </Paper>
    </Center>
  )
}
