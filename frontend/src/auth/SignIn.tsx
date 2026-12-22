// The sign-in screen (AUTH-2, AUTH-3, AUTH-9): the name on a dark half, the form on the other.
// Its layout is docs/changes/multi-user/mockups/final.html.

import { useId, useState, type FormEvent } from 'react'
import { signInAs, signInWithPassword, type StandInPerson } from './session'

type Props = {
  /** The stand-in's people, one button each. Null when sign-in is by email and password. */
  people: StandInPerson[] | null
}

export function SignIn({ people }: Props) {
  return (
    <div className="signin">
      <div className="signin-name">
        <div className="signin-mark-row">
          <span className="brand-mark" aria-hidden="true" />
          Accountable
        </div>
        <div className="signin-tagline">Know where every deal stands</div>
      </div>
      <main className="signin-form">
        <h1>Sign in</h1>
        {people ? <StandInButtons people={people} /> : <PasswordForm />}
      </main>
    </div>
  )
}

function StandInButtons({ people }: { people: StandInPerson[] }) {
  return (
    <>
      <div className="signin-people">
        {people.map((person) => (
          <button key={person.token} type="button" className="btn primary" onClick={() => signInAs(person)}>
            Sign in as {person.name}
          </button>
        ))}
      </div>
      <p className="signin-help">This is the stand-in sign-in, for testing. No password is asked for.</p>
    </>
  )
}

type Mistakes = { email?: string; password?: string }

function PasswordForm() {
  const emailId = useId()
  const passwordId = useId()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mistakes, setMistakes] = useState<Mistakes>({})
  const [refusal, setRefusal] = useState<string | null>(null)
  const [signingIn, setSigningIn] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const found: Mistakes = {}
    if (!email.trim()) found.email = 'Enter your email.'
    if (!password) found.password = 'Enter your password.'
    setMistakes(found)
    setRefusal(null)
    if (found.email || found.password) return
    setSigningIn(true)
    try {
      // Once signed in, the gate takes this screen away.
      await signInWithPassword(email.trim(), password)
    } catch (error) {
      setRefusal(error instanceof Error ? error.message : 'Something went wrong.')
      setSigningIn(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className="field">
        <label htmlFor={emailId}>Email</label>
        <input
          id={emailId}
          className="input"
          type="email"
          autoComplete="username"
          autoFocus
          value={email}
          aria-invalid={mistakes.email ? true : undefined}
          aria-describedby={mistakes.email ? `${emailId}-error` : undefined}
          onChange={(event) => setEmail(event.target.value)}
        />
        {mistakes.email && (
          <p className="field-error" id={`${emailId}-error`}>
            {mistakes.email}
          </p>
        )}
      </div>
      <div className="field">
        <label htmlFor={passwordId}>Password</label>
        <input
          id={passwordId}
          className="input"
          type="password"
          autoComplete="current-password"
          value={password}
          aria-invalid={mistakes.password ? true : undefined}
          aria-describedby={mistakes.password ? `${passwordId}-error` : undefined}
          onChange={(event) => setPassword(event.target.value)}
        />
        {mistakes.password && (
          <p className="field-error" id={`${passwordId}-error`}>
            {mistakes.password}
          </p>
        )}
      </div>
      {refusal && (
        <p className="form-error" role="alert">
          {refusal}
        </p>
      )}
      <button type="submit" className="btn primary" disabled={signingIn}>
        {signingIn ? 'Signing in…' : 'Sign in'}
      </button>
      <p className="signin-help">Forgotten your password? Ask whoever added you.</p>
    </form>
  )
}
