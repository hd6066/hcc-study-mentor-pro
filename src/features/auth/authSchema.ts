import { z } from 'zod'

const schema = z.object({
  email: z.email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
})

export function validateCredentials(email: string, password: string): string | null {
  const r = schema.safeParse({ email: email.trim(), password })
  return r.success ? null : (r.error.issues[0]?.message ?? 'Invalid input')
}
