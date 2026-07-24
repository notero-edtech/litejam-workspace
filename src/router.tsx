import { createBrowserRouter, Navigate } from 'react-router'

import { RequireAuth } from '@/auth/RequireAuth'
import { RequirePageAccess } from '@/auth/RequirePageAccess'
import { AppLayout } from '@/layouts/AppLayout'
import { ErrorPage } from '@/pages/ErrorPage'

/**
 * `/login` is the only public route; everything else sits behind RequireAuth.
 * Pages are code-split per route, and the navigation progress bar in AppLayout
 * is driven by the router's pending state while a chunk loads.
 */
export const router = createBrowserRouter([
  {
    path: 'login',
    errorElement: <ErrorPage />,
    lazy: {
      Component: async () => (await import('@/pages/LoginPage')).LoginPage,
    },
  },
  {
    element: <RequireAuth />,
    errorElement: <ErrorPage />,
    children: [
      {
        element: <AppLayout />,
        children: [
          {
            // Per-route role requirements live in auth/access.ts, not here.
            element: <RequirePageAccess />,
            children: [
              {
                index: true,
                lazy: {
                  Component: async () => (await import('@/pages/DashboardPage')).DashboardPage,
                },
              },
              {
                path: 'users',
                lazy: {
                  Component: async () => (await import('@/pages/UsersPage')).UsersPage,
                },
              },
              {
                path: 'users/new',
                lazy: {
                  Component: async () => (await import('@/pages/UserFormPage')).UserFormPage,
                },
              },
              {
                path: 'organizations',
                lazy: {
                  Component: async () =>
                    (await import('@/pages/organizations/OrganizationsPage')).OrganizationsPage,
                },
              },
              {
                path: 'organizations/:id',
                lazy: {
                  Component: async () =>
                    (await import('@/pages/organizations/OrganizationDetailPage'))
                      .OrganizationDetailPage,
                },
              },
              {
                path: 'learn',
                lazy: {
                  Component: async () => (await import('@/pages/learn/LearnPage')).LearnPage,
                },
              },
              {
                path: 'learn/:id',
                lazy: {
                  Component: async () =>
                    (await import('@/pages/learn/LearnDetailPage')).LearnDetailPage,
                },
              },
              {
                path: 'learn/:id/section/:lsId',
                lazy: {
                  Component: async () =>
                    (await import('@/pages/learn/LearnSectionDetailPage')).LearnSectionDetailPage,
                },
              },
              {
                path: 'learn/:id/section/:lsId/item/:lsiId',
                lazy: {
                  Component: async () =>
                    (await import('@/pages/learn/LearnSectionItemDetailPage'))
                      .LearnSectionItemDetailPage,
                },
              },
              {
                // No element: the sidebar tree is the navigation now, so this
                // is just a container and react-router renders the Outlet.
                path: 'settings',
                children: [
                  { index: true, element: <Navigate to="/settings/appearance" replace /> },
                  {
                    path: 'appearance',
                    lazy: {
                      Component: async () =>
                        (await import('@/pages/settings/AppearancePage')).AppearancePage,
                    },
                  },
                  {
                    path: 'general',
                    lazy: {
                      Component: async () =>
                        (await import('@/pages/settings/GeneralPage')).GeneralPage,
                    },
                  },
                  {
                    path: 'notifications',
                    lazy: {
                      Component: async () =>
                        (await import('@/pages/settings/NotificationsPage')).NotificationsPage,
                    },
                  },
                  {
                    path: 'about',
                    lazy: {
                      Component: async () => (await import('@/pages/settings/AboutPage')).AboutPage,
                    },
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
])
