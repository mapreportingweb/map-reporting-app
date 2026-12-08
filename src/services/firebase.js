import { initializeApp } from 'firebase/app'
import { getFirestore } from 'firebase/firestore'

// Vite only exposes variables that start with VITE_ to the browser.
// These names must match the ones in your .env file exactly.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId)

const hasFirebaseSettings = Object.values(firebaseConfig).some(Boolean)
export const isDemoMode = import.meta.env.VITE_DEMO_MODE === 'true' ||
  (import.meta.env.DEV && !hasFirebaseSettings)

let db = null
let app = null

if (!isDemoMode && isFirebaseConfigured) {
  try {
    app = initializeApp(firebaseConfig)
    db = getFirestore(app)
    console.info('🔥 Firebase connected to project:', firebaseConfig.projectId)
  } catch (error) {
    console.warn('🔥 Firebase could not start.', error?.message)
    db = null
    app = null
  }
}

export const backendUnavailable = !isDemoMode && !db
export const backendUnavailableMessage = 'The shared database is unavailable. Reports cannot be saved or loaded right now.'

export function shouldUseDemoStorage() {
  if (backendUnavailable) throw new Error(backendUnavailableMessage)
  return isDemoMode
}

// `app` is shared with services/auth.js so both use the same Firebase app.
export { db, app }
