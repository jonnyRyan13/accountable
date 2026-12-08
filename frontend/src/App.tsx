import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { ApiError } from './api/client'
import { Shell } from './components/Shell'
import { ToastProvider } from './components/Toast'
import { Contacts } from './pages/Contacts'
import { Organizations } from './pages/Organizations'
import { Placeholder } from './pages/Placeholder'

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // A missing record or a refused request won't get better by asking again.
        retry: (failures, error) => failures < 1 && !(error instanceof ApiError && error.status < 500 && error.status > 0),
        refetchOnWindowFocus: false,
      },
    },
  })
}

export default function App() {
  const [queryClient] = useState(makeQueryClient)
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<Shell />}>
              <Route index element={<Placeholder title="Dashboard" />} />
              <Route path="organizations" element={<Organizations />} />
              <Route path="organizations/:id" element={<Placeholder title="Organization" />} />
              <Route path="contacts" element={<Contacts />} />
              <Route path="contacts/:id" element={<Placeholder title="Contact" />} />
              <Route path="deals" element={<Placeholder title="Deals" />} />
              <Route path="deals/:id" element={<Placeholder title="Deal" />} />
              <Route path="pipeline" element={<Placeholder title="Pipeline" />} />
              <Route path="*" element={<Placeholder title="Page not found" />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  )
}
