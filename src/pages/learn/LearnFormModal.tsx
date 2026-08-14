import { useState } from 'react'
import {
  Avatar,
  Button,
  FileButton,
  Group,
  Image,
  Loader,
  Modal,
  MultiSelect,
  Select,
  Stack,
  Switch,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core'
import { useForm } from '@mantine/form'
import { useDebouncedValue } from '@mantine/hooks'
import { modals } from '@mantine/modals'
import { notifications } from '@mantine/notifications'
import { IconCheck, IconPhoto } from '@tabler/icons-react'
import { zod4Resolver } from 'mantine-form-zod-resolver'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'

import { errorMessage, resolveFileUrl } from '@/api/client'
import { useUploadFile } from '@/api/files'
import {
  LEARN_TYPES,
  useChangeLearnOwner,
  useCreateLearn,
  useLearnAttributes,
  useUpdateLearn,
  type Learn,
  type LearnAttribute,
  type LearnDraft,
  type LearnType,
} from '@/api/learn'
import { displayNameOf, useUsers } from '@/api/users'
import { initials } from '@/auth/profiles'
import { useAuthz } from '@/auth/authz/useAuthz'
import { useUnsavedGuard } from '@/components/UnsavedGuard'
import { LearnAttributesModal } from '@/pages/learn/LearnAttributesModal'
import { useCanManageLearnAttributes } from '@/pages/learn/useCanManageLearnAttributes'

interface LearnFormModalProps {
  /** Omitted when creating. */
  learn?: Learn
  onCreated?: (learn: Learn) => void
}

/**
 * The attribute fields to render: the `OPTION` definitions the backend knows,
 * and only those.
 *
 * The save body takes `LearnAttributeOption` ids, so anything without one cannot
 * be written back — `TEXT` attributes have no options at all, and an attribute
 * the backend has retired has no definition left to look ids up in. Both used to
 * be rendered here (the second on purpose, so retired values were not silently
 * dropped); showing an input that cannot save is the worse lie of the two, so
 * neither is offered now. Existing values of both kinds still show, read-only,
 * on the Learn's detail page.
 */
function attributeFieldsFor(definitions: LearnAttribute[] | undefined): LearnAttribute[] {
  return (definitions ?? []).filter((attribute) => attribute.type === 'OPTION')
}

/**
 * One attribute, rendered as its `cardinality` asks for: one value or a list.
 *
 * Every field here is closed — pick from the attribute's own options, and that
 * is all. They used to be open on the grounds that the backend created any
 * option name it had not seen, which also meant one typo silently minted a
 * permanent option nobody asked for. Defining options is the attribute
 * manager's job, and its button is on this very form. They stay `searchable`,
 * so a long list can still be narrowed by typing; Mantine only ever emits a
 * value that came from the list.
 *
 * Only `OPTION` attributes get here (see `attributeFieldsFor`), and a value that
 * no longer matches an option is dropped from the control rather than shown:
 * the save body takes option ids, so an unmatched name could not be written back
 * anyway, and rendering it as selected would promise a save that never happens.
 */
function AttributeField({
  attribute,
  values,
  onChange,
}: {
  attribute: LearnAttribute
  values: string[]
  onChange: (values: string[]) => void
}) {
  const { t } = useTranslation()
  const options = (attribute.options ?? []).map((option) => option.name)
  const selected = values.filter((value) => options.includes(value))

  if (attribute.cardinality === 'MULTI') {
    return (
      <MultiSelect
        label={attribute.name}
        data={options}
        searchable
        clearable
        nothingFoundMessage={t('learn.noOptionsYet')}
        value={selected}
        onChange={onChange}
      />
    )
  }

  const [value = ''] = selected

  return (
    <Select
      label={attribute.name}
      data={options}
      searchable
      clearable
      nothingFoundMessage={t('learn.noOptionsYet')}
      value={value || null}
      onChange={(next) => onChange(next ? [next] : [])}
    />
  )
}

/** A candidate owner, in the shape Mantine's `Select` wants. */
interface OwnerOption {
  value: string
  label: string
}

/** The `{value,label}` counterpart of `withExisting`: keep the selected person in
 * the list even when the candidate query hasn't resolved yet, or when a search has
 * narrowed them out. */
function withExistingOption(options: OwnerOption[], existing: OwnerOption | null) {
  if (!existing || options.some((option) => option.value === existing.value)) return options
  return [existing, ...options]
}

/**
 * Create/edit form. Organization pinning is intentionally left out for now (it
 * needs org membership handling); removing an existing cover isn't offered yet
 * (the spec doesn't define an unset).
 */
export function LearnFormModal({ learn, onCreated }: LearnFormModalProps) {
  const { t } = useTranslation()
  const create = useCreateLearn()
  const update = useUpdateLearn()
  const changeOwner = useChangeLearnOwner()
  const uploadCover = useUploadFile()
  const guard = useUnsavedGuard()

  const { data: attributeDefinitions } = useLearnAttributes()
  const attributeFields = attributeFieldsFor(attributeDefinitions)

  // Attribute values live in `useState`, not the form: attribute names are free
  // text from the backend, and one containing a dot or a space would be read as
  // a nested path by `form.getInputProps`. They carry no validation either, so
  // the form has nothing to offer them.
  const [attributeValues, setAttributeValues] = useState<Record<string, string[]>>(() =>
    Object.fromEntries(
      (learn?.attributes ?? []).map((group) => [group.name, group.values ?? []] as const),
    ),
  )
  // Attributes, owner and cover live outside the form, so the form's own
  // `onValuesChange` never sees them — each has to report a change itself or
  // picking a cover and clicking away would still lose the work silently.
  const setAttributeValue = (name: string, values: string[]) => {
    guard.markDirty()
    setAttributeValues((current) => ({ ...current, [name]: values }))
  }

  /**
   * Nested rather than opened through `modals.open`, and the distinction is not
   * cosmetic: `ModalsProvider` renders only the top of its stack, so opening
   * the manager that way *unmounts this form* and returns to a blank one — it
   * silently ate a half-filled Learn. Rendered here it is a sibling of the
   * form, which stays mounted behind it.
   */
  const [attributeManagerOpen, setAttributeManagerOpen] = useState(false)
  const openAttributeManager = () => setAttributeManagerOpen(true)
  const canManageAttributes = useCanManageLearnAttributes()

  const { can } = useAuthz()
  // Two permissions, not one: reassigning and listing candidates are separate
  // `restricted` endpoints server side. The AND is what keeps "never provoke a
  // 403 from /v1/user" true even if they ever diverge.
  const canChangeOwner = can('changeLearnOwner') && can('listUsers')

  // Owner lives in `useState`, not the form, for the same reason `cover` does: a
  // different endpoint applies it, `LearnDraft` has no field for it, and it needs a
  // controlled value — which `mode: 'uncontrolled'` fights.
  const currentOwnerUid = learn?.ownerUser?.uid ?? null
  const currentOwnerOption: OwnerOption | null = currentOwnerUid
    ? { value: currentOwnerUid, label: learn?.ownerUser?.displayName || currentOwnerUid }
    : null

  // The whole `{ value, label }` pair, not a bare uid: the label is what the merge
  // and the search guard below need at moments the candidate list may not hold.
  const [owner, setOwner] = useState<OwnerOption | null>(currentOwnerOption)
  const [ownerSearch, setOwnerSearch] = useState(currentOwnerOption?.label ?? '')
  const [ownerError, setOwnerError] = useState<string | null>(null)
  const [debouncedOwnerSearch] = useDebouncedValue(ownerSearch, 300)

  // Mantine echoes the *selected* option's label back through `onSearchChange`
  // whenever the field is not being typed into (mount, pick, blur). Sending that
  // back as `q` would pin the dropdown to the one person already chosen and make
  // re-picking impossible without manually clearing the text, so it counts as "no
  // query" — the same test Mantine itself uses to decide whether to filter.
  const typedOwnerSearch = debouncedOwnerSearch.trim()
  const ownerQuery =
    typedOwnerSearch && typedOwnerSearch !== owner?.label ? typedOwnerSearch : undefined

  const { data: ownerCandidatePage, isFetching: ownerFetching } = useUsers(
    // `enabled: true` here is the *server* filter — suspended accounts are not
    // valid owners. The one in the options below is react-query's, and stops a
    // creator ever firing the admin-only GET /v1/user. Same word, two jobs.
    { page: 1, limit: 20, q: ownerQuery, enabled: true },
    { enabled: canChangeOwner && Boolean(learn) },
  )
  const ownerCandidates = ownerCandidatePage?.items ?? []
  const ownerOptions = withExistingOption(
    ownerCandidates.map((user) => ({ value: user.uid, label: displayNameOf(user) })),
    owner,
  )
  /** `null` when ownership didn't move — which is also what narrows the uid. */
  const reassignTo = owner && owner.value !== currentOwnerUid ? owner.value : null

  // `id` is set only after a new cover is uploaded this session, so an untouched
  // form never re-sends the cover. `preview` starts from the existing cover URL.
  const [cover, setCover] = useState<{ id?: number; preview?: string }>({
    preview: learn?.fileUploadCoverUrl ? resolveFileUrl(learn.fileUploadCoverUrl) : undefined,
  })

  const onPickCover = (file: File | null) => {
    if (!file) return
    uploadCover.mutate(file, {
      onSuccess: ({ id }) => {
        guard.markDirty()
        setCover({ id, preview: URL.createObjectURL(file) })
      },
      onError: (error) =>
        notifications.show({
          title: t('learn.coverUploadFailed'),
          message: errorMessage(error),
          color: 'red',
        }),
    })
  }

  const schema = z.object({
    name: z.string().trim().min(1, t('learn.nameRequired')),
    description: z.string(),
    type: z.enum(LEARN_TYPES),
    isPremium: z.boolean(),
  })

  const form = useForm({
    mode: 'uncontrolled',
    initialValues: {
      name: learn?.name ?? '',
      description: learn?.description ?? '',
      type: (learn?.type ?? 'COURSE') as LearnType,
      isPremium: learn?.isPremium ?? false,
    },
    validate: zod4Resolver(schema),
    onValuesChange: guard.markDirty,
  })

  const [busy, setBusy] = useState(false)
  // `busy` as well as the mutation flags: between the two awaits on the edit path
  // both `isPending` are briefly false, which would flicker the button.
  const pending = busy || create.isPending || update.isPending || changeOwner.isPending

  const handleError = (error: unknown, fallbackTitle: string) => {
    notifications.show({ title: fallbackTitle, message: errorMessage(error), color: 'red' })
  }

  /**
   * Save an existing learn: the field edits, then the reassignment if the owner
   * moved.
   *
   * Two endpoints, no transaction — deliberately. The edits go first because all
   * the validation risk is there (required name, the attribute values, the cover
   * id), so the common failure leaves nothing changed; and
   * `changeLearnOwner` answers with the fresh learn, so going last means the toast
   * and the final invalidation reflect the finished state. `saved` records that the
   * first half landed so a failure in the second is reported for what it is —
   * don't "fix" this by swallowing that error.
   */
  const saveExisting = async (target: Learn, draft: LearnDraft) => {
    setBusy(true)
    setOwnerError(null)

    let saved = false
    try {
      await update.mutateAsync({ id: target.id, ...draft })
      saved = true

      if (reassignTo) {
        const reassigned = await changeOwner.mutateAsync({ id: target.id, ownerUid: reassignTo })
        notifications.show({
          title: t('learn.updated'),
          message: t('learn.ownerChangedBody', {
            name: reassigned.ownerUser?.displayName || owner?.label,
          }),
          color: 'teal',
        })
      } else {
        notifications.show({ title: t('learn.updated'), message: draft.name, color: 'teal' })
      }

      // Last in the try, so any throw above skips it.
      modals.closeAll()
    } catch (error) {
      if (!saved) {
        handleError(error, t('learn.updateFailed'))
        return
      }
      // The edits really did save and only the reassignment failed, so say both.
      // The modal stays open: each PATCH is idempotent, so Save again is a safe
      // retry rather than a second round of changes.
      notifications.show({ title: t('learn.updated'), message: draft.name, color: 'teal' })
      setOwnerError(t('learn.ownerChangePartial'))
      notifications.show({
        title: t('learn.ownerChangeFailed'),
        message: errorMessage(error),
        color: 'red',
        autoClose: 8000,
      })
    } finally {
      setBusy(false)
    }
  }

  const handleSubmit = async (values: typeof form.values) => {
    // The body takes option ids, so each picked name is resolved against its own
    // attribute's options — never against a lookup pooled across attributes,
    // where two attributes offering the same option name would collide.
    const attributeIds = attributeFields.flatMap((attribute) =>
      (attributeValues[attribute.name] ?? [])
        .map((name) => attribute.options?.find((option) => option.name === name)?.id)
        .filter((id) => id !== undefined),
    )

    const draft: LearnDraft = {
      name: values.name.trim(),
      description: values.description.trim() || undefined,
      type: values.type,
      isPremium: values.isPremium,
      // One array replaces every attribute value at once, so an edit always
      // sends it — `[]` is the only way to clear the last one. On create there
      // is nothing to clear, so an empty selection is left out of the body.
      attributes: learn ? attributeIds : attributeIds.length > 0 ? attributeIds : undefined,
      // Only sent when a new cover was uploaded this session.
      fileUploadCoverId: cover.id,
    }

    if (learn) {
      await saveExisting(learn, draft)
      return
    }

    create.mutate(draft, {
      onSuccess: (created) => {
        notifications.show({
          title: t('learn.created'),
          message: t('learn.createdBody', { name: created.name }),
          color: 'teal',
        })
        modals.closeAll()
        onCreated?.(created)
      },
      onError: (error) => handleError(error, t('learn.createFailed')),
    })
  }

  return (
    <form onSubmit={form.onSubmit(handleSubmit)}>
      <Stack gap="md">
        <TextInput
          label={t('learn.nameLabel')}
          placeholder={t('learn.namePlaceholder')}
          withAsterisk
          data-autofocus
          key={form.key('name')}
          {...form.getInputProps('name')}
        />
        <Textarea
          label={t('learn.descriptionLabel')}
          placeholder={t('learn.descriptionPlaceholder')}
          autosize
          minRows={2}
          maxRows={5}
          key={form.key('description')}
          {...form.getInputProps('description')}
        />
        <Select
          label={t('learn.typeLabel')}
          allowDeselect={false}
          // Offered as the server names them, like every other type in the app.
          data={LEARN_TYPES.map((type) => ({ value: type, label: type }))}
          key={form.key('type')}
          {...form.getInputProps('type')}
        />
        {attributeFields.map((attribute) => (
          <AttributeField
            key={attribute.name}
            attribute={attribute}
            values={attributeValues[attribute.name] ?? []}
            onChange={(values) => setAttributeValue(attribute.name, values)}
          />
        ))}

        <Group justify="space-between" gap="xs" wrap="wrap">
          {attributeFields.length === 0 && (
            <Text c="dimmed" fz="xs">
              {t('learn.noAttributes')}
            </Text>
          )}
          {/* Defining the vocabulary is a separate, `restricted` endpoint, so
              the manager is one click away — for the callers who have it. This
              button was previously ungated, which let a creator who cannot
              change a single attribute open the manager anyway. */}
          {canManageAttributes && (
            <Button variant="subtle" size="compact-xs" ml="auto" onClick={openAttributeManager}>
              {t('learn.manageAttributes')}
            </Button>
          )}
        </Group>

        <Switch
          label={t('learn.premiumLabel')}
          key={form.key('isPremium')}
          {...form.getInputProps('isPremium', { type: 'checkbox' })}
        />

        {/* Hidden rather than `Restricted`-wrapped: Restricted disables with a
            tooltip, which still *mounts* the field — and mounting it fires
            GET /v1/user, which is admin-only. Hiding is the only way a creator
            never provokes that 403. */}
        {learn && canChangeOwner && (
          <Select
            searchable
            // Defaults to true, and clicking the selected option would null the
            // value. The API has no "no owner", so deselection must be impossible.
            allowDeselect={false}
            label={t('learn.ownerLabel')}
            description={t('learn.ownerDescription')}
            placeholder={t('learn.ownerPlaceholder')}
            nothingFoundMessage={t('learn.ownerNoResults')}
            error={ownerError}
            disabled={pending}
            maxDropdownHeight={260}
            rightSection={ownerFetching ? <Loader size={14} /> : undefined}
            data={ownerOptions}
            value={owner?.value ?? null}
            onChange={(value, option) => {
              guard.markDirty()
              setOwnerError(null)
              setOwner(value ? { value, label: option.label } : null)
            }}
            searchValue={ownerSearch}
            onSearchChange={setOwnerSearch}
            // The server already matched — possibly on an email the label doesn't
            // show — so a second label-substring pass here would hide real results.
            filter={({ options }) => options}
            renderOption={({ option, checked }) => {
              const candidate = ownerCandidates.find((user) => user.uid === option.value)
              return (
                <Group gap="sm" wrap="nowrap" style={{ flex: 1, minWidth: 0 }}>
                  <Avatar
                    src={candidate?.picture ?? undefined}
                    radius="xl"
                    size={28}
                    color="initials"
                  >
                    {initials(option.label)}
                  </Avatar>
                  <div style={{ minWidth: 0 }}>
                    <Text fz="sm" truncate>
                      {option.label}
                    </Text>
                    {/* The server can match on email, so showing it is what tells
                        the operator which row matched their search. */}
                    {candidate?.email && (
                      <Text fz="xs" c="dimmed" truncate>
                        {candidate.email}
                      </Text>
                    )}
                  </div>
                  {checked && (
                    <IconCheck
                      size={14}
                      style={{ marginInlineStart: 'auto', flexShrink: 0 }}
                    />
                  )}
                </Group>
              )
            }}
          />
        )}

        <div>
          <Text fz="sm" fw={500} mb={4}>
            {t('learn.coverLabel')}
          </Text>
          <Group gap="sm" align="center">
            {cover.preview ? (
              <Image
                src={cover.preview}
                alt={t('learn.coverLabel')}
                w={96}
                h={64}
                radius="sm"
                fit="cover"
              />
            ) : (
              <div
                style={{
                  width: 96,
                  height: 64,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 'var(--mantine-radius-sm)',
                  border: '1px dashed var(--mantine-color-default-border)',
                  color: 'var(--mantine-color-dimmed)',
                }}
              >
                <IconPhoto size={22} />
              </div>
            )}
            <FileButton onChange={onPickCover} accept="image/*">
              {(props) => (
                <Button {...props} variant="default" loading={uploadCover.isPending}>
                  {cover.preview ? t('learn.coverChange') : t('learn.coverUpload')}
                </Button>
              )}
            </FileButton>
          </Group>
        </div>

        <Group justify="flex-end" gap="sm">
          <Button variant="default" onClick={guard.requestClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" loading={pending}>
            {learn ? t('learn.save') : t('learn.create')}
          </Button>
        </Group>
      </Stack>

      {/* Gated as well as its button: the manager must not be reachable from
          here by any route, not merely unadvertised. */}
      <Modal
        opened={attributeManagerOpen && canManageAttributes}
        onClose={() => setAttributeManagerOpen(false)}
        title={t('learn.attributesTitle')}
        size="lg"
        zIndex={350}
      >
        <LearnAttributesModal nested />
      </Modal>

      {guard.confirm}
    </form>
  )
}
