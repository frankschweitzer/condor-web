import { initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { parseEnv } from './env'

const env = parseEnv(import.meta.env)

export const firebaseApp = initializeApp({
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  appId: env.VITE_FIREBASE_APP_ID,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
})

export const auth = getAuth(firebaseApp)
