import { deviceToken } from './device'
import { auth, idToken } from './firebase'
import { publicApi } from './http'
import { proveHuman } from './human'

const call = async (path, options) => {
  const headers = { Authorization: `Bearer ${await idToken()}` }
  const device = deviceToken(auth.currentUser?.uid)
  if (device) headers['X-Pulse-Device'] = device
  return publicApi(path, { ...options, headers })
}

export async function api(path, options) {
  try {
    return await call(path, options)
  } catch (error) {
    // This browser's second step ran out while the app was open: session.jsx then asks for a code again.
    if (error.code === 'second_step' && path !== '/me') window.dispatchEvent(new Event('pulse:second-step'))
    if (error.code !== 'human_required' || !error.siteKey) throw error
    await proveHuman(error.siteKey)
    return call(path, options)
  }
}
