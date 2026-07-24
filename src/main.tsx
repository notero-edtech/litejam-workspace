import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import '@mantine/core/styles.css'
import '@mantine/dates/styles.css'
import '@mantine/notifications/styles.css'
import '@mantine/charts/styles.css'
import '@mantine/nprogress/styles.css'
import '@mantine/spotlight/styles.css'
import 'mantine-datatable/styles.css'
import './index.css'

// Must run before the first render so the initial paint is already translated.
import './i18n'

import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
