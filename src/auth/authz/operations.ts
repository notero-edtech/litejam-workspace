import type { DefaultApi, RouteGuardResourceEnum } from '@notero/litejam-api-client'

/**
 * Every server operation this app can name.
 *
 * Derived from the generated client rather than hand-listed: `keyof` sees only
 * public members, and `BaseAPI` declares its three fields (`configuration`,
 * `basePath`, `axios`) as `protected`, so this resolves to exactly the client's
 * method names — 105 of them at the pinned commit, matching `GET
 * /v1/authz/routes` one for one in both directions.
 *
 * The practical effect: a renamed or removed operation is a compile error at
 * every `can()` call site, for free, the moment the client is bumped.
 */
export type OperationId = keyof DefaultApi

/**
 * Non-endpoint permissions the server declares, from the `capabilities` half of
 * the manifest. No generated type covers these — they are catalogue rows, not
 * schema — so they are hand-listed and checked against the live manifest in the
 * DEV drift warning in `manifest.ts`.
 */
export const CAPABILITIES = {
  learnManageAny: 'CAP /learn/manage-any',
  eventsUserChannelAny: 'CAP /events/user-channel-any',
} as const

export type CapabilityKey = (typeof CAPABILITIES)[keyof typeof CAPABILITIES]

/**
 * Which capability bypasses the `owner` guard for which resource.
 *
 * The server documents the bypass as "a grantable capability key rather than a
 * role" — so this is the whole mechanism by which someone edits content they do
 * not own. `null` means the guard has no bypass and ownership is absolute.
 */
export const OWNER_BYPASS: Record<RouteGuardResourceEnum, CapabilityKey | null> = {
  learn: CAPABILITIES.learnManageAny,
  post: null,
  comment: null,
}
