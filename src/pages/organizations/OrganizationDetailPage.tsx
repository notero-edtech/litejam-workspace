import {
  ActionIcon,
  Alert,
  Anchor,
  Avatar,
  Button,
  Center,
  Group,
  Loader,
  Menu,
  Paper,
  Stack,
  Text,
  ThemeIcon,
  Tooltip,
} from '@mantine/core'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconDots,
  IconPencil,
  IconPlus,
  IconTrash,
  IconUsersGroup,
  IconX,
} from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router'

import { errorMessage } from '@/api/client'
import {
  memberNameOf,
  useOrganization,
  useOrganizationMembers,
  useRemoveOrganizationMember,
  type OrganizationMember,
} from '@/api/organizations'
import { initials } from '@/auth/profiles'
import { DescriptionText } from '@/components/DescriptionText'
import { Restricted } from '@/auth/Restricted'
import { useRoles } from '@/auth/useRoles'
import { AddMemberModal } from '@/pages/organizations/AddMemberModal'
import { DeleteOrganizationModal } from '@/pages/organizations/DeleteOrganizationModal'
import { OrganizationFormModal } from '@/pages/organizations/OrganizationFormModal'

export function OrganizationDetailPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const params = useParams()
  const id = Number(params.id)

  const { can } = useRoles()
  const canManage = can('org:manage')

  const { data: organization, isLoading, error } = useOrganization(id)
  const { data: members = [], isLoading: membersLoading } = useOrganizationMembers(id)
  const removeMember = useRemoveOrganizationMember()

  const confirmRemove = (member: OrganizationMember) => {
    const name = memberNameOf(member)
    modals.openConfirmModal({
      title: t('organizations.removeMemberTitle', { name }),
      children: <Text size="sm">{t('organizations.removeMemberBody')}</Text>,
      labels: { confirm: t('organizations.removeMember'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: () =>
        removeMember.mutate(
          { id, uid: member.userUid },
          {
            onSuccess: () =>
              notifications.show({
                title: t('organizations.memberRemoved'),
                message: t('organizations.memberRemovedBody', {
                  name,
                  organization: organization?.name ?? '',
                }),
                color: 'teal',
              }),
            onError: (err) =>
              notifications.show({
                title: t('organizations.memberRemoveFailed'),
                message: errorMessage(err),
                color: 'red',
              }),
          },
        ),
    })
  }

  if (isLoading) {
    return (
      <Center py="xl">
        <Loader />
      </Center>
    )
  }

  if (error || !organization) {
    return (
      <Stack gap="md" maw={520}>
        <Alert color="red" icon={<IconAlertTriangle size={18} />} title={t('organizations.notFound')}>
          {error ? errorMessage(error) : null}
        </Alert>
        <Button
          variant="light"
          leftSection={<IconArrowLeft size={16} />}
          onClick={() => void navigate('/organizations')}
        >
          {t('organizations.backToList')}
        </Button>
      </Stack>
    )
  }

  return (
    <Stack gap="lg">
      <Anchor component={Link} to="/organizations" fz="sm">
        <Group gap={4} component="span">
          <IconArrowLeft size={14} />
          {t('organizations.backToList')}
        </Group>
      </Anchor>

      <Group justify="space-between" align="flex-start" wrap="wrap">
        <div style={{ minWidth: 0 }}>
          <Text fz={26} fw={600} lh={1.2}>
            {organization.name}
          </Text>
          {organization.description && (
            <DescriptionText>{organization.description}</DescriptionText>
          )}
        </div>

        <Group gap="xs">
          <Restricted feature="org:manage">
            <Button
              variant="default"
              leftSection={<IconPencil size={16} />}
              onClick={() =>
                modals.open({
                  title: t('organizations.editTitle'),
                  children: <OrganizationFormModal organization={organization} />,
                })
              }
            >
              {t('organizations.edit')}
            </Button>
          </Restricted>
          {canManage ? (
            <Menu position="bottom-end" withinPortal>
              <Menu.Target>
                <ActionIcon variant="default" size={36} aria-label={organization.name}>
                  <IconDots size={16} />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Item
                  color="red"
                  leftSection={<IconTrash size={16} />}
                  onClick={() =>
                    modals.open({
                      title: t('organizations.deleteTitle', { name: organization.name }),
                      children: (
                        <DeleteOrganizationModal
                          organization={organization}
                          onDeleted={() => void navigate('/organizations')}
                        />
                      ),
                    })
                  }
                >
                  {t('organizations.delete')}
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          ) : (
            <Restricted feature="org:manage">
              <ActionIcon variant="default" size={36} aria-label={organization.name}>
                <IconDots size={16} />
              </ActionIcon>
            </Restricted>
          )}
        </Group>
      </Group>

      <div>
        <Group justify="space-between" align="center" mb="sm" wrap="wrap">
          <Text fw={600}>
            {t('organizations.members')}{' '}
            <Text span c="dimmed" fw={400}>
              ({members.length})
            </Text>
          </Text>
          <Restricted feature="org:manage">
            <Button
              variant="light"
              size="compact-sm"
              leftSection={<IconPlus size={16} />}
              onClick={() =>
                modals.open({
                  title: t('organizations.addMemberTitle'),
                  children: <AddMemberModal organization={organization} />,
                })
              }
            >
              {t('organizations.addMember')}
            </Button>
          </Restricted>
        </Group>

        <Paper p={members.length > 0 ? 'xs' : 'xl'}>
          {membersLoading ? (
            <Center py="lg">
              <Loader size="sm" />
            </Center>
          ) : members.length === 0 ? (
            <Stack align="center" gap="xs">
              <ThemeIcon variant="light" color="gray" size={44} radius="xl">
                <IconUsersGroup size={22} />
              </ThemeIcon>
              <Text c="dimmed" fz="sm">
                {t('organizations.noMembers')}
              </Text>
            </Stack>
          ) : (
            <Stack gap={2}>
              {members.map((member) => {
                const name = memberNameOf(member)
                return (
                  <Group key={member.id} justify="space-between" wrap="nowrap" px="xs" py={6}>
                    <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
                      <Avatar
                        src={member.user.picture ?? undefined}
                        radius="xl"
                        size={34}
                        color="initials"
                      >
                        {initials(name)}
                      </Avatar>
                      <Text fz="sm" truncate>
                        {name}
                      </Text>
                    </Group>
                    {canManage ? (
                      <Tooltip label={t('organizations.removeMember')} withArrow>
                        <ActionIcon
                          variant="subtle"
                          color="red"
                          aria-label={t('organizations.removeMemberLabel', { name })}
                          onClick={() => confirmRemove(member)}
                        >
                          <IconX size={16} />
                        </ActionIcon>
                      </Tooltip>
                    ) : (
                      <Restricted feature="org:manage">
                        <ActionIcon
                          variant="subtle"
                          color="red"
                          aria-label={t('organizations.removeMemberLabel', { name })}
                        >
                          <IconX size={16} />
                        </ActionIcon>
                      </Restricted>
                    )}
                  </Group>
                )
              })}
            </Stack>
          )}
        </Paper>
      </div>
    </Stack>
  )
}
