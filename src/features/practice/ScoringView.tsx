import { useState } from 'react'
import { Button } from '../../components/common/Button'
import { Card } from '../../components/common/Card'
import { pick, useI18n, useT } from '../../i18n/store'
import { friendlyError } from '../syllabus/api'
import { field } from '../syllabus/components'
import { useRefresh } from '../syllabus/hooks'
import { saveExamRule } from './api'
import type { ExamRule, PracticeData } from './api'
import { RULES_FROM_PDF } from './rules'
import { formatFraction, parseFraction } from './scoring'

function ExamRuleCard({ e }: { e: ExamRule }) {
  const t = useT()
  const lang = useI18n((s) => s.lang)
  const refresh = useRefresh()
  const pdf = RULES_FROM_PDF[e.code]
  const [marks, setMarks] = useState(e.marks_per_question?.toString() ?? '')
  const [neg, setNeg] = useState(formatFraction(e.negative_fraction))
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  async function save() {
    const m = marks.trim() === '' ? null : Number(marks)
    const f = parseFraction(neg)
    if ((m !== null && !(m > 0)) || (neg.trim() !== '' && f === null)) return setMsg({ ok: false, text: t('pr.errRule') })
    try { await saveExamRule(e.id, m, f); setMsg({ ok: true, text: t('pl.savedOk') }); await refresh() } catch (x) { setMsg({ ok: false, text: friendlyError(x) }) }
  }
  return (
    <Card className="space-y-2">
      <p className="text-sm font-semibold">{pick(lang, e.name, e.name_hi)}</p>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs text-muted">{t('pr.marksPer')}<input className={field} inputMode="decimal" value={marks} onChange={(ev) => setMarks(ev.target.value)} /></label>
        <label className="text-xs text-muted">{t('pr.negative')}<input className={field} value={neg} placeholder="1/3" onChange={(ev) => setNeg(ev.target.value)} /></label>
      </div>
      <p className="text-xs text-muted">{t('pr.negativeHelp')}</p>
      {pdf && <p className="text-xs">{pdf.note === 'oneThird' ? t('pr.pdfOneThird') : t('pr.pdfNoAmount')}</p>}
      {!pdf && <p className="text-xs text-muted">{t('pr.ruleMissing')}</p>}
      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`text-sm ${msg.ok ? 'text-success' : 'text-danger'}`}>{msg.text}</p>}
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void save()}>{t('pr.saveRule')}</Button>
        {pdf && <Button variant="ghost" onClick={() => { setMarks(String(pdf.marksPerQuestion ?? '')); setNeg(formatFraction(pdf.negativeFraction)) }}>{t('pr.usePdf')}</Button>}
      </div>
    </Card>
  )
}

export function ScoringView({ data }: { data: PracticeData }) {
  const t = useT()
  return <div className="space-y-3"><p className="text-xs text-muted">{t('pr.scoringNote')}</p>{data.exams.map((e) => <ExamRuleCard key={`${e.id}${e.marks_per_question}${e.negative_fraction}`} e={e} />)}</div>
}
