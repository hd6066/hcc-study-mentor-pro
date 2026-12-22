import { useState } from 'react'
import { friendlyError, insertRow, updateRow } from './api'
import { InlineAdd, Node, field } from './components'
import { useCommon, useRefresh } from './hooks'
import { STATUSES, STATUS_LABELS } from './types'
import type { Status, Topic } from './types'

function StatusSelect({ value, onChange, label }: { value: Status; onChange: (s: Status) => void; label: string }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value as Status)}
      className="min-h-9 rounded-lg border border-border bg-bg px-2 text-xs">
      {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
    </select>
  )
}

export function TopicPanel({ topic, forceOpen }: { topic: Topic; forceOpen: boolean }) {
  const refresh = useRefresh()
  const [err, setErr] = useState<string | null>(null)
  const common = useCommon(topic.common_key, topic.id)

  async function save(patch: Record<string, unknown>) {
    setErr(null)
    try {
      await updateRow('syllabus_topics', topic.id, patch)
      await refresh()
    } catch (e) {
      setErr(friendlyError(e))
    }
  }
  const num = (v: string) => (v.trim() === '' ? null : Math.max(0, Number(v)))

  return (
    <div className="space-y-3 pb-3 pt-1">
      <div className="grid grid-cols-2 gap-3">
        <label className="text-xs text-muted">Status
          <select className={field} value={topic.status} onChange={(e) => void save({ status: e.target.value })}>
            {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
          </select>
        </label>
        <label className="text-xs text-muted">Confidence (1–5)
          <select className={field} value={topic.confidence ?? ''} onChange={(e) => void save({ confidence: num(e.target.value) })}>
            <option value="">Not rated</option>
            {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <label className="text-xs text-muted">Planned minutes
          <input key={topic.planned_minutes ?? 'x'} className={field} type="number" min={0} defaultValue={topic.planned_minutes ?? ''}
            onBlur={(e) => void save({ planned_minutes: num(e.target.value) })} />
        </label>
        <label className="text-xs text-muted">Common topic key
          <input key={topic.common_key ?? 'x'} className={field} defaultValue={topic.common_key ?? ''} placeholder="e.g. real-analysis-sequences"
            onBlur={(e) => void save({ common_key: e.target.value.trim().toLowerCase() || null })} />
        </label>
      </div>
      {common.data && common.data.length > 0 && (
        <p className="text-xs text-muted">
          Same topic in: {common.data.map((c) => `${c.exam} (${c.version}) – ${c.title}`).join('; ')}. Progress is tracked separately for each exam.
        </p>
      )}
      <label className="block text-xs text-muted">Personal notes
        <textarea key={topic.notes ?? 'x'} className={`${field} py-2`} rows={2} defaultValue={topic.notes ?? ''}
          onBlur={(e) => void save({ notes: e.target.value.trim() || null })} />
      </label>
      {err && <p role="alert" className="text-xs text-danger">{err}</p>}
      <div>
        <p className="text-xs font-medium text-muted">Subtopics</p>
        {topic.syllabus_subtopics.map((s) => (
          <Node key={s.id} table="syllabus_subtopics" id={s.id} title={s.title} leaf depth={1} forceOpen={forceOpen}
            meta={<StatusSelect label={`Status of ${s.title}`} value={s.status}
              onChange={(st) => void updateRow('syllabus_subtopics', s.id, { status: st }).then(refresh)} />} />
        ))}
        <InlineAdd placeholder="Add subtopic" onAdd={(title) => insertRow('syllabus_subtopics', { topic_id: topic.id, title, position: topic.syllabus_subtopics.length })} />
      </div>
    </div>
  )
}
