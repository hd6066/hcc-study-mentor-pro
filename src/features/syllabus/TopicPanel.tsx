import { useState } from 'react'
import { useT } from '../../i18n/store'
import { friendlyError, insertRow, updateRow } from './api'
import { InlineAdd, Node, field } from './components'
import { useRefresh } from './hooks'
import { TopicSyllabusInfo } from './TopicSyllabusInfo'
import { STATUSES } from './types'
import type { Status, Topic } from './types'

export function TopicPanel({ topic, unitId, areaKeys, forceOpen }: { topic: Topic; unitId: string; areaKeys: string[]; forceOpen: boolean }) {
  const refresh = useRefresh()
  const t = useT()
  const [err, setErr] = useState<string | null>(null)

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
      <TopicSyllabusInfo topicId={topic.id} unitId={unitId} commonKey={topic.common_key} areaKeys={areaKeys} enabled />
      <div className="grid grid-cols-2 gap-3">
        <label className="text-xs text-muted">{t('syl.status')}
          <select className={field} value={topic.status} onChange={(e) => void save({ status: e.target.value })}>
            {STATUSES.map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
          </select>
        </label>
        <label className="text-xs text-muted">{t('syl.confidence')}
          <select className={field} value={topic.confidence ?? ''} onChange={(e) => void save({ confidence: num(e.target.value) })}>
            <option value="">{t('syl.notRated')}</option>
            {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <label className="text-xs text-muted">{t('syl.planned')}
          <input key={topic.planned_minutes ?? 'x'} className={field} type="number" min={0} defaultValue={topic.planned_minutes ?? ''}
            onBlur={(e) => void save({ planned_minutes: num(e.target.value) })} />
        </label>
        <label className="text-xs text-muted">{t('syl.commonKey')}
          <input key={topic.common_key ?? 'x'} className={field} defaultValue={topic.common_key ?? ''}
            onBlur={(e) => void save({ common_key: e.target.value.trim().toLowerCase() || null })} />
        </label>
      </div>
      <label className="block text-xs text-muted">{t('syl.notes')}
        <textarea key={topic.notes ?? 'x'} className={`${field} py-2`} rows={2} defaultValue={topic.notes ?? ''}
          onBlur={(e) => void save({ notes: e.target.value.trim() || null })} />
      </label>
      {err && <p role="alert" className="text-xs text-danger">{err}</p>}
      <div>
        <p className="text-xs font-medium text-muted">{t('syl.subtopics')}</p>
        {topic.syllabus_subtopics.map((s) => (
          <Node key={s.id} table="syllabus_subtopics" id={s.id} title={s.title} titleHi={s.title_hi} leaf depth={1} forceOpen={forceOpen}
            meta={
              <select aria-label={s.title} value={s.status} className="min-h-9 rounded-lg border border-border bg-bg px-2 text-xs"
                onChange={(e) => void updateRow('syllabus_subtopics', s.id, { status: e.target.value as Status }).then(refresh)}>
                {STATUSES.map((st) => <option key={st} value={st}>{t(`status.${st}`)}</option>)}
              </select>
            } />
        ))}
        <InlineAdd placeholder={t('syl.addSubtopic')} onAdd={(title) => insertRow('syllabus_subtopics', { topic_id: topic.id, title, position: topic.syllabus_subtopics.length })} />
      </div>
    </div>
  )
}
