import { useQuery, useQueryClient } from '@tanstack/react-query'
import { onIdTokenChanged } from 'firebase/auth'
import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import HumanCheck from '../components/HumanCheck'
import SecondStep from '../components/SecondStep'
import { BootShell, ErrorNote } from '../components/ui'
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

  useEffect(() => onIdTokenChanged(auth, (user) => {
    remember('signedIn', user ? '1' : null)
    if (!user) client.clear()
    setLogin(user && { uid: user.uid, email: user.email })
  }), [client])

  const me = useQuery({ queryKey: ['me'], queryFn: () => api('/me'), enabled: !!login, staleTime: 300_000 })
  const { refetch } = me
  useEffect(() => {
    window.addEventListener('pulse:second-step', refetch)
    return () => window.removeEventListener('pulse:second-step', refetch)
  }, [refetch])
  const value = useMemo(() => ({
    login, me: me.data, meError: me.error, retry: me.refetch,
    setMe: (data) => client.setQueryData(['me'], data),
    signOut: () => leave(),
  }), [login, me.data, me.error, me.refetch, client])

  if (login === undefined) return <BootShell />
  if (login && me.error?.code === 'second_step') return <SecondStep uid={login.uid} onDone={refetch} signOut={leave} />
  return <Session.Provider value={value}><Outlet /><HumanCheck /></Session.Provider>
}

/** Signed in and terms accepted, or sent to whichever step is missing. */
export function Private() {
  const { login, me, meError, retry, signOut } = useSession()
  const { pathname } = useLocation()
  if (!login) return <Navigate to={`/sign-in?next=${encodeURIComponent(pathname)}`} replace />
  if (meError) {
    return (
      <main className="center-page">
        <ErrorNote error={meError} retry={retry} />
        <button className="link" onClick={signOut}>Sign out</button>
      </main>
    )
  }
  if (!me) return <BootShell />
  if (me.needs_consent) return <Navigate to={`/welcome?next=${encodeURIComponent(pathname)}`} replace />
  return <Outlet />
}
