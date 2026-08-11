import { useEffect, useState } from 'react'
import { AppShell, Burger, Group, NavLink, Text, UnstyledButton } from '@mantine/core'
import { useDisclosure, useOs } from '@mantine/hooks'
import { nprogress } from '@mantine/nprogress'
import { Spotlight, spotlight } from '@mantine/spotlight'
import { IconBolt, IconSearch } from '@tabler/icons-react'
import { Link, Outlet, useLocation, useNavigate, useNavigation } from 'react-router'

import { useAppearance } from '@/appearance/useAppearance'
import { WallpaperBackdrop } from '@/appearance/WallpaperBackdrop'
import { flattenNavItems, isNavItemActive, resolveNavItems } from '@/components/navigation'
import { Restricted } from '@/auth/Restricted'
import { useAuthz } from '@/auth/authz/useAuthz'
import { UserMenu } from '@/components/UserMenu'

import classes from './AppLayout.module.css'
import { useTranslation } from 'react-i18next'

export function AppLayout() {
  const [opened, { toggle, close }] = useDisclosure(false)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { state } = useNavigation()
  const os = useOs()
  const modKey = os === 'macos' ? '⌘' : 'Ctrl'
  const { wallpaperUrl } = useAppearance()
  const { t } = useTranslation()
  const { canAccessPath } = useAuthz()
  const navItems = resolveNavItems(canAccessPath)

  /**
   * Manual expand/collapse overrides. A branch with no entry here follows the
   * route, so navigating into a section opens it — but once the user toggles a
   * branch their choice wins. Derived during render on purpose: doing this with
   * an effect would trip `react-hooks/set-state-in-effect`.
   */
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({})
  const toggleSection = (key: string, currentlyOpen: boolean) =>
    setOpenSections((prev) => ({ ...prev, [key]: !currentlyOpen }))

  // Show the top progress bar while the next route's chunk is loading.
  useEffect(() => {
    if (state === 'idle') nprogress.complete()
    else nprogress.start()
  }, [state])

  return (
    <>
      <WallpaperBackdrop />
      <AppShell
        header={{ height: 60 }}
        navbar={{ width: 260, breakpoint: 'sm', collapsed: { mobile: !opened } }}
        padding="md"
        classNames={{
          root: `${classes.shell} ${wallpaperUrl ? classes.hasWallpaper : ''}`,
          header: classes.header,
          navbar: classes.navbar,
          main: classes.main,
        }}
      >
        <AppShell.Header>
          <Group h="100%" px="md" justify="space-between">
            <Group gap="xs">
              <Burger
                opened={opened}
                onClick={toggle}
                hiddenFrom="sm"
                size="sm"
                aria-label={t('nav.toggleNavigation')}
              />
              <IconBolt size={22} color="var(--mantine-primary-color-filled)" />
              <Text fw={700} fz="lg">
                litejam
              </Text>
            </Group>
            <Group gap="xs">
              <UnstyledButton
                onClick={spotlight.open}
                aria-label={t('nav.openSearch')}
                style={{ display: 'flex' }}
              >
                <Group
                  gap={6}
                  px="sm"
                  py={6}
                  style={{
                    border: '1px solid var(--mantine-color-default-border)',
                    borderRadius: 'var(--mantine-radius-md)',
                  }}
                >
                  <IconSearch size={15} />
                  <Text fz="sm" c="dimmed" visibleFrom="xs">
                    {t('nav.search')}
                  </Text>
                  <Text fz="xs" c="dimmed" visibleFrom="sm">
                    {modKey} K
                  </Text>
                </Group>
              </UnstyledButton>
              <UserMenu />
            </Group>
          </Group>
        </AppShell.Header>

        <AppShell.Navbar p="sm">
          {navItems
            .filter((item) => !item.hidden)
            .map((item) => {
              if (!item.children) {
                // A page the role can't open is shown disabled with a tooltip
                // (see Restricted) rather than dropped from the sidebar.
                const link = (
                  <NavLink
                    key={item.to}
                    component={Link}
                    to={item.to}
                    label={t(item.labelKey)}
                    leftSection={<item.icon size={18} />}
                    active={isNavItemActive(item, pathname)}
                    onClick={close}
                    mb={4}
                  />
                )
                return item.accessible ? (
                  link
                ) : (
                  <Restricted key={item.to} path={item.to}>
                    {link}
                  </Restricted>
                )
              }

              const opened = openSections[item.to] ?? isNavItemActive(item, pathname)

              const branch = (
                <NavLink
                  key={item.to}
                  // A real button: Mantine's default anchor has no href here, so
                  // it would not be keyboard-operable.
                  component="button"
                  type="button"
                  label={t(item.labelKey)}
                  leftSection={<item.icon size={18} />}
                  opened={opened}
                  // A branch only expands — it never navigates, and it must not
                  // close the mobile drawer before its children are visible.
                  onClick={() => toggleSection(item.to, opened)}
                  childrenOffset={28}
                  mb={4}
                >
                  {/* Rendered conditionally rather than leaning on Collapse:
                      its height animation leaves the closed branch occupying
                      full height (fades to opacity 0 but keeps the space). */}
                  {opened &&
                    item.children.map((child) => {
                      const childLink = (
                        <NavLink
                          key={child.to}
                          component={Link}
                          to={child.to}
                          label={t(child.labelKey)}
                          leftSection={<child.icon size={16} />}
                          active={pathname === child.to}
                          onClick={close}
                        />
                      )
                      return child.accessible ? (
                        childLink
                      ) : (
                        <Restricted key={child.to} path={child.to}>
                          {childLink}
                        </Restricted>
                      )
                    })}
                </NavLink>
              )

              return item.accessible ? (
                branch
              ) : (
                <Restricted key={item.to} path={item.to}>
                  {branch}
                </Restricted>
              )
            })}
        </AppShell.Navbar>

        <AppShell.Main>
          <Outlet />
        </AppShell.Main>

        <Spotlight
          shortcut={['mod + K']}
          nothingFound={t('nav.nothingFound')}
          searchProps={{ leftSection: <IconSearch size={18} />, placeholder: t('nav.searchPlaceholder') }}
          actions={flattenNavItems(navItems).map((item) => ({
            id: item.to,
            label: t(item.labelKey),
            leftSection: <item.icon size={18} />,
            onClick: () => navigate(item.to),
          }))}
        />
      </AppShell>
    </>
  )
}
