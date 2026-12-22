import { useEffect, useMemo, useState } from 'react'
import { BookOpen } from 'lucide-react'
import { Button } from '../../components/common/Button'
import { Card } from '../../components/common/Card'
import { EmptyState } from '../../components/common/EmptyState'
import { ProgressBar } from '../../components/common/ProgressBar'
import { Skeleton } from '../../components/common/Skeleton'
import { createDefaultExams, createVersion, friendlyError, insertRow, makeCurrent } from '../../features/syllabus/api'
import { InlineAdd, Node, field } from '../../features/syllabus/components'
import { useExams, useRefresh, useTree, useVersions } from '../../features/syllabus/hooks'
import { computeProgress, topicsOf } from '../../features/syllabus/progress'
import { TopicPanel } from '../../features/syllabus/TopicPanel'
import { filterTree, sortTree } from '../../features/syllabus/tree'
import { STATUSES, STATUS_LABELS } from '../../features/syllabus/types'
import type { Status, Verification } from '../../features/syllabus/types'

const VERIFY: Record<Verification, string> = {
  unverified: 'Unverified source',
  user_verified: 'Checked by me against the official notice',
  official: 'Official source',
}

function pct(p: ReturnType<typeof computeProgress>) {
  return p.percent === null ? 'No topics' : `${p.percent}% · ${p.total} topics`
}

function VersionForm({ examId, first, onDone }: { examId: string; first: boolean; onDone: () => void }) {
  const refresh = useRefresh()
  const [label, setLabel] = useState('')
  const [note, setNote] = useState('')
  const [date, setDate] = useState('')
  const [ver, setVer] = useState<Verification>('unverified')
  const [err, setErr] = useState<string | null>(null)
  async function save() {
    if (!label.trim()) return setErr('Give this syllabus version a name.')
    try {
      await createVersion({ exam_profile_id: examId, label: label.trim(), source_note: note.trim() || null, published_on: date || null, verification: ver, is_current: first })
      await refresh()
      onDone()
    } catch (e) {
      setErr(friendlyError(e))
    }
  }
  return (
    <Card className="space-y-3">
      <h2 className="font-semibold">New syllabus version</h2>
      <input className={field} placeholder="Name, e.g. RPSC 2024 notification" value={label} onChange={(e) => setLabel(e.target.value)} />
      <input className={field} placeholder="Source: document name or link" value={note} onChange={(e) => setNote(e.target.value)} />
      <label className="block text-xs text-muted">Publication date
        <input className={field} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </label>
      <select className={field} value={ver} onChange={(e) => setVer(e.target.value as Verification)} aria-label="Verification">
        {(Object.keys(VERIFY) as Verification[]).map((v) => <option key={v} value={v}>{VERIFY[v]}</option>)}
      </select>
      {err && <p role="alert" className="text-sm text-danger">{err}</p>}
      <div className="flex gap-2">
        <Button onClick={() => void save()}>Save version</Button>
        <Button variant="ghost" onClick={onDone}>Cancel</Button>
      </div>
    </Card>
  )
}

