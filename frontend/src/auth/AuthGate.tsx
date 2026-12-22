// Shows the sign-in screen or the app (AUTH-1). It leaves the address alone, so after signing
// in the person lands on the page they asked for (AUTH-4, AUTH-5).

import { useEffect, useSyncExternalStore, type ReactNode } from 'react'
import { ErrorState, Loading } from '../components/States'
import { SignIn } from './SignIn'
import { getSession, start, subscribe } from './session'

export function AuthGate({ children }: { children: ReactNode }) {
  const session = useSyncExternalStore(subscribe, getSession)
  useEffect(() => {
    void start()
  }, [])

  if (session.status === 'signed-in') return children
  if (session.status === 'signed-out') return <SignIn people={session.people} />
  return (
    <main className="signin-wait">
      {session.status === 'loading' ? <Loading /> : <ErrorState error={null} onRetry={() => void start()} />}
    </main>
  )
}
