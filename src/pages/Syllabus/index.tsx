import { useEffect, useMemo, useState } from 'react'
import { BookOpen } from 'lucide-react'
import { Button } from '../../components/common/Button'
import { Card } from '../../components/common/Card'
import { EmptyState } from '../../components/common/EmptyState'
import { ProgressBar } from '../../components/common/ProgressBar'
import { Skeleton } from '../../components/common/Skeleton'
import { pick, useI18n, useT } from '../../i18n/store'
import { createDefaultExams, createVersion, friendlyError, insertRow, makeCurrent } from '../../features/syllabus/api'
import { CommonView } from '../../features/syllabus/CommonView'
import { InlineAdd, Node, field } from '../../features/syllabus/components'
import { useExams, useRefresh, useTree, useVersions } from '../../features/syllabus/hooks'
import { ImportPack } from '../../features/syllabus/ImportPack'
import { computeProgress, topicsOf } from '../../features/syllabus/progress'
import { TopicPanel } from '../../features/syllabus/TopicPanel'
import { filterTree, sortTree } from '../../features/syllabus/tree'
import { STATUSES } from '../../features/syllabus/types'
import type { Status, Verification } from '../../features/syllabus/types'

const VERIFY: Verification[] = ['unverified', 'user_verified', 'official']

function VersionForm({ examId, first, onDone }: { examId: string; first: boolean; onDone: () => void }) {
  const refresh = useRefresh()
  const t = useT()
  const [label, setLabel] = useState('')
  const [note, setNote] = useState('')
  const [date, setDate] = useState('')
  const [ver, setVer] = useState<Verification>('unverified')
  const [err, setErr] = useState<string | null>(null)
  async function save() {
    if (!label.trim()) return setErr(t('syl.nameRequired'))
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
      <h2 className="font-semibold">{t('syl.newVersion')}</h2>
      <input className={field} placeholder={t('syl.versionName')} value={label} onChange={(e) => setLabel(e.target.value)} />
      <input className={field} placeholder={t('syl.versionSource')} value={note} onChange={(e) => setNote(e.target.value)} />
      <label className="block text-xs text-muted">{t('syl.pubDate')}
        <input className={field} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </label>
      <select className={field} value={ver} onChange={(e) => setVer(e.target.value as Verification)} aria-label="Verification">
        {VERIFY.map((v) => <option key={v} value={v}>{t(`syl.verify.${v}`)}</option>)}
      </select>
      {err && <p role="alert" className="text-sm text-danger">{err}</p>}
      <div className="flex gap-2">
        <Button onClick={() => void save()}>{t('syl.saveVersion')}</Button>
        <Button variant="ghost" onClick={onDone}>{t('common.cancel')}</Button>
      </div>
    </Card>
  )
}

