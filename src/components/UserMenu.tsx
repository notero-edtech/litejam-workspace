import { Avatar, Menu, Text, UnstyledButton } from '@mantine/core'
import { IconLogout, IconUsersGroup } from '@tabler/icons-react'
import { useAuth } from 'react-oidc-context'

import { clearActiveSub, initials } from '@/auth/profiles'
import { useTranslation } from 'react-i18next'

export function UserMenu() {
  const { t } = useTranslation()
  const auth = useAuth()
  const profile = auth.user?.profile

  if (!profile) return null

  const displayName = profile.name ?? profile.preferred_username ?? t('nav.accountMenu')

  return (
    <Menu shadow="md" width={220} position="bottom-end">
      <Menu.Target>
        <UnstyledButton aria-label={t('nav.accountMenu')}>
          <Avatar color="indigo" radius="xl" size={34}>
            {initials(displayName)}
          </Avatar>
        </UnstyledButton>
      </Menu.Target>

      <Menu.Dropdown>
        <Menu.Label>
          <Text fz="sm" fw={600} c="var(--mantine-color-text)">
            {displayName}
          </Text>
          {profile.email && (
            <Text fz="xs" c="dimmed">
              {profile.email}
            </Text>
          )}
        </Menu.Label>

        <Menu.Divider />

        {/* Switching needs a real sign-out: while the Keycloak SSO session is
            alive it overrides any login_hint and hands back this same account. */}
        <Menu.Item
          leftSection={<IconUsersGroup size={16} />}
          onClick={() => {
            clearActiveSub()
            void auth.signoutRedirect({
              post_logout_redirect_uri: `${window.location.origin}/login`,
            })
          }}
        >
          {t('nav.switchAccount')}
        </Menu.Item>

        <Menu.Item
          color="red"
          leftSection={<IconLogout size={16} />}
          onClick={() => {
            clearActiveSub()
            void auth.signoutRedirect()
          }}
        >
          {t('nav.signOut')}
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  )
}
