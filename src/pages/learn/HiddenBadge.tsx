import { Badge } from '@mantine/core'
import { IconEyeOff } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'

/**
 * Marks a row learners cannot see.
 *
 * Renders nothing when the content is visible: enabled is the default and the
 * ordinary case, so saying it on every row would be noise. Only the exception
 * is worth a badge — the same rule the Downloadable badge follows.
 */
export function HiddenBadge({ isEnable }: { isEnable?: boolean }) {
  const { t } = useTranslation()

  if (isEnable !== false) return null

  return (
    <Badge size="xs" variant="light" color="gray" leftSection={<IconEyeOff size={11} />}>
      {t('learn.hiddenBadge')}
    </Badge>
  )
}
