import type { User } from 'oidc-client-ts'

import { rolesFromAccessToken, type AppRole } from '@/auth/access'

/**
 * Accounts this browser has signed in with before, so /login can offer a
 * Facebook-style picker instead of a single opaque "Sign in" button.
 *
 * Only display data is kept — never tokens, never passwords. The list is
 * visible before authenticating, which is why it deliberately stores the
 * username rather than the email address.
 */
export interface SavedProfile {
  sub: string
  name: string
  username: string
  /** When this account was last signed in with. */
  lastUsedAt: number
  /** When this record was last written. Backfilled for older entries. */
  updatedAt?: number
  /** Outcome of the last sign-in: `denied` means authenticated but unauthorised. */
  status?: ProfileStatus
  /** Roles seen on the last sign-in, used to explain a `denied` status. */
  roles?: AppRole[]
}

export type ProfileStatus = 'ok' | 'denied'

const PROFILES_KEY = 'auth:profiles'
const MAX_PROFILES = 5

/** `sub` of the account currently holding the Keycloak SSO session. */
export const ACTIVE_SUB_KEY = 'auth:activeSub'
/** `sub` the user asked for on the login screen, checked once the callback lands. */
export const INTENDED_SUB_KEY = 'auth:intendedSub'
/** Set when the callback returned a different account than the one requested. */
export const MISMATCH_KEY = 'auth:signinMismatch'

export interface SigninMismatch {
  requestedName: string
  actualName: string
}

/** Two-letter avatar fallback — Keycloak's `claims_supported` has no `picture`. */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

function isProfile(value: unknown): value is SavedProfile {
  if (typeof value !== 'object' || value === null) return false
  const p = value as Record<string, unknown>
  return (
    typeof p.sub === 'string' &&
    typeof p.name === 'string' &&
    typeof p.username === 'string' &&
    typeof p.lastUsedAt === 'number'
  )
}

/** Most recently used first. Never throws — bad JSON just yields an empty list. */
export function loadProfiles(): SavedProfile[] {
  try {
    const raw = localStorage.getItem(PROFILES_KEY)
    if (!raw) return []

    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []

    const seen = new Set<string>()

    return (
      parsed
        // Validate before touching any field — the payload is user-editable.
        .filter(isProfile)
        // Sort first so that de-duplicating keeps the freshest entry per `sub`
        // rather than whichever happened to be stored first.
        .sort((a, b) => b.lastUsedAt - a.lastUsedAt)
        .filter((profile) => {
          if (seen.has(profile.sub)) return false
          seen.add(profile.sub)
          return true
        })
        .map((profile) => ({ ...profile, updatedAt: profile.updatedAt ?? profile.lastUsedAt }))
        .slice(0, MAX_PROFILES)
    )
  } catch {
    return []
  }
}

function save(profiles: SavedProfile[]): void {
  localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles.slice(0, MAX_PROFILES)))
}

export function getActiveSub(): string | null {
  return localStorage.getItem(ACTIVE_SUB_KEY)
}

/**
 * Record the signed-in account and mark it as the live SSO session.
 *
 * The roles are read here so the login screen can flag an account that signs in
 * fine but has no access, instead of the user rediscovering that every time.
 */
export function rememberProfile(user: User): void {
  const { sub, name, preferred_username: username } = user.profile
  if (!sub) return

  const roles = rolesFromAccessToken(user.access_token)
  const now = Date.now()

  const entry: SavedProfile = {
    sub,
    name: name ?? username ?? 'Account',
    username: username ?? '',
    lastUsedAt: now,
    updatedAt: now,
    status: roles.length > 0 ? 'ok' : 'denied',
    roles,
  }

  save([entry, ...loadProfiles().filter((p) => p.sub !== sub)])
  localStorage.setItem(ACTIVE_SUB_KEY, sub)
}

export function forgetProfile(sub: string): void {
  save(loadProfiles().filter((p) => p.sub !== sub))
}

/**
 * Called on sign-out. The profile stays in the list — like Facebook, signing
 * out should not make you retype who you are next time.
 */
export function clearActiveSub(): void {
  localStorage.removeItem(ACTIVE_SUB_KEY)
}
