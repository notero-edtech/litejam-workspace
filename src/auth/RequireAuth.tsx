import { useEffect } from 'react'
import { Alert, Button, Center, Loader, Stack, Text } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconAlertTriangle } from '@tabler/icons-react'
import { useAuth } from 'react-oidc-context'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router'

import { MISMATCH_KEY, type SigninMismatch } from '@/auth/profiles'
import { RETURN_TO_KEY } from '@/auth/userManager'
import { useRoles } from '@/auth/useRoles'
import { NoAccessPage } from '@/pages/NoAccessPage'
import { useTranslation } from 'react-i18next'

export function RequireAuth() {
  const { t } = useTranslation()
  const auth = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const { hasAppAccess } = useRoles()

  // Keycloak always redirects back to "/", so restore the page the user
  // originally asked for once the session is live.
  useEffect(() => {
    if (!auth.isAuthenticated) return

    const returnTo = sessionStorage.getItem(RETURN_TO_KEY)
    sessionStorage.removeItem(RETURN_TO_KEY)

    if (returnTo && returnTo !== location.pathname) {
      void navigate(returnTo, { replace: true })
    }
  }, [auth.isAuthenticated, location.pathname, navigate])

  // Surfaced here rather than in onSigninCallback, which runs before
  // <Notifications /> has mounted.
  useEffect(() => {
    if (!auth.isAuthenticated) return

    const raw = sessionStorage.getItem(MISMATCH_KEY)
    if (!raw) return
    sessionStorage.removeItem(MISMATCH_KEY)

    try {
      const { requestedName, actualName } = JSON.parse(raw) as SigninMismatch
      notifications.show({
        title: `Signed in as ${actualName}`,
        message: `Your browser still had an active session, so ${requestedName} was not used. Sign out first to switch accounts.`,
        color: 'yellow',
        autoClose: 8000,
      })
    } catch {
      // Malformed flag — nothing useful to tell the user.
    }
  }, [auth.isAuthenticated])

  if (auth.isLoading) {
    return (
      <Center mih="100vh">
        <Loader />
      </Center>
    )
  }

  if (auth.error) {
    return (
      <Center mih="100vh" p="md">
        <Stack gap="md" maw={480} w="100%">
          <Alert color="red" icon={<IconAlertTriangle size={18} />} title={t('access.signInFailedTitle')}>
            <Text fz="sm">{auth.error.message}</Text>
          </Alert>
          <Button variant="light" onClick={() => void auth.signinRedirect()}>
            {t('access.tryAgain')}
          </Button>
        </Stack>
      </Center>
    )
  }

  if (!auth.isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  // Authenticated but not authorised — signed in successfully, just not for
  // this workspace.
  if (!hasAppAccess) {
    return <NoAccessPage variant="app" />
  }

  return <Outlet />
}
