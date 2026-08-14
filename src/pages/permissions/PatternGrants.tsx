import { useState } from 'react'
import { ActionIcon, Badge, Group, Paper, Select, Stack, Text, TextInput } from '@mantine/core'
import { IconPlus, IconTrash } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

import type { AuthzGrant, GrantEffect } from '@/api/authz-admin'
import { Restricted } from '@/auth/Restricted'
import type { OperationId } from '@/auth/authz/operations'
import type { PermissionScopeApi } from './usePermissionScope'

/**
 * Grants that name a glob rather than one endpoint — the "custom permission"
 * half of the editor.
 *
 * These are kept apart from the per-endpoint toggles on purpose. A glob can
 * cover dozens of rows at once, so folding it into those toggles would mean a
 * single click quietly rewriting a rule that spans the whole catalogue. Here it
 * stays one visible line that can be read and removed as a unit.
 *
 * `covers` is the server's own count of how many live endpoints the glob
 * resolves to, which is the only honest answer to "what did I just grant".
 */
export function PatternGrants({
  grants,
  scope,
  grantOperation,
  revokeOperation,
}: {
  grants: AuthzGrant[]
  scope: PermissionScopeApi
  grantOperation: OperationId
  revokeOperation: OperationId
}) {
  const { t } = useTranslation()
  const [pattern, setPattern] = useState('')
  const [effect, setEffect] = useState<GrantEffect>('ALLOW')

  const effectData = [
    { value: 'ALLOW', label: t('permissions.effect.allow') },
    { value: 'DENY', label: t('permissions.effect.deny') },
  ]

  const submit = () => {
    const trimmed = pattern.trim()
    if (!trimmed) return
    scope.setPattern(trimmed, effect)
    setPattern('')
  }

  return (
    <Stack gap="sm">
      <div>
        <Text fw={600} mb={4}>
          {t('permissions.patternsTitle')}
        </Text>
        <Text c="dimmed" fz="sm">
          {t('permissions.patternsHelp')}
        </Text>
      </div>

      <Paper p={grants.length > 0 ? 'xs' : 'md'}>
        {grants.length === 0 ? (
          <Text c="dimmed" fz="sm" ta="center">
            {t('permissions.noPatterns')}
          </Text>
        ) : (
          <Stack gap={2}>
            {grants.map((grant) => (
              <Group key={grant.id} justify="space-between" wrap="nowrap" gap="sm" px="xs" py={6}>
                <Group gap="xs" wrap="nowrap" style={{ minWidth: 0, flex: 1 }}>
                  <Badge
                    size="xs"
                    variant="light"
                    color={
                      grant.effect === 'ALLOW' ? 'teal' : grant.effect === 'DENY' ? 'red' : 'gray'
                    }
                    style={{ flexShrink: 0 }}
                  >
                    {/* Neutral grey and the raw word for an effect this build does
                        not know, rather than asserting it is a denial. */}
                    {grant.effect === 'ALLOW'
                      ? t('permissions.effect.allow')
                      : grant.effect === 'DENY'
                        ? t('permissions.effect.deny')
                        : grant.effect}
                  </Badge>
                  <Text fz="sm" ff="monospace" style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                    {grant.pattern}
                  </Text>
                </Group>
                <Group gap="xs" wrap="nowrap" style={{ flexShrink: 0 }}>
                  <Text fz="xs" c="dimmed">
                    {t('permissions.covers', { count: grant.covers })}
                  </Text>
                  <Restricted operation={revokeOperation}>
                    <ActionIcon
                      variant="subtle"
                      color="red"
                      size="sm"
                      aria-label={t('permissions.removePattern', { pattern: grant.pattern })}
                      loading={scope.pending.has(grant.pattern ?? '')}
                      onClick={() => grant.pattern && scope.removePattern(grant.pattern)}
                    >
                      <IconTrash size={16} />
                    </ActionIcon>
                  </Restricted>
                </Group>
              </Group>
            ))}
          </Stack>
        )}
      </Paper>

      {/* flex: 1 plus min-width: 0, or the input keeps its intrinsic width and
          pushes the button off a 360px screen. */}
      <Group gap="xs" wrap="nowrap">
        <TextInput
          aria-label={t('permissions.newPatternLabel')}
          placeholder={t('permissions.newPatternPlaceholder')}
          size="xs"
          style={{ flex: 1, minWidth: 0 }}
          value={pattern}
          onChange={(event) => setPattern(event.currentTarget.value)}
          // This row is not inside a form, so Enter has nothing else to act on.
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return
            event.preventDefault()
            submit()
          }}
        />
        <Select
          size="xs"
          w={104}
          allowDeselect={false}
          comboboxProps={{ withinPortal: true }}
          aria-label={t('permissions.newPatternEffect')}
          data={effectData}
          value={effect}
          onChange={(next) => next && setEffect(next as GrantEffect)}
          style={{ flexShrink: 0 }}
        />
        <Restricted operation={grantOperation}>
          <ActionIcon
            variant="light"
            size="input-xs"
            aria-label={t('permissions.addPattern')}
            disabled={!pattern.trim()}
            loading={scope.pending.has(pattern.trim())}
            onClick={submit}
          >
            <IconPlus size={16} />
          </ActionIcon>
        </Restricted>
      </Group>
    </Stack>
  )
}
