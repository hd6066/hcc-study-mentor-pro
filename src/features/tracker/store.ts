import { create } from 'zustand'
import { enqueue, flush as flushQueue, loadQueue } from './queue'
import { saveSession } from './api'
import { finishPayload, pause as pauseA, reconcile, reopenLast, resume as resumeA, start, touch, isRunning } from './session'
import type { Active, FinishExtra, SessionPayload } from './session'

const KEY = 'hcc-active-session'

function readActive(): Active | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Active | null
    return v && typeof v.clientId === 'string' && Array.isArray(v.segments) ? v : null
  } catch {
    return null
  }
}
function writeActive(a: Active | null) {
  try {
    if (a) localStorage.setItem(KEY, JSON.stringify(a))
    else localStorage.removeItem(KEY)
  } catch {
    /* storage unavailable */
  }
}

interface TrackerState {
  active: Active | null
  interrupted: { at: number; gapMs: number } | null
  pending: number
  pendingError: string | null
  /** Increases whenever sessions were uploaded, so screens can refresh their data. */
  savedTick: number
  flushing: boolean
  begin: (input: Parameters<typeof start>[0]) => boolean
  pause: () => void
  resume: () => void
  setNotes: (n: string) => void
  countGap: () => void
  keepStopped: () => void
  finish: (extra: FinishExtra) => Promise<'saved' | 'queued'>
  addManual: (p: SessionPayload) => Promise<'saved' | 'queued'>
  flush: () => Promise<void>
}

export const useTracker = create<TrackerState>((set, get) => {
  const update = (a: Active | null) => { writeActive(a); set({ active: a }) }
  const refreshPending = () => { const q = loadQueue(); set({ pending: q.length, pendingError: q.find((p) => p.error)?.error ?? null }) }
  async function persistAndUpload(p: SessionPayload): Promise<'saved' | 'queued'> {
    enqueue(p) // on the phone first
    refreshPending()
    await get().flush()
    return loadQueue().some((q) => q.payload.client_id === p.client_id) ? 'queued' : 'saved'
  }
  return {
    active: readActive(), interrupted: null, pending: loadQueue().length, pendingError: null, savedTick: 0, flushing: false,
    begin: (input) => {
      if (get().active) return false // one running session at a time prevents double counting
      update(start(input, Date.now()))
      return true
    },
    pause: () => { const a = get().active; if (a) update(pauseA(a, Date.now())) },
    resume: () => { const a = get().active; if (a) update(resumeA(a, Date.now())) },
    setNotes: (notes) => { const a = get().active; if (a) update({ ...a, notes }) },
    countGap: () => { const a = get().active; if (a) { update(reopenLast(a, Date.now())); set({ interrupted: null }) } },
    keepStopped: () => set({ interrupted: null }),
    finish: async (extra) => {
      const a = get().active
      if (!a) return 'saved'
      const payload = finishPayload(a, Date.now(), extra)
      update(null)
      set({ interrupted: null })
      return persistAndUpload(payload)
    },
    addManual: (p) => persistAndUpload(p),
    flush: async () => {
      if (get().flushing) return
      set({ flushing: true })
      try {
        const r = await flushQueue(saveSession)
        if (r.saved > 0) set((s) => ({ savedTick: s.savedTick + 1 }))
      } finally {
        set({ flushing: false })
        refreshPending()
      }
    },
  }
})

let started = false
/** Restores a running session after a restart and keeps it safe: heartbeat, reconnect and wake-up handling. */
export function initTracker() {
  if (started) return
  started = true
  const s = useTracker
  const check = () => {
    const a = s.getState().active
    if (!a || s.getState().interrupted) return
    const r = reconcile(a, Date.now())
    if (r.interrupted) { writeActive(r.active); s.setState({ active: r.active, interrupted: r.interrupted }) }
  }
  check()
  void s.getState().flush()
  window.addEventListener('online', () => void s.getState().flush())
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { check(); void s.getState().flush() }
  })
  window.setInterval(() => {
    const a = s.getState().active
    if (a && isRunning(a) && document.visibilityState === 'visible' && !s.getState().interrupted) {
      const t = touch(a, Date.now())
      writeActive(t)
      s.setState({ active: t })
    }
  }, 15000)
}
