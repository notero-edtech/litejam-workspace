import { Alert, Button, Center, Loader, Stack, Text } from '@mantine/core'
import { IconAlertTriangle } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { Navigate, Outlet, useLocation } from 'react-router'

import { AUTHZ_PATH } from '@/auth/authz/pages'
import { useAuthzState } from '@/auth/authz/useAuthz'

/**
 * Holds the authenticated app until the server has said what this caller may do.
 *
 * The fetch itself lives in `AuthzProvider`, mounted app-wide in `App.tsx`;
 * this is only the gate. Keeping them apart is what lets the manifest reach
 * modal content, which Mantine renders up at `ModalsProvider` rather than where
 * it was opened.
 *
 * **Fail closed on the manifest, open on roles.** A missing manifest still
 * renders the retry screen rather than a permissive app — rendering enabled
 * controls we cannot vouch for would turn every click into a 403 toast and
 * would let the two call sites that suppress requests rather than merely grey
 * out (DashboardPage, LearnFormModal) fire admin-only calls for a caller who
 * lacks them. Holding no role, by contrast, no longer bars the door: every
 * signed-in account may enter, and each page gates itself on the operations it
 * actually needs.
 */
export function RequireAuthz() {
  const { t } = useTranslation()
  const location = useLocation()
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

  // `!index` is the fail-closed half: no manifest means no answers, and letting
  // it through would only crash one level down, where `useAuthz()` throws
  // rather than guess. The retry screen is the honest version of that.
  if (error || !index) {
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

  /**
   * An account the server reports no roles for gets shown its authorization
   * page once, on the way in, and is then free to move around like anyone else.
   *
   * "Once" is read off the location rather than remembered in a ref: react-router
   * keys the session's first entry `'default'` and every later one uniquely, so
   * this is a pure render with no flag to reset — and it survives StrictMode's
   * double render, which a ref written during render would not. A reload deeper
   * in the app therefore does *not* yank the reader back here; only opening the
   * workspace afresh does.
   */
  if (index.roles.length === 0 && location.key === 'default' && location.pathname !== AUTHZ_PATH) {
    return <Navigate to={AUTHZ_PATH} replace />
  }

  return <Outlet />
}
