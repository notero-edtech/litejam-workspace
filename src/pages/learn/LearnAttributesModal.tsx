import { useState } from 'react'
import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  CloseButton,
  Divider,
  Group,
  Loader,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
} from '@mantine/core'
import { useForm } from '@mantine/form'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import { IconAlertTriangle, IconPencil, IconPlus, IconTrash } from '@tabler/icons-react'
import { zod4Resolver } from 'mantine-form-zod-resolver'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'

import { errorMessage } from '@/api/client'
import { Restricted } from '@/auth/Restricted'
import { useAuthz } from '@/auth/authz/useAuthz'
import { useUnsavedGuard } from '@/components/UnsavedGuard'
import {
  LEARN_ATTRIBUTE_CARDINALITIES,
  LEARN_ATTRIBUTE_TYPES,
  useDeleteLearnAttribute,
  useDeleteLearnAttributeOption,
  useLearnAttributes,
  useUpsertLearnAttribute,
  useUpsertLearnAttributeOption,
  type LearnAttribute,
  type LearnAttributeCardinality,
  type LearnAttributeOption,
  type LearnAttributeType,
} from '@/api/learn'

/**
 * Manage the Learn taxonomy: the attribute definitions every Learn form renders
 * a field from, and the options an `OPTION` attribute offers.
 *
 * Two API shapes drive the whole screen:
 *   - **Upsert keys on the name.** There is no rename — saving a new name adds a
 *     definition, saving an existing one edits it. So the edit affordance offers
 *     `type` and `cardinality` only, and the copy says why.
 *   - **Delete is soft and cascades.** Dropping an attribute takes its options
 *     and every value any learn holds for it; dropping an option takes the values
 *     that reference it. Both go through a confirm step that spells that out.
 *
 * This is now the only way options come into existence. A Learn form used to
 * mint one by typing a name the backend hadn't seen; its fields are closed
 * lists now, so defining the vocabulary happens here and only here.
 *
 * Reaching this screen at all is gated by `useCanManageLearnAttributes` — see
 * the note there. The controls inside stay individually gated anyway, because
 * the four writes are four separate permissions.
 */
