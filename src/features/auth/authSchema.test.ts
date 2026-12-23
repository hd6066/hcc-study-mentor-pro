import { describe, it, expect } from 'vitest'
import { validateCredentials } from './authSchema'

describe('validateCredentials', () => {
  it('accepts a valid email and 8+ character password', () => {
    expect(validateCredentials(' me@example.com ', 'password1')).toBeNull()
  })
  it('reports which field is wrong', () => {
    expect(validateCredentials('not-an-email', 'password1')).toBe('auth.invalidEmail')
    expect(validateCredentials('me@example.com', 'short')).toBe('auth.shortPassword')
  })
})
