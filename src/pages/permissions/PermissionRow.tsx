import { Badge, Group, Stack, Text, ThemeIcon, Tooltip } from '@mantine/core'
import { IconAlertTriangle, IconCheck, IconX } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

import type { PermissionEntry } from '@/auth/authz/glob'
import { EffectControl, type EffectValue } from './EffectControl'
import { isKnownEffect } from '@/api/authz-admin'
import type { ProvenanceNote } from './provenance'

/** Method colours, so the verb is scannable down a long list. */
const METHOD_COLOR: Record<string, string> = {
  GET: 'blue',
  POST: 'teal',
  PUT: 'teal',
  PATCH: 'yellow',
  DELETE: 'red',
  CAP: 'grape',
}

function useNoteText() {
  const { t } = useTranslation()

  // One key per (source, effect) pair rather than interpolating "allowed" or
  // "denied" into a sentence: the three locales put the verb in different
  // places, and a translator cannot fix a sentence assembled at runtime.
  return (note: ProvenanceNote): string => {
    // An effect this build does not know has no sentence written for it, so say
    // what the grant is and quote the effect verbatim. The old ternary called
    // anything that was not ALLOW a denial, which for a third effect would have
    // asserted the opposite of the truth in fluent prose.
    if (!isKnownEffect(note.effect)) {
      const scope = note.kind === 'everyoneKey' ? '' : ` ${note.pattern}`
      return `${note.effect}${scope}`
    }
    const suffix = note.effect === 'ALLOW' ? 'Allow' : 'Deny'
    switch (note.kind) {
      case 'everyoneKey':
        return t(`permissions.provenance.everyone${suffix}`)
      case 'ownPattern':
        return t(`permissions.provenance.ownPattern${suffix}`, { pattern: note.pattern })
      case 'everyonePattern':
        return t(`permissions.provenance.everyonePattern${suffix}`, { pattern: note.pattern })
    }
  }
}

export function PermissionRow({
  entry,
  value,
  notes,
  deniedElsewhere,
  effective,
  busy,
  disabled,
  onChange,
}: {
  entry: PermissionEntry
  value: EffectValue
  notes: readonly ProvenanceNote[]
  /** A DENY is in play alongside an ALLOW, so the server will refuse. */
  deniedElsewhere: boolean
  /**
   * Whether the subject holds this permission right now, when the server can
   * tell us. Only the per-user view has this — it comes from the resolved
   * `keys` list rather than from anything computed here.
   */
  effective?: boolean
  busy?: boolean
  disabled?: boolean
  onChange: (value: EffectValue) => void
}) {
  const { t } = useTranslation()
  const noteText = useNoteText()

  return (
    <Group justify="space-between" wrap="nowrap" gap="sm" px="xs" py={8}>
      {/* min-width: 0 or a long path template refuses to shrink and pushes the
          control off a narrow screen. */}
      <Stack gap={2} style={{ minWidth: 0, flex: 1 }}>
        <Group gap={6} wrap="nowrap">
          {effective !== undefined && (
            <Tooltip
              label={effective ? t('permissions.effectiveYes') : t('permissions.effectiveNo')}
              withArrow
            >
              <ThemeIcon
                size={16}
                radius="xl"
                variant="light"
                color={effective ? 'teal' : 'gray'}
                aria-label={effective ? t('permissions.effectiveYes') : t('permissions.effectiveNo')}
              >
                {effective ? <IconCheck size={11} /> : <IconX size={11} />}
              </ThemeIcon>
            </Tooltip>
          )}
          <Badge
            size="xs"
            variant="light"
            color={METHOD_COLOR[entry.method] ?? 'gray'}
            style={{ flexShrink: 0 }}
          >
            {entry.method}
          </Badge>
          <Text fz="sm" style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
            {entry.path}
          </Text>
        </Group>

        {notes.map((note, index) => (
          <Text key={index} fz="xs" c="dimmed" style={{ overflowWrap: 'anywhere' }}>
            {noteText(note)}
          </Text>
        ))}

        {deniedElsewhere && (
          <Group gap={4} wrap="nowrap">
            <IconAlertTriangle size={13} style={{ flexShrink: 0 }} />
            <Text fz="xs" c="orange" style={{ minWidth: 0 }}>
              {t('permissions.denyWins')}
            </Text>
          </Group>
        )}
      </Stack>

      <div style={{ flexShrink: 0 }}>
        <EffectControl value={value} onChange={onChange} disabled={disabled} busy={busy} />
      </div>
    </Group>
  )
}