export function LearnAttributesModal({
  /** True when rendered inside another modal's body rather than as its own. */
  nested = false,
}: { nested?: boolean } = {}) {
  const { t } = useTranslation()
  const { data: attributes, isLoading, error } = useLearnAttributes()
  const upsertAttribute = useUpsertLearnAttribute()
  const guard = useUnsavedGuard({ manageModal: !nested })

  const schema = z.object({
    name: z.string().trim().min(1, t('learn.attributeNameRequired')),
    type: z.enum(LEARN_ATTRIBUTE_TYPES),
    cardinality: z.enum(LEARN_ATTRIBUTE_CARDINALITIES),
  })

  const form = useForm({
    mode: 'uncontrolled',
    initialValues: { name: '', type: 'OPTION' as const, cardinality: 'SINGLE' as const },
    validate: zod4Resolver(schema),
    onValuesChange: guard.markDirty,
  })

  const handleSubmit = (values: typeof form.values) => {
    upsertAttribute.mutate(
      { name: values.name.trim(), type: values.type, cardinality: values.cardinality },
      {
        onSuccess: (saved) => {
          notifications.show({
            title: t('learn.attributeSaved'),
            message: saved.name,
            color: 'teal',
          })
          form.reset()
          guard.markClean()
        },
        onError: (mutationError) =>
          notifications.show({
            title: t('learn.attributeSaveFailed'),
            message: errorMessage(mutationError),
            color: 'red',
          }),
      },
    )
  }

  return (
    <Stack gap="md">
      {error && (
        <Alert color="red" icon={<IconAlertTriangle size={18} />} title={t('learn.couldNotLoad')}>
          {errorMessage(error)}
        </Alert>
      )}

      {isLoading ? (
        <Group justify="center" py="md">
          <Loader size="sm" />
        </Group>
      ) : attributes && attributes.length > 0 ? (
        <Stack gap="sm">
          {attributes.map((attribute) => (
            <AttributeCard key={attribute.id} attribute={attribute} />
          ))}
        </Stack>
      ) : (
        <Text c="dimmed" fz="sm">
          {t('learn.noAttributes')}
        </Text>
      )}

      <Divider label={t('learn.newAttribute')} labelPosition="center" />

      <form onSubmit={form.onSubmit(handleSubmit)}>
        <Stack gap="sm">
          {/* One column on a phone, three side by side once there is room. */}
          <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="sm">
            <TextInput
              label={t('learn.attributeNameLabel')}
              placeholder={t('learn.attributeNamePlaceholder')}
              withAsterisk
              key={form.key('name')}
              {...form.getInputProps('name')}
            />
            <Select
              label={t('learn.attributeTypeLabel')}
              allowDeselect={false}
              data={typeOptions()}
              key={form.key('type')}
              {...form.getInputProps('type')}
            />
            <Select
              label={t('learn.attributeCardinalityLabel')}
              allowDeselect={false}
              data={cardinalityOptions()}
              key={form.key('cardinality')}
              {...form.getInputProps('cardinality')}
            />
          </SimpleGrid>

          <Text c="dimmed" fz="xs">
            {t('learn.attributeCreateHint')}
          </Text>

          <Group justify="flex-end" gap="sm">
            {/* The guard hides this modal's close button while the form above
                has something in it, so standalone needs an exit of its own.
                Nested, the parent owns the close button and keeps it. */}
            {!nested && (
              <Button variant="default" onClick={guard.requestClose}>
                {t('common.close')}
              </Button>
            )}
            <Restricted operation="upsertLearnAttribute">
              <Button type="submit" loading={upsertAttribute.isPending}>
                {t('learn.create')}
              </Button>
            </Restricted>
          </Group>
        </Stack>
      </form>
      {guard.confirm}
    </Stack>
  )
}

