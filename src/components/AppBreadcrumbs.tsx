import { Anchor, Breadcrumbs, Text } from '@mantine/core'
import { Link } from 'react-router'

export interface Crumb {
  label: string
  /** A route to link to. Omit for the current (last) crumb. */
  to?: string
}

/**
 * A breadcrumb trail for drill-down pages. Ancestor crumbs link, the current one
 * is plain dimmed text. Each crumb truncates and the row wraps, so a long name
 * or a deep path never pushes the layout wide (see the 360px rule in CLAUDE.md).
 */
export function AppBreadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <Breadcrumbs
      fz="sm"
      styles={{ root: { flexWrap: 'wrap', rowGap: 4 }, breadcrumb: { maxWidth: 220 } }}
    >
      {items.map((crumb, index) =>
        crumb.to ? (
          <Anchor key={index} component={Link} to={crumb.to} truncate>
            {crumb.label}
          </Anchor>
        ) : (
          <Text key={index} c="dimmed" truncate>
            {crumb.label}
          </Text>
        ),
      )}
    </Breadcrumbs>
  )
}
