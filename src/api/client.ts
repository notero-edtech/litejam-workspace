import { Configuration, DefaultApi } from '@notero/litejam-api-client'
import axios, { AxiosError } from 'axios'

import { getAccessToken } from '@/auth/userManager'
import i18n from '@/i18n'

/**
 * Where the backend lives from the browser's point of view, from
 * `VITE_BASE_API_URL`.
 *
 * When it is a path (the default `/api`), the Vite dev proxy — which reads the
 * same variable, see vite.config.ts — forwards `/api/*` to the backend with the
 * prefix stripped, so `/v1/user` here reaches `<backend>/v1/user`. Proxying
 * keeps the browser same-origin, which avoids CORS preflights on the
 * Authorization header. An absolute URL bypasses the proxy and calls the
 * backend directly, which then has to allow this origin via CORS.
 */
const BASE_PATH = import.meta.env.VITE_BASE_API_URL

// Empty means every request would fall back to the generated client's
// compiled-in production host (see below) — loud failure beats silently
// talking to production from a dev build.
if (!BASE_PATH) {
  throw new Error('VITE_BASE_API_URL is not set — see .env')
}

/**
 * Axios instance for the backend.
 *
 * The caller's Keycloak access token is attached as a Bearer token when there is
 * a live session, and non-2xx responses are normalised into `ApiError`.
 */
export const api = axios.create({
  baseURL: BASE_PATH,
  headers: { 'Content-Type': 'application/json' },
})

/**
 * The generated OpenAPI client (`@notero/litejam-api-client`), bound to the
 * axios instance above so every call inherits the interceptors below. This is
 * the only place requests are constructed — no module should hand-write a URL.
 *
 * `baseURL` on the instance is load-bearing, not decorative. The generated
 * `createRequestFunction` prefixes the path with `configuration.basePath` *only*
 * when the axios instance has no `baseURL` of its own, and the client's own
 * compiled-in default points at the production host
 * (https://litejam-api.lifenovelstudio.com). Drop `baseURL` and dev traffic
 * silently retargets production, so both are pinned to the same constant.
 *
 * `accessToken` is deliberately left unset: the request interceptor already
 * attaches the Bearer header for every request, generated or not, and having two
 * sources for one header is how they drift.
 */
export const hendrix = new DefaultApi(new Configuration({ basePath: BASE_PATH }), BASE_PATH, api)

/**
 * Make a signed file URL (`fileUrl`, `fileUploadCoverUrl`) fetchable.
 *
 * The backend hands these back host-less — `/v1/file/<bucket>/<id>?x-sig=…` —
 * so they need our API base in front to resolve against the right backend
 * instead of the dev server's own origin. Anything that already carries a host
 * (`https://…`, or protocol-relative `//…`) is a complete URL and is returned
 * untouched. The signed query params ride along either way.
 */
export function resolveFileUrl(fileUrl: string): string {
  if (/^[a-z][a-z\d+\-.]*:/i.test(fileUrl) || fileUrl.startsWith('//')) return fileUrl
  const base = BASE_PATH.endsWith('/') ? BASE_PATH.slice(0, -1) : BASE_PATH
  return fileUrl.startsWith('/') ? `${base}${fileUrl}` : `${base}/${fileUrl}`
}

export class ApiError extends Error {
  readonly status: number
  readonly body: unknown

  constructor(status: number, body: unknown, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.body = body
  }
}

/**
 * Best available human-readable text for an error.
 *
 * The backend answers with `{ error, message }` (the message is localised), so
 * prefer that over axios' generic "Request failed with status code 403".
 */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const body = error.body
    if (typeof body === 'object' && body !== null) {
      const message = (body as { message?: unknown }).message
      if (typeof message === 'string' && message) return message
    }
    return error.message
  }
  return error instanceof Error ? error.message : 'Unknown error'
}

api.interceptors.request.use(async (config) => {
  const token = await getAccessToken()
  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`)
  }
  // The backend localises what it sends back — both the `message` on an error
  // and the readiness violations — off this header. Without it every response
  // arrives in the server's default language while the UI is in the user's,
  // which is what `errorMessage` below has quietly been showing all along.
  config.headers.set('Accept-Language', i18n.language)
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (error instanceof AxiosError) {
      // `response` is absent for network failures and request timeouts.
      const status = error.response?.status ?? 0
      const body: unknown = error.response?.data ?? null
      throw new ApiError(status, body, error.response?.statusText || error.message)
    }
    throw error
  },
)
