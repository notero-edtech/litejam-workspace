import {
  ActionIcon,
  Alert,
  Anchor,
  Badge,
  Button,
  Center,
  Group,
  Loader,
  Menu,
  Paper,
  Progress,
  Stack,
  Text,
  ThemeIcon,
} from '@mantine/core'
import { modals } from '@mantine/modals'
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconDots,
  IconListDetails,
  IconPencil,
  IconTrash,
} from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router'

import { errorMessage } from '@/api/client'
import { learnTypeLabel, useLearn, useLearnSections } from '@/api/learn'
import { Restricted } from '@/auth/Restricted'
import { useRoles } from '@/auth/useRoles'
import { DeleteLearnModal } from '@/pages/learn/DeleteLearnModal'
import { LearnFormModal } from '@/pages/learn/LearnFormModal'

/** Sections are read-only here, so one generous page is enough. */
const SECTIONS_QUERY = { page: 1, limit: 100 }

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
  const progression = learn.progression
  const ratioPercent = progression ? Math.round(progression.completionRatio * 100) : 0

  return (
    <Stack gap="lg">
      <Anchor component={Link} to="/learn" fz="sm">
        <Group gap={4} component="span">
          <IconArrowLeft size={14} />
          {t('learn.backToList')}
        </Group>
      </Anchor>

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

      {progression && progression.totalItems > 0 && (
        <Paper>
          <Group justify="space-between" mb="xs">
            <Text fw={600} fz="sm">
              {t('learn.progress')}
            </Text>
            <Text c="dimmed" fz="sm">
              {t('learn.progressCount', {
                completed: progression.completedItems,
                total: progression.totalItems,
              })}
            </Text>
          </Group>
          <Progress value={ratioPercent} aria-label={t('learn.progress')} />
        </Paper>
      )}

      <div>
        <Text fw={600} mb="sm">
          {t('learn.sections')}{' '}
          <Text span c="dimmed" fw={400}>
            ({sections.length})
          </Text>
        </Text>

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
                <Group key={section.id} justify="space-between" wrap="nowrap" px="xs" py={8}>
                  <Text fz="sm" truncate style={{ minWidth: 0 }}>
                    {section.name}
                  </Text>
                  <Badge variant="light" color="gray" style={{ flexShrink: 0 }}>
                    {t('learn.itemCount', { count: section.itemCount ?? 0 })}
                  </Badge>
                </Group>
              ))}
            </Stack>
          )}
        </Paper>
      </div>
    </Stack>
  )
}
