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
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconDots,
  IconListDetails,
  IconPencil,
  IconPlus,
  IconTrash,
} from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router'

import { errorMessage, resolveFileUrl } from '@/api/client'
import {
  learnTypeLabel,
  useDeleteLearnSection,
  useLearn,
  useLearnSections,
  type LearnSection,
} from '@/api/learn'
import { AppBreadcrumbs } from '@/components/AppBreadcrumbs'
import { Restricted } from '@/auth/Restricted'
import { useRoles } from '@/auth/useRoles'
import { DeleteLearnModal } from '@/pages/learn/DeleteLearnModal'
import { LearnFormModal } from '@/pages/learn/LearnFormModal'
import { SectionFormModal } from '@/pages/learn/SectionFormModal'

/** One generous page is enough for the section list on this page. */
const SECTIONS_QUERY = { page: 1, limit: 100 }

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

  const { can } = useRoles()
  const canManage = can('learn:manage')

  const { data: learn, isLoading, error } = useLearn(id)
  const { data: sectionsData, isLoading: sectionsLoading } = useLearnSections(id, SECTIONS_QUERY)
  const sections = sectionsData?.items ?? []
  const deleteSection = useDeleteLearnSection()

  const openAddSection = () =>
    modals.open({
      title: t('learn.addSectionTitle'),
      children: <SectionFormModal learnId={id} />,
    })

  const openEditSection = (section: LearnSection) =>
    modals.open({
      title: t('learn.editSectionTitle'),
      children: <SectionFormModal learnId={id} section={section} />,
    })

  const confirmDeleteSection = (section: LearnSection) =>
    modals.openConfirmModal({
      title: t('learn.deleteSectionTitle', { name: section.name }),
      children: <Text size="sm">{t('learn.deleteSectionBody')}</Text>,
      labels: { confirm: t('learn.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: () =>
        deleteSection.mutate(
          { id, lsId: section.id },
          {
            onSuccess: () =>
              notifications.show({
                title: t('learn.sectionDeleted'),
                message: section.name,
                color: 'teal',
              }),
            onError: (err) =>
              notifications.show({
                title: t('learn.sectionDeleteFailed'),
                message: errorMessage(err),
                color: 'red',
              }),
          },
        ),
    })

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
            {learn.difficulty && (
              <Badge variant="light" color="gray" tt="capitalize">
                {learn.difficulty}
              </Badge>
            )}
          </Group>
          {learn.description && (
            <Text c="dimmed" fz="sm">
              {learn.description}
            </Text>
          )}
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
          <Restricted feature="learn:manage">
            <Button
              variant="default"
              leftSection={<IconPencil size={16} />}
              onClick={() =>
                modals.open({
                  title: t('learn.editTitle'),
                  children: <LearnFormModal learn={learn} />,
                })
              }
            >
              {t('learn.edit')}
            </Button>
          </Restricted>
          {canManage ? (
            <Menu position="bottom-end" withinPortal>
              <Menu.Target>
                <ActionIcon variant="default" size={36} aria-label={learn.name}>
                  <IconDots size={16} />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Item
                  color="red"
                  leftSection={<IconTrash size={16} />}
                  onClick={() =>
                    modals.open({
                      title: t('learn.deleteTitle', { name: learn.name }),
                      children: (
                        <DeleteLearnModal
                          learn={learn}
                          onDeleted={() => void navigate('/learn')}
                        />
                      ),
                    })
                  }
                >
                  {t('learn.delete')}
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          ) : (
            <Restricted feature="learn:manage">
              <ActionIcon variant="default" size={36} aria-label={learn.name}>
                <IconDots size={16} />
              </ActionIcon>
            </Restricted>
          )}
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
          <Restricted feature="learn:manage">
            <Button
              variant="light"
              size="compact-sm"
              leftSection={<IconPlus size={16} />}
              onClick={openAddSection}
            >
              {t('learn.addSection')}
            </Button>
          </Restricted>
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
                  <Text fz="sm" truncate style={{ minWidth: 0 }}>
                    {section.name}
                  </Text>
                  <Group gap="xs" wrap="nowrap" style={{ flexShrink: 0 }}>
                    <Badge variant="light" color="gray">
                      {t('learn.itemCount', { count: section.itemCount ?? 0 })}
                    </Badge>
                    {canManage && (
                      // Row navigates on click, so the menu must not bubble.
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
                            <Menu.Item
                              leftSection={<IconPencil size={16} />}
                              onClick={() => openEditSection(section)}
                            >
                              {t('learn.edit')}
                            </Menu.Item>
                            <Menu.Item
                              color="red"
                              leftSection={<IconTrash size={16} />}
                              onClick={() => confirmDeleteSection(section)}
                            >
                              {t('learn.delete')}
                            </Menu.Item>
                          </Menu.Dropdown>
                        </Menu>
                      </div>
                    )}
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
