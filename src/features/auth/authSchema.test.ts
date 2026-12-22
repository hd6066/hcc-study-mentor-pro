import { describe, it, expect } from 'vitest'
import { validateCredentials } from './authSchema'

describe('validateCredentials', () => {
  it('accepts a valid email and 8+ character password', () => {
    expect(validateCredentials(' me@example.com ', 'password1')).toBeNull()
  })
  it('rejects bad email and short password with a clear message', () => {
    expect(validateCredentials('not-an-email', 'password1')).toMatch(/email/i)
    expect(validateCredentials('me@example.com', 'short')).toMatch(/8 characters/)
  })
})
