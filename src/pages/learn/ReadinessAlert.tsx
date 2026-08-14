import { Alert, Button, Group, Stack, Text } from '@mantine/core'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import { IconAlertTriangle, IconCircleCheck, IconRefresh } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

import { readinessFixPlan, useLearnSectionItemReadiness } from '@/api/learn'
import { useAuthz } from '@/auth/authz/useAuthz'
import { ReadinessFixModal } from '@/pages/learn/ReadinessFixModal'

/**
 * What the readiness checker thinks of this section item, and how to fix it.
 *
 * Checked on load rather than behind a button: an operator assembling content
 * should find out that a rule is broken by looking at the page, not by
 * remembering to ask.
 *
 * Renders nothing when everything passes — a green "all good" banner on every
 * item would be noise, the same reasoning that keeps the Hidden and
 * Downloadable badges off the ordinary case.
 *
 * The verdict here is recomputed server side on each call, so it can disagree
 * with the `isReady` stored on the item, which is only refreshed the next time
 * the item is written. This one is the trustworthy answer.
 */
export function ReadinessAlert({
  learnId,
  sectionId,
  sectionItemId,
  ownerUid,
  modalProps,
}: {
  learnId: number
  sectionId: number
  sectionItemId: number
  ownerUid?: string | null
  modalProps?: Parameters<typeof modals.open>[0]
}) {
  const { t } = useTranslation()
  const { can } = useAuthz()

  // Owner-guarded like every other write under a Learn, so a caller who cannot
  // run the check should not fire a request that will only come back 403.
  const allowed = can('verifyLearnSectionItemReadiness', { ownerUid })
  const { data, isFetching, refetch } = useLearnSectionItemReadiness(
    learnId,
    sectionId,
    sectionItemId,
    allowed,
  )

  // Nothing to offer a caller who cannot run the check — not even the button.
  if (!allowed) return null

  /**
   * The check runs on load, but content is edited in another tab as often as
   * not — uploading the missing file elsewhere leaves this verdict stale with
   * nothing on screen admitting it. So: a manual re-run, like a reload.
   */
  const verify = (
    <Button
      size="compact-sm"
      variant={data && !data.isReady ? 'white' : 'default'}
      leftSection={<IconRefresh size={15} />}
      loading={isFetching}
      style={{ flexShrink: 0 }}
      onClick={() => {
        void refetch().then((result) => {
          // A failing item already says so in the alert below, which this
          // refetch has just updated. Passing is the case with nothing left on
          // screen to show the click worked, so it gets the toast.
          if (result.data?.isReady) {
            notifications.show({
              color: 'teal',
              icon: <IconCircleCheck size={18} />,
              message: t('learn.readinessOk'),
            })
          }
        })
      }}
    >
      {t('learn.readinessVerify')}
    </Button>
  )

  // Deliberately no green "all good" banner in the passing case — that would
  // sit on every healthy item forever. Just the button, which doubles as the
  // affordance for asking again.
  if (!data || data.isReady) {
    return <Group justify="flex-end">{verify}</Group>
  }

  return (
    <Alert
      color="orange"
      icon={<IconAlertTriangle size={18} />}
      title={
        <Group justify="space-between" wrap="wrap" gap="xs">
          <Text fw={600} fz="sm" style={{ minWidth: 0 }}>
            {t('learn.readinessTitle')}
          </Text>
          {verify}
        </Group>
      }
      styles={{ body: { minWidth: 0 }, title: { display: 'block' } }}
    >
      <Stack gap="sm">
        {data.violations.map((violation, index) => {
          const plan = readinessFixPlan(violation)

          return (
            <Group key={index} justify="space-between" wrap="wrap" gap="xs">
              {/* The message arrives already translated, off the
                  Accept-Language header the API client sends. */}
              <Text fz="sm" style={{ minWidth: 0, flex: 1 }}>
                {violation.message}
              </Text>

              {/* No button when the fix descriptor was not usable — better to
                  state the problem than offer a remedy we cannot carry out. */}
              {plan && (
                <Button
                  size="compact-xs"
                  variant="light"
                  color="orange"
                  style={{ flexShrink: 0 }}
                  onClick={() =>
                    modals.open({
                      title: t('learn.readinessFixTitle'),
                      children: (
                        <ReadinessFixModal
                          plan={plan}
                          learnId={learnId}
                          sectionId={sectionId}
                          sectionItemId={sectionItemId}
                          ownerUid={ownerUid}
                          modalProps={modalProps}
                        />
                      ),
                    })
                  }
                >
                  {t('learn.readinessFix')}
                </Button>
              )}
            </Group>
          )
        })}
      </Stack>
    </Alert>
  )
}
