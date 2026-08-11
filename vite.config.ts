import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

const pkg = JSON.parse(
  readFileSync(fileURLToPath(new URL('./package.json', import.meta.url)), 'utf8'),
) as {
  name: string
  version: string
  dependencies: Record<string, string>
  devDependencies: Record<string, string>
}

/** Surfaced on the Settings > About panel. */
const appInfo = {
  name: pkg.name,
  version: pkg.version,
  buildTime: new Date().toISOString(),
  deps: {
    react: pkg.dependencies.react,
    mantine: pkg.dependencies['@mantine/core'],
    reactRouter: pkg.dependencies['react-router'],
    vite: pkg.devDependencies.vite,
  },
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')

  /**
   * The same base the app calls (see src/api/client.ts). Only a path can be
   * proxied — an absolute URL means the browser talks to the backend directly,
   * so there is nothing for the dev server to forward.
   */
  const baseApiUrl = env.VITE_BASE_API_URL
  const proxiedPrefix = baseApiUrl?.startsWith('/') ? baseApiUrl : null

  if (proxiedPrefix && !env.VITE_API_PROXY_TARGET) {
    throw new Error(
      `VITE_BASE_API_URL is "${baseApiUrl}", so VITE_API_PROXY_TARGET must say which backend to forward it to — see .env`,
    )
  }

  return {
    plugins: [react()],
    define: {
      __APP_INFO__: JSON.stringify(appInfo),
    },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      // Keycloak only has http://localhost:5173/* registered as a valid redirect
      // URI, so fail loudly rather than silently moving to another port.
      port: 5173,
      strictPort: true,
      allowedHosts: ['harry-port-5173.lifenovelstudio.com'],
      // No hot reload: edits land only on a manual browser refresh, so the page
      // never re-mounts under you mid-task.
      hmr: false,
      proxy: proxiedPrefix
        ? {
            [`^${proxiedPrefix}`]: {
              target: env.VITE_API_PROXY_TARGET,
              changeOrigin: true,
              rewrite: (path) => path.slice(proxiedPrefix.length),
            },
            // Local `python -m http.server` for scratch files.
            '^/python': {
              target: 'http://localhost:8000',
              changeOrigin: true,
              rewrite: (path) => path.replace(/^\/python/, '') || '/',
              // The backend redirects a directory to its own absolute path
              // (`/foo` -> `/foo/`), which no longer carries the prefix we just
              // stripped — so the browser would follow it back into the SPA.
              configure: (proxy) => {
                proxy.on('proxyRes', (proxyRes) => {
                  const location = proxyRes.headers.location
                  if (location?.startsWith('/')) {
                    proxyRes.headers.location = `/python${location}`
                  }
                })
              },
            },
          }
        : undefined,
    },
  }
})
