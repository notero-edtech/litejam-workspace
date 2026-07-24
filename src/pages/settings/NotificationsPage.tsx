import { IconBell } from '@tabler/icons-react'

import { StubPanel } from '@/components/StubPanel'

export function NotificationsPage() {
  return (
    <StubPanel
      icon={IconBell}
      titleKey="settings.notifications.title"
      descriptionKey="settings.notifications.subtitle"
      itemKeys={[
        'settings.notifications.item1',
        'settings.notifications.item2',
        'settings.notifications.item3',
        'settings.notifications.item4',
      ]}
    />
  )
}
