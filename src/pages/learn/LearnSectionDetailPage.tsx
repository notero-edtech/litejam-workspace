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
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconDots,
  IconFileStack,
  IconPencil,
  IconPlus,
  IconTrash,
} from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router'

import { errorMessage } from '@/api/client'
import {
  useDeleteLearnSection,
  useDeleteLearnSectionItem,
  useLearn,
  useLearnSection,
  useLearnSectionItems,
  type LearnSectionItem,
} from '@/api/learn'
import { AppBreadcrumbs } from '@/components/AppBreadcrumbs'
import { Restricted } from '@/auth/Restricted'
import { useRoles } from '@/auth/useRoles'
import { SectionFormModal } from '@/pages/learn/SectionFormModal'
import { SectionItemFormModal } from '@/pages/learn/SectionItemFormModal'

const ITEMS_QUERY = { page: 1, limit: 100 }

export function LearnSectionDetailPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const params = useParams()
  const id = Number(params.id)
  const lsId = Number(params.lsId)

  const { can } = useRoles()
  const canManage = can('learn:manage')

  const { data: learn } = useLearn(id)
  const { data: section, isLoading, error } = useLearnSection(id, lsId)
  const { data: itemsData, isLoading: itemsLoading } = useLearnSectionItems(id, lsId, ITEMS_QUERY)
  const items = itemsData?.items ?? []

  const deleteSection = useDeleteLearnSection()
  const deleteItem = useDeleteLearnSectionItem()

  const backToLearn = () => void navigate(`/learn/${id}`)

  const confirmDeleteSection = () => {
    if (!section) return
    modals.openConfirmModal({
      title: t('learn.deleteSectionTitle', { name: section.name }),
      children: <Text size="sm">{t('learn.deleteSectionBody')}</Text>,
      labels: { confirm: t('learn.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: () =>
        deleteSection.mutate(
          { id, lsId },
          {
            onSuccess: () => {
              notifications.show({
                title: t('learn.sectionDeleted'),
                message: section.name,
                color: 'teal',
              })
              backToLearn()
            },
            onError: (err) =>
              notifications.show({
                title: t('learn.sectionDeleteFailed'),
                message: errorMessage(err),
                color: 'red',
              }),
          },
        ),
    })
  }

  const openAddItem = () =>
    modals.open({
      title: t('learn.addItemTitle'),
      children: <SectionItemFormModal learnId={id} sectionId={lsId} />,
    })

  const openEditItem = (item: LearnSectionItem) =>
    modals.open({
      title: t('learn.editItemTitle'),
      children: <SectionItemFormModal learnId={id} sectionId={lsId} item={item} />,
    })

  const confirmDeleteItem = (item: LearnSectionItem) =>
    modals.openConfirmModal({
      title: t('learn.deleteItemTitle', { name: item.name }),
      children: <Text size="sm">{t('learn.deleteItemBody')}</Text>,
      labels: { confirm: t('learn.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: () =>
        deleteItem.mutate(
          { id, lsId, lsiId: item.id },
          {
            onSuccess: () =>
              notifications.show({
                title: t('learn.itemDeleted'),
                message: item.name,
                color: 'teal',
              }),
            onError: (err) =>
              notifications.show({
                title: t('learn.itemDeleteFailed'),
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
          <Text fz={26} fw={600} lh={1.2}>
            {section.name}
          </Text>
          {section.description && (
            <Text c="dimmed" fz="sm" mt={4}>
              {section.description}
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
                  title: t('learn.editSectionTitle'),
                  children: <SectionFormModal learnId={id} section={section} />,
                })
              }
            >
              {t('learn.edit')}
            </Button>
          </Restricted>
          {canManage ? (
            <Menu position="bottom-end" withinPortal>
              <Menu.Target>
                <ActionIcon variant="default" size={36} aria-label={section.name}>
                  <IconDots size={16} />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Item
                  color="red"
                  leftSection={<IconTrash size={16} />}
                  onClick={confirmDeleteSection}
                >
                  {t('learn.delete')}
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          ) : (
            <Restricted feature="learn:manage">
              <ActionIcon variant="default" size={36} aria-label={section.name}>
                <IconDots size={16} />
              </ActionIcon>
            </Restricted>
          )}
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
          <Restricted feature="learn:manage">
            <Button
              variant="light"
              size="compact-sm"
              leftSection={<IconPlus size={16} />}
              onClick={openAddItem}
            >
              {t('learn.addItem')}
            </Button>
          </Restricted>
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
                  <Text fz="sm" truncate style={{ minWidth: 0 }}>
                    {item.name}
                  </Text>
                  <Group gap="xs" wrap="nowrap" style={{ flexShrink: 0 }}>
                    <Badge variant="light" color="gray">
                      {t('learn.mediaCount', { count: item.mediaItemCount ?? 0 })}
                    </Badge>
                    {canManage && (
                      // Row navigates on click, so the menu must not bubble.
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
                            <Menu.Item
                              leftSection={<IconPencil size={16} />}
                              onClick={() => openEditItem(item)}
                            >
                              {t('learn.edit')}
                            </Menu.Item>
                            <Menu.Item
                              color="red"
                              leftSection={<IconTrash size={16} />}
                              onClick={() => confirmDeleteItem(item)}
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
