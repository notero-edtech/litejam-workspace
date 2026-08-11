import { Alert, Button, Center, Loader, Stack, Text } from '@mantine/core'
import { IconAlertTriangle } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { Outlet } from 'react-router'

import { canEnterWorkspace } from '@/auth/authz/pages'
import { useAuthzState } from '@/auth/authz/useAuthz'
import { NoAccessPage } from '@/pages/NoAccessPage'

/**
 * Holds the authenticated app until the server has said what this caller may do.
 *
 * The fetch itself lives in `AuthzProvider`, mounted app-wide in `App.tsx`;
 * this is only the gate. Keeping them apart is what lets the manifest reach
 * modal content, which Mantine renders up at `ModalsProvider` rather than where
 * it was opened.
 *
 * **Fail closed.** A missing manifest renders the retry screen, not a permissive
 * app. Rendering enabled controls we cannot vouch for would turn every click
 * into a 403 toast and — worse — would let the two call sites that suppress
 * requests rather than merely grey out (DashboardPage, LearnFormModal) fire
 * admin-only calls for a caller who lacks them.
 */
export function RequireAuthz() {
  const { t } = useTranslation()
  const { index, isPending, error, refetch } = useAuthzState()

  // The same spinner RequireAuth shows, so signing in reads as one continuous
  // wait rather than two flashes.
  if (isPending) {
    return (
      <Center mih="100vh">
        <Loader />
      </Center>
    )
  }

  if (error) {
    return (
      <Center mih="100vh" p="md">
        <Stack gap="md" maw={480} w="100%">
          <Alert color="red" icon={<IconAlertTriangle size={18} />} title={t('authz.loadFailedTitle')}>
            <Text fz="sm">{t('authz.loadFailedBody')}</Text>
          </Alert>
          <Button variant="light" onClick={refetch}>
            {t('authz.retry')}
          </Button>
        </Stack>
      </Center>
    )
  }

  if (!index || !canEnterWorkspace(index)) {
    return <NoAccessPage variant="app" roles={index?.roles ?? []} />
  }

  return <Outlet />
}
