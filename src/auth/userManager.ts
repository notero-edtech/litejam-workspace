import { UserManager, type User } from 'oidc-client-ts'

import {
  INTENDED_SUB_KEY,
  MISMATCH_KEY,
  loadProfiles,
  rememberProfile,
  type SigninMismatch,
} from '@/auth/profiles'

/**
 * Single UserManager instance for the whole app.
 *
 * It is created here rather than letting `<AuthProvider>` build one internally
 * so that non-React modules — `apiFetch()` in src/api/client.ts — can read the
 * current access token without going through React context.
 *
 * oidc-client-ts defaults already match what we want:
 * PKCE on for the code flow, `automaticSilentRenew` on (via the refresh token
 * grant, since Keycloak issues refresh tokens — no hidden iframe involved),
 * `monitorSession` off, and sessionStorage as the user store.
 */
export const userManager = new UserManager({
  authority: `${import.meta.env.VITE_KEYCLOAK_URL}/realms/${import.meta.env.VITE_KEYCLOAK_REALM}`,
  client_id: import.meta.env.VITE_KEYCLOAK_CLIENT_ID,
  redirect_uri: `${window.location.origin}/`,
  post_logout_redirect_uri: `${window.location.origin}/`,
  response_type: 'code',
  scope: 'openid profile email',
})

/** Where to send the user after a successful sign-in round trip. */
export const RETURN_TO_KEY = 'auth:returnTo'

/**
 * Runs once the authorization code has been exchanged: save the account to the
 * profile picker, flag the case where Keycloak handed back a different account
 * than the one requested, and strip `?code=&state=` from the URL.
 *
 * Keycloak ignores `login_hint` while an SSO session is live, so asking for
 * account B with a session for A silently returns A. The flag is surfaced as a
 * notification after mount rather than here, because `<Notifications />` has
 * not rendered yet at this point.
 */
export function onSigninCallback(user: User | undefined): void {
  if (user) {
    const intended = sessionStorage.getItem(INTENDED_SUB_KEY)
    const actualSub = user.profile.sub

    if (intended && intended !== actualSub) {
      const requested = loadProfiles().find((p) => p.sub === intended)
      const mismatch: SigninMismatch = {
        requestedName: requested?.name ?? 'the selected account',
        actualName: user.profile.name ?? user.profile.preferred_username ?? 'another account',
      }
      sessionStorage.setItem(MISMATCH_KEY, JSON.stringify(mismatch))
    }

    rememberProfile(user)
  }

  sessionStorage.removeItem(INTENDED_SUB_KEY)
  window.history.replaceState({}, document.title, window.location.pathname)
}

/**
 * Access token for outgoing API calls, or null when signed out.
 *
 * `getUser()` also returns expired users, so renew explicitly in that case
 * instead of sending a token the backend will reject.
 */
export async function getAccessToken(): Promise<string | null> {
  const user = await userManager.getUser()

  if (user && !user.expired) {
    return user.access_token
  }

  const renewed = await userManager.signinSilent().catch(() => null)
  return renewed?.access_token ?? null
}
