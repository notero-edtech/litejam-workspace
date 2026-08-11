import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Center,
  Group,
  Image,
  Loader,
  Menu,
  Paper,
  Stack,
  Text,
  ThemeIcon,
} from '@mantine/core'
import { AreaChart } from '@mantine/charts'
import { IconAlertTriangle, IconArrowLeft, IconDots, IconListDetails } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router'

import { errorMessage, resolveFileUrl } from '@/api/client'
import { LEARN_CHILD_QUERY, learnTypeLabel, useLearn, useLearnSections } from '@/api/learn'
import { AppBreadcrumbs } from '@/components/AppBreadcrumbs'
import { DescriptionText } from '@/components/DescriptionText'
import { DeleteLearnMenuItem, EditLearnButton } from '@/pages/learn/actions/LearnActions'
import {
  CreateLearnSectionButton,
  DeleteLearnSectionMenuItem,
  EditLearnSectionMenuItem,
} from '@/pages/learn/actions/LearnSectionActions'
import {
  ToggleLearnEnabledMenuItem,
  ToggleLearnSectionEnabledMenuItem,
} from '@/pages/learn/actions/ToggleEnabledActions'
import { HiddenBadge } from '@/pages/learn/HiddenBadge'

/**
 * Placeholder data for the learner-progress chart. There is no analytics
 * endpoint yet, so this is a fixed local sample that reserves the spot and hints
 * at the intended shape — enrolled vs completed learners over time.
 */
const PLACEHOLDER_PROGRESS = [
  { week: 'W1', enrolled: 12, completed: 1 },
  { week: 'W2', enrolled: 19, completed: 4 },
  { week: 'W3', enrolled: 27, completed: 9 },
  { week: 'W4', enrolled: 34, completed: 16 },
  { week: 'W5', enrolled: 41, completed: 23 },
  { week: 'W6', enrolled: 50, completed: 31 },
  { week: 'W7', enrolled: 57, completed: 37 },
  { week: 'W8', enrolled: 63, completed: 44 },
]

