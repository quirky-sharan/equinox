import { idToken } from './firebase'
import { publicApi } from './http'
import { proveHuman } from './human'

const call = async (path, options) =>
  publicApi(path, { ...options, headers: { Authorization: `Bearer ${await idToken()}` } })

export async function api(path, options) {
  try {
    return await call(path, options)
  } catch (error) {
    if (error.code !== 'human_required' || !error.siteKey) throw error
    await proveHuman(error.siteKey)
    return call(path, options)
  }
}
