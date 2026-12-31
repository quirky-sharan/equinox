import { initializeApp } from 'firebase/app'
import {
  EmailAuthProvider, GoogleAuthProvider, RecaptchaVerifier, browserLocalPersistence, browserPopupRedirectResolver, connectAuthEmulator,
  createUserWithEmailAndPassword, deleteUser, indexedDBLocalPersistence, initializeAuth, reauthenticateWithCredential,
  reauthenticateWithPopup, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPhoneNumber, signInWithPopup,
  signOut, updateProfile,
} from 'firebase/auth'
import { ApiError, unreachable } from './http'

const env = import.meta.env
export const auth = initializeAuth(initializeApp({
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  appId: env.VITE_FIREBASE_APP_ID,
}), { persistence: [indexedDBLocalPersistence, browserLocalPersistence] })
if (env.DEV && env.VITE_FIREBASE_EMULATOR) {
  connectAuthEmulator(auth, env.VITE_FIREBASE_EMULATOR, { disableWarnings: true })
}

const google = new GoogleAuthProvider()
google.setCustomParameters({ prompt: 'select_account' })

export async function idToken() {
  await auth.authStateReady()
  if (!auth.currentUser) throw new ApiError('Please sign in.', 401)
  try {
    return await auth.currentUser.getIdToken()
  } catch (error) {
    throw error.code === 'auth/network-request-failed' ? unreachable() : error
  }
}

export const withGoogle = () => signInWithPopup(auth, google, browserPopupRedirectResolver)
export const signIn = (email, password) => signInWithEmailAndPassword(auth, email, password)
let robotCheck = null
/** Texts a code to the number. Google first checks, usually unseen, that a person asked for it. Returns confirm(code). */
export async function textCode(number, place) {
  robotCheck?.clear()
  place.replaceChildren(document.createElement('div')) // Google refuses to reuse an element it has drawn in
  robotCheck = new RecaptchaVerifier(auth, place.firstChild, { size: 'invisible' })
  const sent = await signInWithPhoneNumber(auth, number, robotCheck)
  return (code) => sent.confirm(code)
}
export const leave = () => signOut(auth)
export const sendVerification = () => sendEmailVerification(auth.currentUser, { url: `${location.origin}/app/family` })

let typed = ''
/** The name from the sign-up form: the welcome page opens before Firebase has saved it. */
export const nameTyped = () => typed

export async function signUp(name, email, password) {
  typed = name
  const { user } = await createUserWithEmailAndPassword(auth, email, password)
  await updateProfile(user, { displayName: name }).catch(() => {}) // the account exists either way
}

export async function resetPassword(email) {
  try {
    await sendPasswordResetEmail(auth, email)
  } catch (error) {
    // Never reveal whether an address has an account.
    if (error.code !== 'auth/user-not-found') throw error
  }
}

export async function refreshVerification() {
  await auth.currentUser.reload()
  await auth.currentUser.getIdToken(true)
  return auth.currentUser.emailVerified
}

const uses = (provider) => !!auth.currentUser?.providerData.some((p) => p.providerId === provider)
export const usesPassword = () => uses('password')
export const usesOnlyPhone = () => uses('phone') && !usesPassword() && !uses('google.com')

/** Firebase only deletes an account right after the person proves who they are. */
export async function confirmIdentity(password) {
  const user = auth.currentUser
  if (usesPassword()) return reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password))
  if (!usesOnlyPhone()) return reauthenticateWithPopup(user, google, browserPopupRedirectResolver)
  if (Date.now() - Date.parse(user.metadata.lastSignInTime) > 4 * 60_000) {
    throw new ApiError('To confirm it’s you, please sign out, sign in with your phone again, and come straight back here.', 401)
  }
}
export const deleteLogin = () => deleteUser(auth.currentUser)

const MESSAGES = {
  'auth/invalid-credential': "That email and password don't match.",
  'auth/wrong-password': "That email and password don't match.",
  'auth/user-not-found': "That email and password don't match.",
  'auth/invalid-email': "That doesn't look like an email address.",
  'auth/email-already-in-use': 'This email already has an account. Try signing in instead.',
  'auth/weak-password': 'Please choose a longer password.',
  'auth/password-does-not-meet-requirements': 'Please choose a stronger password.',
  'auth/too-many-requests': 'Too many attempts. Please wait a few minutes and try again.',
  'auth/network-request-failed': "We couldn't reach the sign-in service. Check your connection.",
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this site and try again.',
  'auth/operation-not-allowed': "This way of signing in isn't available here. Please use email or Google instead.",
  'auth/unauthorized-domain': "Sign-in isn't set up for this web address yet.",
  'auth/invalid-phone-number': 'That number doesn’t look right. Include your country code, like +91.',
  'auth/missing-phone-number': 'Please enter your phone number.',
  'auth/invalid-verification-code': 'That code isn’t right. Please check the text and try again.',
  'auth/code-expired': 'That code has expired. Please ask for a new one.',
  'auth/captcha-check-failed': 'Google’s robot check didn’t go through. Please try again.',
  'auth/quota-exceeded': 'We can’t send more texts right now. Please use email or Google instead.',
  'auth/billing-not-enabled': 'We can’t send texts right now. Please use email or Google instead.',
  'auth/user-mismatch': 'Please choose the same account you are signed in with.',
}
const QUIET = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request']

/** A readable message, or null when the person simply closed the window. */
export const explain = (error) =>
  QUIET.includes(error.code) ? null
    : MESSAGES[error.code] || (error instanceof ApiError ? error.message : 'Something went wrong. Please try again.')
