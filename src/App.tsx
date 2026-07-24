import { ModalsProvider } from '@mantine/modals'
import { Notifications } from '@mantine/notifications'
import { NavigationProgress } from '@mantine/nprogress'
import { QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { AuthProvider } from 'react-oidc-context'
import { RouterProvider } from 'react-router'

import { AppearanceProvider } from '@/appearance/AppearanceProvider'
import { onSigninCallback, userManager } from '@/auth/userManager'
import { queryClient } from '@/queryClient'
import { router } from '@/router'

function App() {
  return (
    <AuthProvider userManager={userManager} onSigninCallback={onSigninCallback}>
      {/* AppearanceProvider owns the theme and renders MantineProvider itself. */}
      <AppearanceProvider>
        <QueryClientProvider client={queryClient}>
          <ModalsProvider>
            <Notifications position="top-right" />
            <NavigationProgress />
            <RouterProvider router={router} />
          </ModalsProvider>
          <ReactQueryDevtools initialIsOpen={false} />
        </QueryClientProvider>
      </AppearanceProvider>
    </AuthProvider>
  )
}

export default App
