import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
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
export default defineConfig({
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
    proxy: {
      '^/api': {
        target: 'http://harry-port-3000.lifenovelstudio.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
})