/** One definition: what it is, what it offers, and a way to change both. */
function AttributeCard({ attribute }: { attribute: LearnAttribute }) {
  const { t } = useTranslation()
  const upsert = useUpsertLearnAttribute()
  const remove = useDeleteLearnAttribute()

  const [editing, setEditing] = useState(false)
  const [type, setType] = useState<LearnAttributeType>(asAttributeType(attribute.type))
  const [cardinality, setCardinality] = useState<LearnAttributeCardinality>(
    asCardinality(attribute.cardinality),
  )

  const startEditing = () => {
    // Re-seed from the record: a cancelled edit must not leak into the next one.
    setType(asAttributeType(attribute.type))
    setCardinality(asCardinality(attribute.cardinality))
    setEditing(true)
  }

  const save = () =>
    upsert.mutate(
      { name: attribute.name, type, cardinality },
      {
        onSuccess: () => {
          notifications.show({
            title: t('learn.attributeSaved'),
            message: attribute.name,
            color: 'teal',
          })
          setEditing(false)
        },
        onError: (error) =>
          notifications.show({
            title: t('learn.attributeSaveFailed'),
            message: errorMessage(error),
            color: 'red',
          }),
      },
    )

  const confirmDelete = () =>
    modals.openConfirmModal({
      title: t('learn.deleteAttributeTitle', { name: attribute.name }),
      children: <Text size="sm">{t('learn.deleteAttributeBody')}</Text>,
      labels: { confirm: t('learn.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: () =>
        remove.mutate(
          { attrId: attribute.id },
          {
            onSuccess: () =>
              notifications.show({
                title: t('learn.attributeDeleted'),
                message: attribute.name,
                color: 'teal',
              }),
            onError: (error) =>
              notifications.show({
                title: t('learn.attributeDeleteFailed'),
                message: errorMessage(error),
                color: 'red',
              }),
          },
        ),
    })

  return (
    <Paper withBorder p="sm" radius="md">
      <Group gap="xs" wrap="wrap" mb={attribute.type === 'OPTION' || editing ? 'xs' : 0}>
        {/* `min-width: 0` so a long attribute name ellipsizes instead of
            widening the modal past the viewport. */}
        <Text fw={500} fz="sm" style={{ minWidth: 0 }} truncate>
          {attribute.name}
        </Text>
        {!editing && (
          <>
            <Badge variant="light" color="gray" size="sm">
              {attribute.type}
            </Badge>
            <Badge variant="light" color="gray" size="sm">
              {attribute.cardinality}
            </Badge>
          </>
        )}
        <Group gap={2} ml="auto" wrap="nowrap">
          <Restricted operation="upsertLearnAttribute">
            <ActionIcon
              variant="subtle"
              color="gray"
              size="sm"
              aria-label={t('learn.editAttribute')}
              onClick={startEditing}
              disabled={editing}
            >
              <IconPencil size={16} />
            </ActionIcon>
          </Restricted>
          <Restricted operation="deleteLearnAttribute">
            <ActionIcon
              variant="subtle"
              color="red"
              size="sm"
              aria-label={t('learn.deleteAttribute')}
              loading={remove.isPending}
              onClick={confirmDelete}
            >
              <IconTrash size={16} />
            </ActionIcon>
          </Restricted>
        </Group>
      </Group>

      {editing && (
        <Stack gap="xs" mb={attribute.type === 'OPTION' ? 'xs' : 0}>
          {/* Stacked on a phone, side by side from `xs` up. */}
          <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="xs">
            <Select
              aria-label={t('learn.attributeTypeLabel')}
              size="xs"
              allowDeselect={false}
              data={typeOptions()}
              value={type}
              onChange={(value) => value && setType(value as LearnAttributeType)}
            />
            <Select
              aria-label={t('learn.attributeCardinalityLabel')}
              size="xs"
              allowDeselect={false}
              data={cardinalityOptions()}
              value={cardinality}
              onChange={(value) => value && setCardinality(value as LearnAttributeCardinality)}
            />
          </SimpleGrid>
          <Text c="dimmed" fz="xs">
            {t('learn.attributeRenameHint')}
          </Text>
          <Group gap="xs" justify="flex-end">
            <Button variant="default" size="xs" onClick={() => setEditing(false)}>
              {t('common.cancel')}
            </Button>
            <Restricted operation="upsertLearnAttribute">
              <Button size="xs" loading={upsert.isPending} onClick={save}>
                {t('learn.save')}
              </Button>
            </Restricted>
          </Group>
        </Stack>
      )}

      {attribute.type === 'OPTION' && (
        <Stack gap="xs">
          {attribute.options && attribute.options.length > 0 ? (
            <Group gap={6} wrap="wrap">
              {attribute.options.map((option) => (
                <OptionChip key={option.id} attribute={attribute} option={option} />
              ))}
            </Group>
          ) : (
            <Text c="dimmed" fz="xs">
              {t('learn.noOptions')}
            </Text>
          )}
          <AddOptionRow attribute={attribute} />
        </Stack>
      )}
    </Paper>
  )
}

/** One option, with the only way to drop it. */
function OptionChip({
  attribute,
  option,
}: {
  attribute: LearnAttribute
  option: LearnAttributeOption
}) {
  const { t } = useTranslation()
  const remove = useDeleteLearnAttributeOption()

  const confirmDelete = () =>
    modals.openConfirmModal({
      title: t('learn.deleteOptionTitle', { name: option.name }),
      children: <Text size="sm">{t('learn.deleteOptionBody')}</Text>,
      labels: { confirm: t('learn.delete'), cancel: t('common.cancel') },
      confirmProps: { color: 'red' },
      onConfirm: () =>
        remove.mutate(
          { attrId: attribute.id, optionId: option.id },
          {
            onSuccess: () =>
              notifications.show({
                title: t('learn.optionDeleted'),
                message: option.name,
                color: 'teal',
              }),
            onError: (error) =>
              notifications.show({
                title: t('learn.optionDeleteFailed'),
                message: errorMessage(error),
                color: 'red',
              }),
          },
        ),
    })

  return (
    <Badge
      variant="light"
      size="sm"
      pr={3}
      rightSection={
        <Restricted operation="deleteLearnAttributeOption">
          <CloseButton
            size={14}
            iconSize={12}
            variant="transparent"
            aria-label={t('learn.deleteOption')}
            onClick={confirmDelete}
          />
        </Restricted>
      }
    >
      {option.name}
    </Badge>
  )
}

/** The inline "add an option" row under an `OPTION` attribute. */
function AddOptionRow({ attribute }: { attribute: LearnAttribute }) {
  const { t } = useTranslation()
  const { can } = useAuthz()
  const addOption = useUpsertLearnAttributeOption()
  const [name, setName] = useState('')
  const canAddOption = can('upsertLearnAttributeOption')

  const submit = () => {
    const trimmed = name.trim()
    if (!trimmed) return

    addOption.mutate(
      { attrId: attribute.id, name: trimmed },
      {
        onSuccess: () => {
          notifications.show({ title: t('learn.optionAdded'), message: trimmed, color: 'teal' })
          setName('')
        },
        onError: (error) =>
          notifications.show({
            title: t('learn.optionAddFailed'),
            message: errorMessage(error),
            color: 'red',
          }),
      },
    )
  }

  // The whole row goes, not just its button: a disabled button beside a live
  // text field is a dead end you can type into, which is the worse half of both
  // options. Nothing is lost — the options themselves still render above.
  if (!canAddOption) return null

  return (
    <Group gap="xs" wrap="nowrap">
      {/* `flex: 1` + `min-width: 0`: without the second half the input keeps its
          intrinsic width and pushes the button off a 360px screen. */}
      <TextInput
        aria-label={t('learn.optionNameLabel')}
        placeholder={t('learn.optionNamePlaceholder')}
        size="xs"
        style={{ flex: 1, minWidth: 0 }}
        value={name}
        onChange={(event) => setName(event.currentTarget.value)}
        // Enter is how a list of options gets typed in; this row sits outside
        // the create-attribute form below, so nothing else would act on it.
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return
          event.preventDefault()
          submit()
        }}
      />
      <ActionIcon
        variant="light"
        size="input-xs"
        aria-label={t('learn.addOption')}
        loading={addOption.isPending}
        disabled={!name.trim()}
        onClick={submit}
      >
        <IconPlus size={16} />
      </ActionIcon>
    </Group>
  )
}

