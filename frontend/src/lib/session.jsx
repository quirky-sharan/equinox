import { useQuery, useQueryClient } from '@tanstack/react-query'
import { onIdTokenChanged } from 'firebase/auth'
import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { ErrorNote, Loading } from '../components/ui'
import { api } from './api'
import { auth, leave } from './firebase'
import { remember } from './store'

const Session = createContext(null)
// eslint-disable-next-line react-refresh/only-export-components
export const useSession = () => useContext(Session)

/** Wraps every page that needs to know who is signed in. */
export default function SessionRoot() {
  const client = useQueryClient()
  const [login, setLogin] = useState(undefined) // undefined: still checking, null: signed out

  useEffect(() => {
    let latest = 0
    return onIdTokenChanged(auth, async (user) => {
      const turn = ++latest
      remember('signedIn', user ? '1' : null)
      if (!user) client.clear()
      // Read "email confirmed" from the token itself: it is what the server checks, and the
      // local user object can say yes while the token still says no.
      const claims = user ? (await user.getIdTokenResult().catch(() => null))?.claims : null
      if (turn === latest) setLogin(user && { uid: user.uid, email: user.email, verified: !!claims?.email_verified })
    })
  }, [client])

  const me = useQuery({ queryKey: ['me'], queryFn: () => api('/me'), enabled: !!login?.verified, staleTime: 300_000 })
  const value = useMemo(() => ({
    login, me: me.data, meError: me.error, retry: me.refetch,
    setMe: (data) => client.setQueryData(['me'], data),
    signOut: () => leave(),
  }), [login, me.data, me.error, me.refetch, client])

  if (login === undefined) return <Loading full />
  return <Session.Provider value={value}><Outlet /></Session.Provider>
}

/** Signed in, email confirmed and terms accepted, or sent to whichever step is missing. */
export function Private() {
  const { login, me, meError, retry, signOut } = useSession()
  const { pathname } = useLocation()
  if (!login || !login.verified) return <Navigate to={`/sign-in?next=${encodeURIComponent(pathname)}`} replace />
  if (meError) {
    return (
      <main className="center-page">
        <ErrorNote error={meError} retry={retry} />
        <button className="link" onClick={signOut}>Sign out</button>
      </main>
    )
  }
  if (!me) return <Loading full />
  if (me.needs_consent) return <Navigate to={`/welcome?next=${encodeURIComponent(pathname)}`} replace />
  return <Outlet />
}
