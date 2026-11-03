// If running in Node/testing environment without Next.js preloading, load .env.local
if (typeof window === 'undefined' && !process.env.NEXT_PUBLIC_FIREBASE_API_KEY) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require('fs')
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const path = require('path')
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const dotenv = require('dotenv')
    const envPath = path.resolve(process.cwd(), '.env.local')
    if (fs.existsSync(envPath)) {
      dotenv.config({ path: envPath })
    }
  } catch {
    // Ignore if running in a restricted runtime
  }
}

function cleanEnvVal(val: string | undefined): string {
  if (!val) return ''
  return val.trim().replace(/^["']|["'],?$/g, '').replace(/,$/, '').trim()
}

const apiKey = cleanEnvVal(process.env.NEXT_PUBLIC_FIREBASE_API_KEY)
const projectId = cleanEnvVal(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID)
const messagingSenderId = cleanEnvVal(
  process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID
)
const appId = cleanEnvVal(process.env.NEXT_PUBLIC_FIREBASE_APP_ID)
const vapidKey = cleanEnvVal(process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY)

// Validate required environment variables without logging their values
const missingVars: string[] = []
if (!apiKey) missingVars.push('NEXT_PUBLIC_FIREBASE_API_KEY')
if (!projectId) missingVars.push('NEXT_PUBLIC_FIREBASE_PROJECT_ID')
if (!messagingSenderId)
  missingVars.push('NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID')
if (!appId) missingVars.push('NEXT_PUBLIC_FIREBASE_APP_ID')
if (!vapidKey) missingVars.push('NEXT_PUBLIC_FIREBASE_VAPID_KEY')

if (missingVars.length > 0 && process.env.NODE_ENV === 'development') {
  throw new Error(
    `Missing required Firebase environment variable${
      missingVars.length > 1 ? 's' : ''
    }: ${missingVars.join(', ')}`
  )
}

export interface FirebaseConfig {
  apiKey: string
  projectId: string
  messagingSenderId: string
  appId: string
}

export const firebaseConfig: FirebaseConfig = {
  apiKey,
  projectId,
  messagingSenderId,
  appId,
}

export const firebaseVapidKey: string = vapidKey
