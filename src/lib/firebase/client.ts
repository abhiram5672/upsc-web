import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app'
import { getMessaging, isSupported, type Messaging } from 'firebase/messaging'
import { firebaseConfig } from './config'

/**
 * Initializes and returns the Firebase app singleton.
 * Ensures no duplicate apps are initialized.
 */
export function getFirebaseApp(): FirebaseApp {
  if (getApps().length > 0) {
    return getApp()
  }
  return initializeApp(firebaseConfig)
}

/**
 * Returns Firebase Messaging instance if supported by the browser,
 * or null if unsupported or running on the server.
 */
export async function getMessagingIfSupported(): Promise<Messaging | null> {
  if (typeof window === 'undefined') {
    return null
  }

  try {
    const supported = await isSupported()
    if (!supported) {
      return null
    }

    const app = getFirebaseApp()
    return getMessaging(app)
  } catch {
    return null
  }
}
