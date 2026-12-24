import type { SessionPayload } from './session'

const KEY = 'hcc-pending-sessions'
export interface Pending { payload: SessionPayload; error?: string }
type Store = Pick<Storage, 'getItem' | 'setItem'>

export function loadQueue(storage: Store = localStorage): Pending[] {
  try {
    const v = JSON.parse(storage.getItem(KEY) ?? '[]') as unknown
    return Array.isArray(v) ? (v as Pending[]) : []
  } catch {
    return []
  }
}
const saveQueue = (q: Pending[], storage: Store) => storage.setItem(KEY, JSON.stringify(q))

/** Saved on the phone first, so a session is never lost to a missing connection. The same client_id is never queued twice. */
export function enqueue(payload: SessionPayload, storage: Store = localStorage): void {
  const q = loadQueue(storage)
  if (!q.some((p) => p.payload.client_id === payload.client_id)) saveQueue([...q, { payload }], storage)
}

export async function flush(save: (p: SessionPayload) => Promise<void>, storage: Store = localStorage): Promise<{ saved: number; failed: number }> {
  let saved = 0
  const remaining: Pending[] = []
  for (const item of loadQueue(storage)) {
    try {
      await save(item.payload)
      saved += 1
    } catch (e) {
      remaining.push({ payload: item.payload, error: (e as { message?: string }).message ?? 'upload failed' })
    }
  }
  saveQueue(remaining, storage)
  return { saved, failed: remaining.length }
}
