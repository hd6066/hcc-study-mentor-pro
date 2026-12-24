import { describe, it, expect } from 'vitest'
import { enqueue, flush, loadQueue } from './queue'
import type { SessionPayload } from './session'

const mem = () => {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
}
const p = (id: string): SessionPayload => ({
  client_id: id, topic_id: 't', started_at: '', ended_at: '', duration_seconds: 60, break_seconds: 0, source: 'timer', mode: 'stopwatch',
  planned_seconds: null, notes: null, questions_solved: null, questions_correct: null, understanding: null,
})

describe('offline session queue', () => {
  it('keeps a session when the upload fails and uploads it later', async () => {
    const s = mem()
    enqueue(p('a'), s)
    expect(await flush(async () => { throw new Error('offline') }, s)).toEqual({ saved: 0, failed: 1 })
    expect(loadQueue(s)[0]!.error).toBe('offline')
    const sent: string[] = []
    expect(await flush(async (x) => void sent.push(x.client_id), s)).toEqual({ saved: 1, failed: 0 })
    expect(sent).toEqual(['a'])
    expect(loadQueue(s)).toEqual([])
  })
  it('never queues the same session twice, so repeated syncs cannot double count', async () => {
    const s = mem()
    enqueue(p('a'), s)
    enqueue(p('a'), s)
    expect(loadQueue(s)).toHaveLength(1)
  })
  it('keeps the failed ones and clears only the ones that uploaded', async () => {
    const s = mem()
    enqueue(p('a'), s); enqueue(p('b'), s)
    const r = await flush(async (x) => { if (x.client_id === 'b') throw new Error('x') }, s)
    expect(r).toEqual({ saved: 1, failed: 1 })
    expect(loadQueue(s).map((q) => q.payload.client_id)).toEqual(['b'])
  })
})
