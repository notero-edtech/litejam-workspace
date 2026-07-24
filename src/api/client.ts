import { Configuration, DefaultApi } from '@notero/litejam-api-client'
import axios, { AxiosError } from 'axios'

import { getAccessToken } from '@/auth/userManager'

/**
 * Where the backend lives from the browser's point of view.
 *
 * The Vite dev proxy (see vite.config.ts) forwards `/api/*` to the dev backend
 * at http://harry-port-3000.lifenovelstudio.com with the prefix stripped, so
 * `/v1/user` here reaches `harry-port-3000.lifenovelstudio.com/v1/user`.
 * Proxying keeps the browser same-origin, which avoids CORS preflights on the
 * Authorization header.
 */
const BASE_PATH = '/api'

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
 * The backend returns signed file URLs (`fileUrl`, `fileUploadCoverUrl`) with a
 * literal `$BASE_URL` placeholder. Rewrite it to our proxied API base so the URL
 * is well-formed and same-origin; the signed query params ride along untouched.
 */
export function resolveFileUrl(fileUrl: string): string {
  return fileUrl.replace('$BASE_URL', BASE_PATH)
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