/**
 * `Select` data for the two enums, shown as the server names them.
 *
 * These used to be translated by a pair of ternaries, which meant anything the
 * server sent other than `TEXT` or `MULTI` was labelled as its opposite rather
 * than shown as unknown — a third value would have been displayed wrongly and
 * silently.
 */
/**
 * The stored value narrowed to what this form can send.
 *
 * The badge above shows whatever the server stored, verbatim. These two are
 * only for the editing controls, which can offer nothing but the values the
 * create endpoint accepts — so a value from outside that set falls back rather
 * than being silently re-sent as something the Select happened to land on.
 */
function asAttributeType(value: string | undefined): LearnAttributeType {
  return LEARN_ATTRIBUTE_TYPES.includes(value as LearnAttributeType)
    ? (value as LearnAttributeType)
    : 'OPTION'
}

function asCardinality(value: string | undefined): LearnAttributeCardinality {
  return LEARN_ATTRIBUTE_CARDINALITIES.includes(value as LearnAttributeCardinality)
    ? (value as LearnAttributeCardinality)
    : 'SINGLE'
}

function typeOptions() {
  return LEARN_ATTRIBUTE_TYPES.map((type) => ({ value: type, label: type }))
}

function cardinalityOptions() {
  return LEARN_ATTRIBUTE_CARDINALITIES.map((cardinality) => ({
    value: cardinality,
    label: cardinality,
  }))
}
