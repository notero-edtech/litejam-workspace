import {
  IconAdjustments,
  IconBuilding,
  IconBell,
  IconInfoCircle,
  IconKey,
  IconLayoutDashboard,
  IconPalette,
  IconSchool,
  IconSettings,
  IconShieldLock,
  IconUserPlus,
  IconUsers,
  type Icon,
} from '@tabler/icons-react'

import { AUTHZ_PATH } from '@/auth/authz/pages'

export interface NavItem {
  /** i18n key — this module has no hooks, so components translate at render. */
  labelKey: string
  to: string
  icon: Icon
  /** Exclude from the sidebar but keep it reachable from the spotlight. */
  hidden?: boolean
  /**
   * Route prefix this item owns. When set, the sidebar link stays highlighted
   * for every path underneath it — `/settings` must stay active while the user
   * is on `/settings/appearance`.
   */
  section?: string
  /** Nested entries, rendered as an expandable branch in the sidebar. */
  children?: NavItem[]
}

export const NAV_ITEMS: NavItem[] = [
  { labelKey: 'nav.dashboard', to: '/', icon: IconLayoutDashboard },
  { labelKey: 'nav.users', to: '/users', icon: IconUsers },
  { labelKey: 'nav.newUser', to: '/users/new', icon: IconUserPlus, hidden: true },
  { labelKey: 'nav.organizations', to: '/organizations', icon: IconBuilding },
  // `section` keeps the entry lit on the role and user detail pages beneath it.
  { labelKey: 'nav.permissions', to: '/permissions', icon: IconShieldLock, section: '/permissions' },
  { labelKey: 'nav.learn', to: '/learn', icon: IconSchool },
  // Everyone's own permissions, as opposed to `/permissions`, which administers
  // other people's. Open to every account, so it never renders disabled.
  { labelKey: 'nav.authz', to: AUTHZ_PATH, icon: IconKey },
  {
    labelKey: 'nav.settings',
    to: '/settings',
    icon: IconSettings,
    section: '/settings',
    children: [
      { labelKey: 'nav.appearance', to: '/settings/appearance', icon: IconPalette },
      { labelKey: 'nav.general', to: '/settings/general', icon: IconAdjustments },
      { labelKey: 'nav.notifications', to: '/settings/notifications', icon: IconBell },
      { labelKey: 'nav.about', to: '/settings/about', icon: IconInfoCircle },
    ],
  },
]

/** Whether `pathname` should light up this sidebar entry. */
export function isNavItemActive(item: NavItem, pathname: string): boolean {
  if (item.section) {
    return pathname === item.section || pathname.startsWith(`${item.section}/`)
  }
  return pathname === item.to
}

/** A nav entry paired with whether the caller may open it. */
export interface ResolvedNavItem extends NavItem {
  accessible: boolean
  children?: ResolvedNavItem[]
}

/**
 * The full nav tree annotated with `accessible` per node, rather than filtered.
 *
 * We deliberately keep entries the caller can't open so the sidebar can show
 * them disabled-with-a-reason instead of silently hiding them.
 *
 * The predicate is passed in rather than imported so this module stays free of
 * hooks; callers hand it `useAuthz().canAccessPath`, which is the same function
 * the route guard enforces with, so the sidebar and the guard cannot disagree.
 */
export function resolveNavItems(
  canAccessPath: (pathname: string) => boolean,
): ResolvedNavItem[] {
  const resolve = (items: NavItem[]): ResolvedNavItem[] =>
    items.map((item) => ({
      ...item,
      accessible: canAccessPath(item.to),
      children: item.children ? resolve(item.children) : undefined,
    }))

  return resolve(NAV_ITEMS)
}

/** Flattens the tree so the spotlight can offer nested entries directly. */
export function flattenNavItems<T extends NavItem>(items: T[]): T[] {
  return items.flatMap((item) =>
    item.children ? [item, ...flattenNavItems(item.children as T[])] : [item],
  )
}
