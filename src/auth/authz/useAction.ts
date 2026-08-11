import { notifications } from '@mantine/notifications'
import type { UseMutationResult } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'

import { errorMessage } from '@/api/client'
import type { OperationId } from './operations'
import { useAuthz } from './useAuthz'

export interface ActionSpec<TVariables, TData, TError = Error> {
  /** The server operation this action performs. */
  operation: OperationId
  /** Owner of the resource, for owner-guarded operations. */
  ownerUid?: string | null
  /**
   * The mutation from `src/api/*`. Passed in rather than created here so cache
   * invalidation stays where the rest of the query layer can see it.
   */
  mutation: UseMutationResult<TData, TError, TVariables>
  variables: TVariables
  notify: { successTitle: string; successMessage?: string; failureTitle: string }
  /** Opens a confirmation and calls `run` on confirm. Omit for no confirmation. */
  confirm?: (run: () => void) => void
  onDone?: (data: TData) => void
}

export interface Action {
  /** Runs the action. A no-op when not allowed or already in flight. */
  run: () => void
  allowed: boolean
  pending: boolean
  /** Localised "why not", or undefined when allowed. */
  reason?: string
}

/**
 * Binds a permission, a mutation, an optional confirmation and the success and
 * failure notifications into one callable action.
 *
 * This is where the teal-success / red-failure notification pair lives, which
 * keeps the house rule that `src/api/*` declares no `onError` and shows no
 * notifications, while removing the copy of that pair from every call site.
 *
 * A hook rather than a component because the per-container wrappers need both
 * the action *and* their own JSX; a component would have to hand the action
 * back through a render prop.
 */
export function useAction<TVariables, TData, TError = Error>(
  spec: ActionSpec<TVariables, TData, TError>,
): Action {
  const { t } = useTranslation()
  const { verdict } = useAuthz()

  const decision = verdict(spec.operation, { ownerUid: spec.ownerUid })
  const pending = spec.mutation.isPending

  const perform = () => {
    spec.mutation.mutate(spec.variables, {
      onSuccess: (data) => {
        notifications.show({
          title: spec.notify.successTitle,
          message: spec.notify.successMessage,
          color: 'teal',
        })
        spec.onDone?.(data)
      },
      onError: (error) =>
        notifications.show({
          title: spec.notify.failureTitle,
          message: errorMessage(error),
          color: 'red',
        }),
    })
  }

  return {
    allowed: decision.allowed,
    pending,
    reason: decision.allowed ? undefined : t(`authz.reason.${decision.reason}`),
    // Belt to the Restricted wrapper's braces: that swallows the click before
    // it reaches here, but an action must not depend on being wrapped to be safe.
    run: () => {
      if (!decision.allowed || pending) return
      if (spec.confirm) spec.confirm(perform)
      else perform()
    },
  }
}
