/** The token a browser gets after the second step at sign-in. Kept per account, so people can share a computer. */
const key = (uid) => `pulse.device.${uid}`
const attempt = (action) => { try { return action() } catch { return null } }

export const deviceToken = (uid) => attempt(() => sessionStorage.getItem(key(uid)) ?? localStorage.getItem(key(uid)))

/** remember: for 30 days. Otherwise until the tab closes. */
export const saveDevice = (uid, token, remember) => attempt(() => {
  sessionStorage.removeItem(key(uid))
  localStorage.removeItem(key(uid));
  (remember ? localStorage : sessionStorage).setItem(key(uid), token)
})