export default function Syllabus() {
  const refresh = useRefresh()
  const t = useT()
  const lang = useI18n((s) => s.lang)
  const exams = useExams()
  const [examId, setExamId] = useState<string>()
  const [versionId, setVersionId] = useState<string>()
  const [tab, setTab] = useState<'tree' | 'common'>('tree')
  const [showForm, setShowForm] = useState(false)
  const [showImport, setShowImport] = useState(false)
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
  const line = (p: ReturnType<typeof computeProgress>) => (p.percent === null ? t('syl.noTopics') : t('syl.progressLine', { p: p.percent, n: p.total }))

  if (exams.isLoading) return <div className="space-y-3"><Skeleton className="h-8 w-40" /><Skeleton className="h-40 w-full" /></div>
  if (exams.error) return <p role="alert" className="text-danger">{friendlyError(exams.error)}</p>
  if (!exams.data?.length) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        {showImport ? <ImportPack onClose={() => setShowImport(false)} /> : (
          <Card>
            <EmptyState icon={BookOpen} title={t('syl.noExams')} description={t('syl.noExamsDesc')}
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Button onClick={() => setShowImport(true)}>{t('syl.import')}</Button>
                  <Button variant="ghost" onClick={() => void createDefaultExams().then(refresh).catch((e) => setErr(friendlyError(e)))}>{t('syl.addDefaults')}</Button>
                </div>
              } />
            {err && <p role="alert" className="text-center text-sm text-danger">{err}</p>}
          </Card>
        )}
      </div>
    )
  }

  const exam = exams.data.find((e) => e.id === examId)
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">{t('nav.syllabus')}</h1>
        <Button variant="ghost" onClick={() => setShowImport(!showImport)}>{t('syl.import')}</Button>
      </div>
      {showImport && <ImportPack onClose={() => setShowImport(false)} />}
      <div className="flex gap-2" role="tablist">
        {(['tree', 'common'] as const).map((k) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`min-h-11 flex-1 rounded-xl text-sm font-medium ${tab === k ? 'bg-primary text-primary-fg' : 'border border-border bg-surface'}`}>
            {k === 'tree' ? t('syl.tabTree') : t('syl.tabCommon')}
          </button>
        ))}
      </div>

      {tab === 'common' ? <CommonView /> : (
        <>
          <select className={field} aria-label={t('syl.exam')} value={examId} onChange={(e) => { setExamId(e.target.value); setVersionId(undefined) }}>
            {exams.data.map((e) => <option key={e.id} value={e.id}>{pick(lang, e.name, e.name_hi)}</option>)}
          </select>

          {versions.isLoading ? <Skeleton className="h-24 w-full" /> : showForm ? (
            <VersionForm examId={examId!} first={!version} onDone={() => setShowForm(false)} />
          ) : !version ? (
            <Card><EmptyState icon={BookOpen} title={t('syl.noVersion')} description={t('syl.noVersionDesc')}
              action={<Button onClick={() => setShowForm(true)}>{t('syl.addVersion')}</Button>} /></Card>
          ) : (
            <Card className="space-y-2">
              <div className="flex items-center gap-2">
                <select className={field} aria-label={t('syl.version')} value={version.id} onChange={(e) => setVersionId(e.target.value)}>
                  {versions.data!.map((v) => <option key={v.id} value={v.id}>{v.label}{v.is_current ? ` ${t('syl.current')}` : ''}</option>)}
                </select>
                <Button variant="ghost" onClick={() => setShowForm(true)}>{t('syl.new')}</Button>
              </div>
              <p className="text-xs text-muted">
                {t(`syl.verify.${version.verification}`)}{version.published_on ? ` · ${t('syl.published', { d: version.published_on })}` : ''}{version.source_note ? ` · ${version.source_note}` : ''}
              </p>
              {version.verification === 'unverified' && <p className="text-xs text-warning">{t('syl.unverifiedWarn')}</p>}
              {!version.is_current && <Button variant="ghost" onClick={() => void makeCurrent(version).then(refresh).catch((e) => setErr(friendlyError(e)))}>{t('syl.makeCurrent')}</Button>}
            </Card>
          )}
          {err && <p role="alert" className="text-sm text-danger">{err}</p>}

          {version && !showForm && (
            <>
              <Card className="space-y-2">
                <p className="text-sm text-muted">{exam ? pick(lang, exam.name, exam.name_hi) : ''} · {t('syl.overall')}</p>
                <p className="text-2xl font-bold">{overall.percent === null ? t('common.noData') : `${overall.percent}%`}</p>
                {overall.percent !== null && <ProgressBar value={overall.percent} label={t('syl.overall')} />}
                <p className="text-xs text-muted">
                  {overall.total === 0 ? t('syl.addTopicsHint') : STATUSES.map((s) => `${t(`status.${s}`)} ${overall.counts[s]}`).join(' · ')}
                </p>
              </Card>
              <div className="flex gap-2">
                <input className={field} type="search" placeholder={t('syl.search')} aria-label={t('syl.search')} value={query} onChange={(e) => setQuery(e.target.value)} />
                <select className={`${field} max-w-40`} aria-label={t('syl.filter')} value={status} onChange={(e) => setStatus(e.target.value as Status | 'all')}>
                  <option value="all">{t('syl.all')}</option>
                  {STATUSES.map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
                </select>
              </div>
              {tree.isLoading && <Skeleton className="h-40 w-full" />}
              {tree.error && <p role="alert" className="text-danger">{friendlyError(tree.error)}</p>}
              {filtering && shown.length === 0 && <p className="text-sm text-muted">{t('syl.noMatch')}</p>}
              <Card>
                {shown.map((p) => (
                  <Node key={p.id} table="syllabus_papers" id={p.id} title={p.title} titleHi={p.title_hi} forceOpen={filtering}
                    meta={<span className="text-xs text-muted">{line(computeProgress(topicsOf([p])))}</span>}>
                    {p.syllabus_units.map((u) => (
                      <Node key={u.id} table="syllabus_units" id={u.id} title={u.title} titleHi={u.title_hi} depth={1} forceOpen={filtering}
                        meta={<span className="text-xs text-muted">{line(computeProgress(u.syllabus_topics))}</span>}>
                        {u.syllabus_topics.map((tp) => (
                          <Node key={tp.id} table="syllabus_topics" id={tp.id} title={tp.title} titleHi={tp.title_hi} depth={1} forceOpen={filtering}
                            meta={<span className="text-xs text-muted">{t(`status.${tp.status}`)}</span>}>
                            <TopicPanel topic={tp} unitId={u.id} areaKeys={u.area_keys ?? []} forceOpen={filtering} />
                          </Node>
                        ))}
                        {!filtering && <InlineAdd placeholder={t('syl.addTopic')} onAdd={(title) => insertRow('syllabus_topics', { unit_id: u.id, title, position: u.syllabus_topics.length })} />}
                      </Node>
                    ))}
                    {!filtering && <InlineAdd placeholder={t('syl.addUnit')} onAdd={(title) => insertRow('syllabus_units', { paper_id: p.id, title, position: p.syllabus_units.length })} />}
                  </Node>
                ))}
                {!filtering && <InlineAdd placeholder={t('syl.addPaper')} onAdd={(title) => insertRow('syllabus_papers', { version_id: version.id, title, position: all.length })} />}
              </Card>
            </>
          )}
        </>
      )}
    </div>
  )
}
