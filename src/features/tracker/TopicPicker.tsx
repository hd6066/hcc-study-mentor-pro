import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchTopicRows } from '../dashboard/api'
import type { TopicRow } from '../dashboard/aggregate'
import { field } from '../syllabus/components'
import { pick, useI18n, useT } from '../../i18n/store'
import { Skeleton } from '../../components/common/Skeleton'

export interface PickedTopic { id: string; title: string; titleHi: string | null; examName: string; examNameHi: string | null }

export function TopicPicker({ onChange }: { onChange: (t: PickedTopic | null) => void }) {
  const t = useT()
  const lang = useI18n((s) => s.lang)
  const q = useQuery({ queryKey: ['syllabus', 'topicRows'], queryFn: fetchTopicRows, staleTime: 5 * 60_000 })
  const rows = useMemo(() => (q.data ?? []).filter((r) => r.syllabus_units.syllabus_papers.syllabus_versions.is_current), [q.data])
  const exams = useMemo(() => [...new Map(rows.map((r) => { const e = r.syllabus_units.syllabus_papers.syllabus_versions.exam_profiles; return [e.id, e] as const })).values()], [rows])
  const [examId, setExamId] = useState('')
  const [paperId, setPaperId] = useState('')
  const [topicId, setTopicId] = useState('')

  const ofExam = useMemo(() => rows.filter((r) => r.syllabus_units.syllabus_papers.syllabus_versions.exam_profiles.id === examId), [rows, examId])
  const papers = useMemo(() => [...new Map(ofExam.map((r) => [r.syllabus_units.syllabus_papers.id, r.syllabus_units.syllabus_papers] as const)).values()].sort((a, b) => a.position - b.position), [ofExam])
  const ofPaper = useMemo(() => ofExam.filter((r) => r.syllabus_units.syllabus_papers.id === paperId), [ofExam, paperId])
  const groups = useMemo(() => {
    const m = new Map<string, { label: string; rows: TopicRow[] }>()
    for (const r of ofPaper) {
      const u = r.syllabus_units
      const g = m.get(u.title) ?? { label: pick(lang, u.title, u.title_hi), rows: [] }
      g.rows.push(r)
      m.set(u.title, g)
    }
    return [...m.values()]
  }, [ofPaper, lang])

  useEffect(() => { if (!examId && exams[0]) setExamId(exams[0].id) }, [exams, examId])
  useEffect(() => { setPaperId(''); setTopicId('') }, [examId])
  useEffect(() => { setTopicId('') }, [paperId])
  useEffect(() => {
    const r = rows.find((x) => x.id === topicId)
    const e = r?.syllabus_units.syllabus_papers.syllabus_versions.exam_profiles
    onChange(r && e ? { id: r.id, title: r.title, titleHi: r.title_hi, examName: e.name, examNameHi: e.name_hi } : null)
  }, [topicId, rows, onChange])

  if (q.isLoading) return <Skeleton className="h-32 w-full" />
  if (exams.length === 0) return <p className="text-sm text-muted">{t('tr.noTopics')}</p>
  return (
    <div className="space-y-2">
      <select className={field} aria-label={t('syl.exam')} value={examId} onChange={(e) => setExamId(e.target.value)}>
        {exams.map((e) => <option key={e.id} value={e.id}>{pick(lang, e.name, e.name_hi)}</option>)}
      </select>
      <select className={field} aria-label={t('tr.paper')} value={paperId} onChange={(e) => setPaperId(e.target.value)}>
        <option value="">{t('tr.paper')}: {t('tr.choose')}</option>
        {papers.map((p) => <option key={p.id} value={p.id}>{pick(lang, p.title, p.title_hi)}</option>)}
      </select>
      <select className={field} aria-label={t('tr.topic')} value={topicId} disabled={!paperId} onChange={(e) => setTopicId(e.target.value)}>
        <option value="">{t('tr.topic')}: {t('tr.choose')}</option>
        {groups.map((g) => (
          <optgroup key={g.label} label={g.label}>
            {g.rows.map((r) => <option key={r.id} value={r.id}>{pick(lang, r.title, r.title_hi)}</option>)}
          </optgroup>
        ))}
      </select>
    </div>
  )
}
