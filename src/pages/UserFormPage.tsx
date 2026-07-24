import { IconUserPlus } from '@tabler/icons-react'

import { StubPanel } from '@/components/StubPanel'

/**
 * Placeholder until the API grows a create endpoint — the current spec has no
 * `POST /v1/user`, so there is nothing to submit to.
 */
export function UserFormPage() {
  return (
    <StubPanel
      icon={IconUserPlus}
      titleKey="users.newUserTitle"
      descriptionKey="users.newUserDescription"
      itemKeys={['users.newUserItem1', 'users.newUserItem2', 'users.newUserItem3']}
    />
  )
}
