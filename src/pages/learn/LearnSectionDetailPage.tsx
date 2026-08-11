import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Center,
  Group,
  Loader,
  Menu,
  Paper,
  Stack,
  Text,
  ThemeIcon,
} from '@mantine/core'
import { IconAlertTriangle, IconArrowLeft, IconDots, IconFileStack } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router'

import { errorMessage } from '@/api/client'
import {
  LEARN_CHILD_QUERY,
  formatDurationMs,
  useLearn,
  useLearnSection,
  useLearnSectionItems,
} from '@/api/learn'
import { AppBreadcrumbs } from '@/components/AppBreadcrumbs'
import { DescriptionText } from '@/components/DescriptionText'
import {
  DeleteLearnSectionMenuItem,
  EditLearnSectionButton,
} from '@/pages/learn/actions/LearnSectionActions'
import {
  CreateLearnSectionItemButton,
  DeleteLearnSectionItemMenuItem,
  EditLearnSectionItemMenuItem,
} from '@/pages/learn/actions/LearnSectionItemActions'
import {
  ToggleLearnSectionEnabledMenuItem,
  ToggleLearnSectionItemEnabledMenuItem,
} from '@/pages/learn/actions/ToggleEnabledActions'
import { HiddenBadge } from '@/pages/learn/HiddenBadge'

export function LearnSectionDetailPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const params = useParams()
  const id = Number(params.id)
  const lsId = Number(params.lsId)

  const { data: learn } = useLearn(id)
  const { data: section, isLoading, error } = useLearnSection(id, lsId)
  const {
    data: itemsData,
    isLoading: itemsLoading,
  } = useLearnSectionItems(id, lsId, LEARN_CHILD_QUERY)
  const items = itemsData?.items ?? []

  // Sections and their items are owner-guarded on the parent Learn.
  const ownerUid = learn?.ownerUser?.uid ?? null

  const backToLearn = () => void navigate(`/learn/${id}`)

  if (isLoading) {
    return (
      <Center py="xl">
        <Loader />
      </Center>
    )
  }

  if (error || !section) {
    return (
      <Stack gap="md" maw={520}>
        <Alert color="red" icon={<IconAlertTriangle size={18} />} title={t('learn.sectionNotFound')}>
          {error ? errorMessage(error) : null}
        </Alert>
        <Button variant="light" leftSection={<IconArrowLeft size={16} />} onClick={backToLearn}>
          {t('learn.backToList')}
        </Button>
      </Stack>
    )
  }

  return (
    <Stack gap="lg">
      <AppBreadcrumbs
        items={[
          { label: t('nav.learn'), to: '/learn' },
          { label: learn?.name ?? '…', to: `/learn/${id}` },
          { label: section.name },
        ]}
      />

      <Group justify="space-between" align="flex-start" wrap="wrap">
        <div style={{ minWidth: 0 }}>
          {/* Names come from operators and are sometimes one long unbroken string;
              without this the heading refuses to wrap and widens the whole page. */}
          <Group gap="sm" wrap="wrap">
            <Text fz={26} fw={600} lh={1.2} style={{ overflowWrap: 'anywhere' }}>
              {section.name}
            </Text>
            <HiddenBadge isEnable={section.isEnable} />
          </Group>
          {section.description && (
            <DescriptionText mt={4}>{section.description}</DescriptionText>
          )}
        </div>

        <Group gap="xs">
          <EditLearnSectionButton learnId={id} ownerUid={ownerUid} section={section} />
          <Menu position="bottom-end" withinPortal>
            <Menu.Target>
              <ActionIcon variant="default" size={36} aria-label={section.name}>
                <IconDots size={16} />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              <ToggleLearnSectionEnabledMenuItem
                learnId={id}
                ownerUid={ownerUid}
                section={section}
              />
              <DeleteLearnSectionMenuItem
                learnId={id}
                ownerUid={ownerUid}
                section={section}
                onDeleted={backToLearn}
              />
            </Menu.Dropdown>
          </Menu>
        </Group>
      </Group>

      <div>
        <Group justify="space-between" align="center" mb="sm" wrap="wrap">
          <Text fw={600}>
            {t('learn.items')}{' '}
            <Text span c="dimmed" fw={400}>
              ({items.length})
            </Text>
          </Text>
          <CreateLearnSectionItemButton learnId={id} sectionId={lsId} ownerUid={ownerUid} />
        </Group>

        <Paper p={items.length > 0 ? 'xs' : 'xl'}>
          {itemsLoading ? (
            <Center py="lg">
              <Loader size="sm" />
            </Center>
          ) : items.length === 0 ? (
            <Stack align="center" gap="xs">
              <ThemeIcon variant="light" color="gray" size={44} radius="xl">
                <IconFileStack size={22} />
              </ThemeIcon>
              <Text c="dimmed" fz="sm">
                {t('learn.noItems')}
              </Text>
            </Stack>
          ) : (
            <Stack gap={2}>
              {items.map((item) => (
                <Group
                  key={item.id}
                  justify="space-between"
                  wrap="nowrap"
                  gap="sm"
                  px="xs"
                  py={8}
                  style={{ cursor: 'pointer', borderRadius: 'var(--mantine-radius-sm)' }}
                  onClick={() => void navigate(`/learn/${id}/section/${lsId}/item/${item.id}`)}
                >
                  <Group gap="xs" wrap="nowrap" style={{ minWidth: 0 }}>
                    <Text fz="sm" truncate style={{ minWidth: 0 }}>
                      {item.name}
                    </Text>
                    <HiddenBadge isEnable={item.isEnable} />
                  </Group>
                  <Group gap="xs" wrap="nowrap" style={{ flexShrink: 0 }}>
                    {/* Hidden at zero rather than shown as 0:00 — the backend counts a
                        file it has not probed yet as 0, and "0:00" would read as empty. */}
                    {item.durationMs != null && item.durationMs > 0 && (
                      <Text fz="xs" c="dimmed">
                        {formatDurationMs(item.durationMs)}
                      </Text>
                    )}
                    <Badge variant="light" color="gray">
                      {t('learn.mediaCount', { count: item.mediaItemCount ?? 0 })}
                    </Badge>
                    {/* Row navigates on click, so the menu must not bubble. */}
                    <div onClick={(event) => event.stopPropagation()}>
                      <Menu position="bottom-end" withinPortal>
                        <Menu.Target>
                          <ActionIcon
                            variant="subtle"
                            color="gray"
                            aria-label={t('learn.itemActions', { name: item.name })}
                          >
                            <IconDots size={16} />
                          </ActionIcon>
                        </Menu.Target>
                        <Menu.Dropdown>
                          <EditLearnSectionItemMenuItem
                            learnId={id}
                            sectionId={lsId}
                            ownerUid={ownerUid}
                            item={item}
                          />
                          <ToggleLearnSectionItemEnabledMenuItem
                            learnId={id}
                            sectionId={lsId}
                            ownerUid={ownerUid}
                            item={item}
                          />
                          <DeleteLearnSectionItemMenuItem
                            learnId={id}
                            sectionId={lsId}
                            ownerUid={ownerUid}
                            item={item}
                          />
                        </Menu.Dropdown>
                      </Menu>
                    </div>
                  </Group>
                </Group>
              ))}
            </Stack>
          )}
        </Paper>
      </div>
    </Stack>
  )
}
