import { useAuthz } from '@/auth/authz/useAuthz'

/**
 * Whether this caller can change the Learn taxonomy at all.
 *
 * Every entry point to the attribute manager hides itself on a `false` here
 * rather than offering a disabled control. The usual house rule is the opposite
 * — show it greyed out and say why, so an operator learns what they are missing
 * — but a `creator` is not missing this: redefining the vocabulary is not part
 * of the job, and a permanently greyed button only advertises a door that will
 * never open for them. Every *other* gate in the app keeps the
 * disabled-with-reason behaviour.
 *
 * Any of the four is enough. They are four separate permissions, so someone
 * allowed to add options but not to define attributes still has real work to do
 * in there — gating the door on `upsertLearnAttribute` alone would lock them
 * out of it.
 *
 * `listLearnAttributes` is deliberately not in this list: reading the taxonomy
 * is `anonymous`, and tagging a Learn with existing values is ordinary creator
 * work. This gate is about *editing* the vocabulary, not using it.
 */
export function useCanManageLearnAttributes() {
  const { can } = useAuthz()

  return (
    can('upsertLearnAttribute') ||
    can('deleteLearnAttribute') ||
    can('upsertLearnAttributeOption') ||
    can('deleteLearnAttributeOption')
  )
}
