import { z } from 'zod'
import type { Key } from '../../i18n/strings'

const schema = z.object({ email: z.email(), password: z.string().min(8) })

/** Returns a translation key for the first problem, or null when the input is valid. */
export function validateCredentials(email: string, password: string): Key | null {
  const r = schema.safeParse({ email: email.trim(), password })
  if (r.success) return null
  return r.error.issues[0]?.path[0] === 'email' ? 'auth.invalidEmail' : 'auth.shortPassword'
}
