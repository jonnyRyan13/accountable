import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { ApiError } from './api/client'
import { AuthGate } from './auth/AuthGate'
import { getSession, subscribe } from './auth/session'
import { Shell } from './components/Shell'
import { ToastProvider } from './components/Toast'
import { ContactPage } from './pages/ContactPage'
import { Contacts } from './pages/Contacts'
import { Dashboard } from './pages/Dashboard'
import { DealPage } from './pages/DealPage'
import { Deals } from './pages/Deals'
import { OrganizationPage } from './pages/OrganizationPage'
import { Organizations } from './pages/Organizations'
import { Pipeline } from './pages/Pipeline'
import { Placeholder } from './pages/Placeholder'

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // A missing record or a refused request won't get better by asking again.
        retry: (failures, error) =>
          failures < 1 && !(error instanceof ApiError && error.status < 500 && error.status > 0),
        refetchOnWindowFocus: false,
      },
    },
  })
}

export default function App() {
  const [queryClient] = useState(makeQueryClient)
  // The saved data was fetched for whoever was signed in, so it goes when they sign out.
  useEffect(
    () =>
      subscribe(() => {
        if (getSession().status === 'signed-out') queryClient.clear()
      }),
    [queryClient],
  )
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthGate>
          {/* Inside the gate, so signing out takes any message away with it: an "Undo" must not
              be left on the sign-in screen for the next person (AUTH-6). */}
          <ToastProvider>
            <Routes>
              <Route element={<Shell />}>
                <Route index element={<Dashboard />} />
                <Route path="organizations" element={<Organizations />} />
                <Route path="organizations/:id" element={<OrganizationPage />} />
                <Route path="contacts" element={<Contacts />} />
                <Route path="contacts/:id" element={<ContactPage />} />
                <Route path="deals" element={<Deals />} />
                <Route path="deals/:id" element={<DealPage />} />
                <Route path="pipeline" element={<Pipeline />} />
                <Route path="*" element={<Placeholder title="Page not found" />} />
              </Route>
            </Routes>
          </ToastProvider>
        </AuthGate>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