export function LearnDetailPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const params = useParams()
  const id = Number(params.id)

  const { data: learn, isLoading, error } = useLearn(id)
  const {
    data: sectionsData,
    isLoading: sectionsLoading,
  } = useLearnSections(id, LEARN_CHILD_QUERY)
  const sections = sectionsData?.items ?? []

  // Sections have no owner of their own — every mutation under a Learn is
  // guarded on the Learn's owner, so that uid travels down to each action.
  const ownerUid = learn?.ownerUser?.uid ?? null

  if (isLoading) {
    return (
      <Center py="xl">
        <Loader />
      </Center>
    )
  }

  if (error || !learn) {
    return (
      <Stack gap="md" maw={520}>
        <Alert color="red" icon={<IconAlertTriangle size={18} />} title={t('learn.notFound')}>
          {error ? errorMessage(error) : null}
        </Alert>
        <Button
          variant="light"
          leftSection={<IconArrowLeft size={16} />}
          onClick={() => void navigate('/learn')}
        >
          {t('learn.backToList')}
        </Button>
      </Stack>
    )
  }

  const owner = learn.ownerUser

  return (
    <Stack gap="lg">
      <AppBreadcrumbs
        items={[{ label: t('nav.learn'), to: '/learn' }, { label: learn.name }]}
      />

      {learn.fileUploadCoverUrl && (
        <Image
          src={resolveFileUrl(learn.fileUploadCoverUrl)}
          alt={learn.name}
          radius="md"
          h={200}
          fit="cover"
        />
      )}

      <Group justify="space-between" align="flex-start" wrap="wrap">
        <div style={{ minWidth: 0 }}>
          <Group gap="sm" wrap="wrap" mb={6}>
            <Text fz={26} fw={600} lh={1.2}>
              {learn.name}
            </Text>
            <Badge variant="light" color={learn.type === 'BOOK' ? 'grape' : 'indigo'}>
              {learnTypeLabel(learn.type, t)}
            </Badge>
            {learn.isPremium && (
              <Badge variant="light" color="yellow">
                {t('learn.premium')}
              </Badge>
            )}
            {/* One chip per value, labelled with its attribute — "Level: Beginner"
                reads on its own, which a bare "Beginner" next to a bare "Jazz"
                does not. Attributes with no values are skipped entirely. */}
            {learn.attributes?.flatMap((attribute) =>
              (attribute.values ?? []).map((value) => (
                <Badge key={`${attribute.name}:${value}`} variant="light" color="gray">
                  {attribute.name}: {value}
                </Badge>
              )),
            )}
          </Group>
          {learn.description && <DescriptionText>{learn.description}</DescriptionText>}
          {owner?.displayName && (
            <Text c="dimmed" fz="xs" mt={4}>
              {t('learn.ownedBy', {
                name: owner.displayName,
                organization: owner.organization?.name,
              })}
            </Text>
          )}
        </div>

        <Group gap="xs">
          <EditLearnButton learn={learn} />
          <Menu position="bottom-end" withinPortal>
            <Menu.Target>
              <ActionIcon variant="default" size={36} aria-label={learn.name}>
                <IconDots size={16} />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              <ToggleLearnEnabledMenuItem learn={learn} />
              <DeleteLearnMenuItem learn={learn} onDeleted={() => void navigate('/learn')} />
            </Menu.Dropdown>
          </Menu>
        </Group>
      </Group>

      {/* Reserved for future learner-progress analytics. The API has no such
          endpoint yet, so this is a non-interactive placeholder (fixed sample
          data, dimmed, flagged "coming soon") rather than a live chart. */}
      <Paper>
        <Group justify="space-between" mb="xs" wrap="wrap">
          <Text fw={600} fz="sm">
            {t('learn.progressAnalyticsTitle')}
          </Text>
          <Badge variant="light" color="gray" size="sm">
            {t('common.comingSoon')}
          </Badge>
        </Group>
        <div style={{ opacity: 0.55, pointerEvents: 'none' }} aria-hidden>
          <AreaChart
            h={220}
            data={PLACEHOLDER_PROGRESS}
            dataKey="week"
            withLegend
            curveType="natural"
            series={[
              { name: 'enrolled', label: t('learn.progressEnrolled'), color: 'indigo.6' },
              { name: 'completed', label: t('learn.progressCompleted'), color: 'teal.6' },
            ]}
          />
        </div>
        <Text c="dimmed" fz="xs" mt="xs">
          {t('learn.progressAnalyticsHint')}
        </Text>
      </Paper>

      <div>
        <Group justify="space-between" align="center" mb="sm" wrap="wrap">
          <Text fw={600}>
            {t('learn.sections')}{' '}
            <Text span c="dimmed" fw={400}>
              ({sections.length})
            </Text>
          </Text>
          <CreateLearnSectionButton learnId={id} ownerUid={ownerUid} />
        </Group>

        <Paper p={sections.length > 0 ? 'xs' : 'xl'}>
          {sectionsLoading ? (
            <Center py="lg">
              <Loader size="sm" />
            </Center>
          ) : sections.length === 0 ? (
            <Stack align="center" gap="xs">
              <ThemeIcon variant="light" color="gray" size={44} radius="xl">
                <IconListDetails size={22} />
              </ThemeIcon>
              <Text c="dimmed" fz="sm">
                {t('learn.noSections')}
              </Text>
            </Stack>
          ) : (
            <Stack gap={2}>
              {sections.map((section) => (
                <Group
                  key={section.id}
                  justify="space-between"
                  wrap="nowrap"
                  gap="sm"
                  px="xs"
                  py={8}
                  style={{ cursor: 'pointer', borderRadius: 'var(--mantine-radius-sm)' }}
                  onClick={() => void navigate(`/learn/${id}/section/${section.id}`)}
                >
                  <Group gap="xs" wrap="nowrap" style={{ minWidth: 0 }}>
                    <Text fz="sm" truncate style={{ minWidth: 0 }}>
                      {section.name}
                    </Text>
                    <HiddenBadge isEnable={section.isEnable} />
                  </Group>
                  <Group gap="xs" wrap="nowrap" style={{ flexShrink: 0 }}>
                    <Badge variant="light" color="gray">
                      {t('learn.itemCount', { count: section.itemCount ?? 0 })}
                    </Badge>
                    {/* Row navigates on click, so the menu must not bubble. */}
                    <div onClick={(event) => event.stopPropagation()}>
                      <Menu position="bottom-end" withinPortal>
                        <Menu.Target>
                          <ActionIcon
                            variant="subtle"
                            color="gray"
                            aria-label={t('learn.sectionActions', { name: section.name })}
                          >
                            <IconDots size={16} />
                          </ActionIcon>
                        </Menu.Target>
                        <Menu.Dropdown>
                          <EditLearnSectionMenuItem
                            learnId={id}
                            ownerUid={ownerUid}
                            section={section}
                          />
                          <ToggleLearnSectionEnabledMenuItem
                            learnId={id}
                            ownerUid={ownerUid}
                            section={section}
                          />
                          <DeleteLearnSectionMenuItem
                            learnId={id}
                            ownerUid={ownerUid}
                            section={section}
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
