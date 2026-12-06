import { describe, expect, it } from 'vitest'
import { parseEnv } from './env'

describe('parseEnv', () => {
  it('names the missing variables', () => {
    expect(() => parseEnv({ VITE_FIREBASE_PROJECT_ID: 'p' })).toThrow(/VITE_FIREBASE_API_KEY/)
  })
})
