import type { Key } from '../../i18n/strings'
import type { Reason } from './engine'

export const encodeReasons = (r: Reason[]) => JSON.stringify(r)

/** Planner tasks store language-neutral reasons; manual notes are plain text and shown as written. */
export function renderReason(raw: string | null, t: (k: Key, v?: Record<string, string | number>) => string): string {
  if (!raw) return ''
  try {
    const list = JSON.parse(raw) as Reason[]
    if (Array.isArray(list)) return list.map((r) => t(`pl.r.${r.k}` as Key, r.v)).join(' · ')
  } catch {
    /* plain text */
  }
  return raw
}
