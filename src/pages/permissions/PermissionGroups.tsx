import { useMemo, useState } from 'react'
import { Accordion, ActionIcon, Badge, Group, Select, Stack, Text, TextInput } from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { IconSearch, IconX } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

import type { PermissionEntry } from '@/auth/authz/glob'
import type { EffectValue } from './EffectControl'
import { PermissionRow } from './PermissionRow'
import { effectFor, isOverriddenByDeny, notesFor, type CoverageIndex } from './provenance'

type Filter = 'all' | 'set' | 'allow' | 'deny'

/**
 * The whole permission catalogue — 109 rows on the live server — grouped by
 * resource, searchable, and filterable down to what this scope has actually set.
 *
 * The catalogue is fetched whole and cached for the tab's lifetime, so search
 * and filtering are local; the debounce is there to keep 109 rows from
 * re-rendering on every keystroke, not to pace a request.
 */
export function PermissionGroups({
  catalogue,
  coverage,
  effectiveKeys,
  pendingKeys,
  disabled,
  onChange,
}: {
  catalogue: PermissionEntry[]
  coverage: CoverageIndex
  /** Resolved access from the server, when the view has it. */
  effectiveKeys?: ReadonlySet<string>
  pendingKeys: ReadonlySet<string>
  disabled?: boolean
  onChange: (key: string, value: EffectValue) => void
}) {
  const { t } = useTranslation()
  const [search, setSearch] = useState('')
  const [debouncedSearch] = useDebouncedValue(search, 300)
  const [filter, setFilter] = useState<Filter>('all')
  const [opened, setOpened] = useState<string[]>([])

  const groups = useMemo(() => {
    const needle = debouncedSearch.trim().toLowerCase()

    const matches = catalogue.filter((entry) => {
      if (needle && !entry.key.toLowerCase().includes(needle)) return false
      const effect = effectFor(coverage, entry.key)
      if (filter === 'set') return effect !== null
      if (filter === 'allow') return effect === 'ALLOW'
      if (filter === 'deny') return effect === 'DENY'
      return true
    })

    const byGroup = new Map<string, PermissionEntry[]>()
    for (const entry of matches) {
      const bucket = byGroup.get(entry.group)
      if (bucket) bucket.push(entry)
      else byGroup.set(entry.group, [entry])
    }

    return [...byGroup.entries()]
      .map(([name, entries]) => ({
        name,
        entries,
        // The denominator is the whole group, not the filtered slice, so the
        // count still reads as "4 of 24" while a search is narrowing the list.
        total: catalogue.filter((entry) => entry.group === name).length,
        set: entries.filter((entry) => effectFor(coverage, entry.key) !== null).length,
      }))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [catalogue, coverage, debouncedSearch, filter])

  // A search that narrows to a handful of rows should show them, not leave the
  // reader to open every group by hand.
  const narrowed = debouncedSearch.trim().length > 0 || filter !== 'all'
  const value = narrowed ? groups.map((group) => group.name) : opened

  return (
    <Stack gap="sm">
      <Group gap="sm" wrap="wrap" align="flex-end">
        <TextInput
          value={search}
          onChange={(event) => setSearch(event.currentTarget.value)}
          placeholder={t('permissions.searchPlaceholder')}
          aria-label={t('permissions.searchPlaceholder')}
          leftSection={<IconSearch size={16} />}
          rightSection={
            search ? (
              <ActionIcon
                variant="subtle"
                color="gray"
                aria-label={t('permissions.clearSearch')}
                onClick={() => setSearch('')}
              >
                <IconX size={14} />
              </ActionIcon>
            ) : null
          }
          style={{ flex: 1, minWidth: 200 }}
        />
        <Select
          value={filter}
          onChange={(next) => setFilter((next as Filter | null) ?? 'all')}
          allowDeselect={false}
          w={150}
          aria-label={t('permissions.filterLabel')}
          data={[
            { value: 'all', label: t('permissions.filter.all') },
            { value: 'set', label: t('permissions.filter.set') },
            { value: 'allow', label: t('permissions.filter.allow') },
            { value: 'deny', label: t('permissions.filter.deny') },
          ]}
        />
      </Group>

      {groups.length === 0 ? (
        <Text c="dimmed" fz="sm" ta="center" py="xl">
          {t('permissions.noMatches')}
        </Text>
      ) : (
        <Accordion variant="separated" multiple value={value} onChange={setOpened}>
          {groups.map((group) => (
            <Accordion.Item key={group.name} value={group.name}>
              <Accordion.Control>
                <Group gap="sm" wrap="nowrap">
                  <Text fw={600} fz="sm" style={{ minWidth: 0 }} truncate>
                    {t(`permissions.group.${group.name}`, { defaultValue: group.name })}
                  </Text>
                  <Badge variant="light" color="gray" size="sm" style={{ flexShrink: 0 }}>
                    {t('permissions.groupCount', { set: group.set, total: group.total })}
                  </Badge>
                </Group>
              </Accordion.Control>
              <Accordion.Panel>
                <Stack gap={2}>
                  {group.entries.map((entry) => (
                    <PermissionRow
                      key={entry.key}
                      entry={entry}
                      value={effectFor(coverage, entry.key)}
                      notes={notesFor(coverage, entry.key)}
                      deniedElsewhere={isOverriddenByDeny(coverage, entry.key)}
                      effective={effectiveKeys?.has(entry.key)}
                      busy={pendingKeys.has(entry.key)}
                      disabled={disabled}
                      onChange={(next) => onChange(entry.key, next)}
                    />
                  ))}
                </Stack>
              </Accordion.Panel>
            </Accordion.Item>
          ))}
        </Accordion>
      )}
    </Stack>
  )
}
