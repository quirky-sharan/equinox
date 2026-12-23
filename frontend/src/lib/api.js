import { idToken } from './firebase'
import { publicApi } from './http'

export const api = async (path, options) =>
  publicApi(path, { ...options, headers: { Authorization: `Bearer ${await idToken()}` } })
