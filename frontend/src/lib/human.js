import { ApiError } from './http'

/**
 * The bot check. When the server answers "human_required", api.js calls proveHuman(), which opens the check
 * (components/HumanCheck.jsx) and resolves once the server has accepted it. Several requests share one check.
 */
let open = null
const watchers = new Set()
const tell = () => watchers.forEach((change) => change())

export const watchHuman = (change) => { watchers.add(change); return () => watchers.delete(change) }
export const pendingHuman = () => open

export function proveHuman(siteKey) {
  if (!open) {
    const next = { siteKey }
    next.promise = new Promise((resolve, reject) => {
      const end = (settle) => (value) => { open = null; tell(); settle(value) }
      next.done = end(resolve)
      next.cancel = () => end(reject)(new ApiError('Please finish the quick check so we know you’re a person, then try again.', 403, 'human_required'))
    })
    open = next
    tell()
  }
  return open.promise
}
