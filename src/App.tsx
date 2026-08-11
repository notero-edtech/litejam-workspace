import { ModalsProvider } from '@mantine/modals'
import { Notifications } from '@mantine/notifications'
import { NavigationProgress } from '@mantine/nprogress'
import { QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider } from 'react-oidc-context'
import { RouterProvider } from 'react-router'

import { AppearanceProvider } from '@/appearance/AppearanceProvider'
import { AuthzProvider } from '@/auth/authz/AuthzProvider'
import { onSigninCallback, userManager } from '@/auth/userManager'
import { queryClient } from '@/queryClient'
import { router } from '@/router'

function App() {
  return (
    <AuthProvider userManager={userManager} onSigninCallback={onSigninCallback}>
      {/* AppearanceProvider owns the theme and renders MantineProvider itself. */}
      <AppearanceProvider>
        <QueryClientProvider client={queryClient}>
          {/* Above ModalsProvider, not inside the router: Mantine renders modal
              content here rather than at the call site, so permissions have to
              be in scope at this level or nothing shown in a modal can read
              them. The gate that waits for the fetch is RequireAuthz. */}
          <AuthzProvider>
            <ModalsProvider>
              <Notifications position="top-right" />
              <NavigationProgress />
              <RouterProvider router={router} />
            </ModalsProvider>
          </AuthzProvider>
        </QueryClientProvider>
      </AppearanceProvider>
    </AuthProvider>
  )
}

export default App
