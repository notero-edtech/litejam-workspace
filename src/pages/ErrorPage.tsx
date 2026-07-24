import { Alert, Button, Center, Stack, Text } from '@mantine/core'
import { IconAlertTriangle } from '@tabler/icons-react'
import { isRouteErrorResponse, useNavigate, useRouteError } from 'react-router'
import { useTranslation } from 'react-i18next'

export function ErrorPage() {
  const { t } = useTranslation()
  const error = useRouteError()
  const navigate = useNavigate()

  const message = isRouteErrorResponse(error)
    ? `${error.status} — ${error.statusText}`
    : error instanceof Error
      ? error.message
      : t('error.somethingWentWrong')

  return (
    <Center mih="100vh" p="md">
      <Stack gap="md" maw={480} w="100%">
        <Alert color="red" icon={<IconAlertTriangle size={18} />} title={t('error.pageError')}>
          <Text fz="sm">{message}</Text>
        </Alert>
        <Button variant="light" onClick={() => void navigate('/')}>
          {t('access.backToDashboard')}
        </Button>
      </Stack>
    </Center>
  )
}
