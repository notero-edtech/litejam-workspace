import { Select, SegmentedControl } from '@mantine/core'
import { useTranslation } from 'react-i18next'

import type { GrantEffect } from '@/api/authz-admin'

/** `null` means no grant of its own — the row inherits whatever else applies. */
export type EffectValue = GrantEffect | null

const NONE = 'NONE'

/**
 * The allow / deny / none control for one permission.
 *
 * Three labels are short enough to sit side by side on a phone, but the widest
 * of them plus a long endpoint path is not, so the same swap the media source
 * picker uses applies here: a segmented control from `sm` up, a select below it.
 */
export function EffectControl({
  value,
  onChange,
  disabled,
  busy,
}: {
  value: EffectValue
  onChange: (value: EffectValue) => void
  disabled?: boolean
  /** True while this row's own mutation is in flight. */
  busy?: boolean
}) {
  const { t } = useTranslation()

  const data = [
    { value: 'ALLOW', label: t('permissions.effect.allow') },
    { value: 'DENY', label: t('permissions.effect.deny') },
    { value: NONE, label: t('permissions.effect.none') },
  ]

  const current = value ?? NONE
  const select = (next: string) => onChange(next === NONE ? null : (next as GrantEffect))

  return (
    <>
      <SegmentedControl
        size="xs"
        visibleFrom="sm"
        data={data}
        value={current}
        onChange={select}
        disabled={disabled || busy}
      />
      <Select
        hiddenFrom="sm"
        size="xs"
        w={116}
        allowDeselect={false}
        comboboxProps={{ withinPortal: true }}
        data={data}
        value={current}
        onChange={(next) => next && select(next)}
        disabled={disabled || busy}
      />
    </>
  )
}