export default function Syllabus() {
  const refresh = useRefresh()
  const exams = useExams()
  const [examId, setExamId] = useState<string>()
  const [versionId, setVersionId] = useState<string>()
  const [showForm, setShowForm] = useState(false)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<Status | 'all'>('all')
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => { if (!examId && exams.data?.[0]) setExamId(exams.data[0].id) }, [exams.data, examId])
  const versions = useVersions(examId)
  const version = versions.data?.find((v) => v.id === versionId) ?? versions.data?.find((v) => v.is_current) ?? versions.data?.[0]
  const tree = useTree(version?.id)
  const all = useMemo(() => sortTree(tree.data ?? []), [tree.data])
  const shown = useMemo(() => filterTree(all, query, status), [all, query, status])
  const filtering = query.trim() !== '' || status !== 'all'
  const overall = computeProgress(topicsOf(all))

  if (exams.isLoading) return <div className="space-y-3"><Skeleton className="h-8 w-40" /><Skeleton className="h-40 w-full" /></div>
  if (exams.error) return <p role="alert" className="text-danger">{friendlyError(exams.error)}</p>
  if (!exams.data?.length) {
    return (
      <Card>
        <EmptyState icon={BookOpen} title="No exams added yet" description="Add your two exam profiles to start building each syllabus separately."
          action={<Button onClick={() => void createDefaultExams().then(refresh).catch((e) => setErr(friendlyError(e)))}>Add RPSC Assistant Professor and UGC NET Mathematics</Button>} />
        {err && <p role="alert" className="text-center text-sm text-danger">{err}</p>}
      </Card>
    )
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">Syllabus</h1>
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Exam">
        {exams.data.map((e) => (
          <button key={e.id} role="tab" aria-selected={e.id === examId} onClick={() => { setExamId(e.id); setVersionId(undefined) }}
            className={`min-h-11 rounded-xl px-3 text-sm font-medium ${e.id === examId ? 'bg-primary text-primary-fg' : 'border border-border bg-surface'}`}>
            {e.name}
          </button>
        ))}
      </div>

      {versions.isLoading ? <Skeleton className="h-24 w-full" /> : !version || showForm ? (
        showForm || !version ? (
          version || showForm ? <VersionForm examId={examId!} first={!version} onDone={() => setShowForm(false)} /> : (
            <Card><EmptyState icon={BookOpen} title="No syllabus version yet"
              description="Add the version you are following, with its source. Topics are added under it. Nothing is pre-filled from memory."
              action={<Button onClick={() => setShowForm(true)}>Add syllabus version</Button>} /></Card>
          )
        ) : null
      ) : (
        <Card className="space-y-2">
          <div className="flex items-center gap-2">
            <select className={field} aria-label="Syllabus version" value={version.id} onChange={(e) => setVersionId(e.target.value)}>
              {versions.data!.map((v) => <option key={v.id} value={v.id}>{v.label}{v.is_current ? ' (current)' : ''}</option>)}
            </select>
            <Button variant="ghost" onClick={() => setShowForm(true)}>New</Button>
          </div>
          <p className="text-xs text-muted">
            {VERIFY[version.verification]}{version.published_on ? ` · published ${version.published_on}` : ''}{version.source_note ? ` · ${version.source_note}` : ''}
          </p>
          {version.verification === 'unverified' && <p className="text-xs text-warning">Not checked against the official notification. Do not treat it as the latest official syllabus.</p>}
          {!version.is_current && <Button variant="ghost" onClick={() => void makeCurrent(version).then(refresh).catch((e) => setErr(friendlyError(e)))}>Make this the current version</Button>}
        </Card>
      )}
      {err && <p role="alert" className="text-sm text-danger">{err}</p>}

      {version && !showForm && (
        <>
          <Card className="space-y-2">
            <p className="text-sm text-muted">Overall progress</p>
            <p className="text-2xl font-bold">{overall.percent === null ? 'No data yet' : `${overall.percent}%`}</p>
            {overall.percent !== null && <ProgressBar value={overall.percent} label="Syllabus completion" />}
            <p className="text-xs text-muted">
              {overall.total === 0 ? 'Add topics to start tracking.' : STATUSES.map((s) => `${STATUS_LABELS[s]} ${overall.counts[s]}`).join(' · ')}
            </p>
          </Card>
          <div className="flex gap-2">
            <input className={field} type="search" placeholder="Search topics" aria-label="Search topics" value={query} onChange={(e) => setQuery(e.target.value)} />
            <select className={`${field} max-w-40`} aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value as Status | 'all')}>
              <option value="all">All</option>
              {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
            </select>
          </div>
          {tree.isLoading && <Skeleton className="h-40 w-full" />}
          {tree.error && <p role="alert" className="text-danger">{friendlyError(tree.error)}</p>}
          {filtering && shown.length === 0 && <p className="text-sm text-muted">No topics match this search.</p>}
          <Card>
            {shown.map((p) => (
              <Node key={p.id} table="syllabus_papers" id={p.id} title={p.title} forceOpen={filtering}
                meta={<span className="text-xs text-muted">{pct(computeProgress(topicsOf([p])))}</span>}>
                {p.syllabus_units.map((u) => (
                  <Node key={u.id} table="syllabus_units" id={u.id} title={u.title} depth={1} forceOpen={filtering}
                    meta={<span className="text-xs text-muted">{pct(computeProgress(u.syllabus_topics))}</span>}>
                    {u.syllabus_topics.map((t) => (
                      <Node key={t.id} table="syllabus_topics" id={t.id} title={t.title} depth={1} forceOpen={filtering}
                        meta={<span className="text-xs text-muted">{STATUS_LABELS[t.status]}</span>}>
                        <TopicPanel topic={t} forceOpen={filtering} />
                      </Node>
                    ))}
                    {!filtering && <InlineAdd placeholder="Add topic" onAdd={(title) => insertRow('syllabus_topics', { unit_id: u.id, title, position: u.syllabus_topics.length })} />}
                  </Node>
                ))}
                {!filtering && <InlineAdd placeholder="Add unit" onAdd={(title) => insertRow('syllabus_units', { paper_id: p.id, title, position: p.syllabus_units.length })} />}
              </Node>
            ))}
            {!filtering && <InlineAdd placeholder="Add paper" onAdd={(title) => insertRow('syllabus_papers', { version_id: version.id, title, position: all.length })} />}
          </Card>
        </>
      )}
    </div>
  )
}
