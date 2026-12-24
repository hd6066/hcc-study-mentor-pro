import { useCallback, useState } from 'react'
import { Pause, Play, Square } from 'lucide-react'
import { Button } from '../../components/common/Button'
import { Card } from '../../components/common/Card'
import { pick, useI18n, useT } from '../../i18n/store'
import { field } from '../syllabus/components'
import { TopicPicker } from './TopicPicker'
import type { PickedTopic } from './TopicPicker'
import { breakMs, clock, focusMs, isRunning, isTimeUp, remainingMs, validateExtra } from './session'
import type { Mode } from './session'
import { useTracker } from './store'
import { useNow } from './useNow'

const PRESETS = [25, 45, 60, 90]

export function StartPanel() {
  const t = useT()
  const begin = useTracker((s) => s.begin)
  const [topic, setTopic] = useState<PickedTopic | null>(null)
  const [mode, setMode] = useState<Mode>('stopwatch')
  const [minutes, setMinutes] = useState(45)
  const onTopic = useCallback((p: PickedTopic | null) => setTopic(p), [])
  return (
    <Card className="space-y-3">
      <h2 className="font-semibold">{t('tr.pick')}</h2>
      <TopicPicker onChange={onTopic} />
      <div className="flex gap-2" role="group" aria-label="Mode">
        {(['stopwatch', 'countdown'] as const).map((m) => (
          <button key={m} aria-pressed={mode === m} onClick={() => setMode(m)}
            className={`min-h-11 flex-1 rounded-xl text-sm font-medium ${mode === m ? 'bg-primary text-primary-fg' : 'border border-border bg-surface'}`}>
            {t(`tr.${m}`)}
          </button>
        ))}
      </div>
      {mode === 'countdown' && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button key={p} onClick={() => setMinutes(p)} aria-pressed={minutes === p}
                className={`min-h-10 rounded-xl px-3 text-sm ${minutes === p ? 'bg-primary text-primary-fg' : 'border border-border bg-surface'}`}>{p}</button>
            ))}
          </div>
          <label className="block text-xs text-muted">{t('tr.minutes')}
            <input className={field} type="number" min={1} max={720} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} />
          </label>
        </div>
      )}
      <Button className="w-full" disabled={!topic || (mode === 'countdown' && !(minutes >= 1 && minutes <= 720))}
        onClick={() => topic && begin({ topicId: topic.id, topicTitle: topic.title, topicTitleHi: topic.titleHi, examName: topic.examName, examNameHi: topic.examNameHi, mode, plannedMs: mode === 'countdown' ? Math.round(minutes) * 60000 : null })}>
        <Play size={16} aria-hidden className="mr-2" />{t('tr.start')}
      </Button>
    </Card>
  )
}

export function ActivePanel() {
  const t = useT()
  const lang = useI18n((s) => s.lang)
  const { active, interrupted, pause, resume, setNotes, countGap, keepStopped, finish } = useTracker()
  const now = useNow(!!active && !!isRunning(active))
  const [finishing, setFinishing] = useState(false)
  const [solved, setSolved] = useState('')
  const [correct, setCorrect] = useState('')
  const [understanding, setUnderstanding] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [result, setResult] = useState<'saved' | 'queued' | null>(null)
  if (!active) return result ? <p role="status" className={`text-sm ${result === 'saved' ? 'text-success' : 'text-warning'}`}>{result === 'saved' ? t('tr.saved') : t('tr.queued')}</p> : null

  const running = isRunning(active)
  const up = isTimeUp(active, now)
  const shown = active.mode === 'countdown' ? (remainingMs(active, now) ?? 0) : focusMs(active, now)
  const num = (v: string) => (v.trim() === '' ? null : Math.max(0, Math.floor(Number(v))))
  async function save() {
    const extra = { questionsSolved: num(solved), questionsCorrect: num(correct), understanding: num(understanding) }
    const bad = validateExtra(extra)
    if (bad) return setErr(t(bad))
    setResult(await finish(extra))
    setFinishing(false)
  }

  return (
    <Card className="space-y-3">
      <div>
        <p className="text-sm font-semibold">{pick(lang, active.topicTitle, active.topicTitleHi)}</p>
        <p className="text-xs text-muted">{pick(lang, active.examName, active.examNameHi)}</p>
      </div>
      {interrupted && (
        <div role="alert" className="space-y-2 rounded-xl border border-warning p-3 text-sm">
          <p>{t('tr.interrupted', { t: new Date(interrupted.at).toLocaleTimeString(lang === 'hi' ? 'hi-IN' : 'en-IN', { hour: '2-digit', minute: '2-digit' }), m: Math.round(interrupted.gapMs / 60000) })}</p>
          <div className="flex gap-2">
            <Button onClick={countGap}>{t('tr.countIt')}</Button>
            <Button variant="ghost" onClick={keepStopped}>{t('tr.dontCount')}</Button>
          </div>
        </div>
      )}
      <p className="text-center text-5xl font-bold tabular-nums" aria-live="off">{clock(shown)}</p>
      <p className="text-center text-sm text-muted">
        {up ? t('tr.timesUp') : running ? t('tr.running') : t('tr.onBreak')} · {active.mode === 'countdown' ? `${t('tr.focus')} ${clock(focusMs(active, now))} · ` : ''}{t('tr.breaks', { m: Math.round(breakMs(active, now) / 60000) })}
      </p>
      {!finishing && (
        <>
          <div className="flex gap-2">
            {running
              ? <Button variant="ghost" className="flex-1" onClick={pause}><Pause size={16} aria-hidden className="mr-2" />{t('tr.pause')}</Button>
              : <Button variant="ghost" className="flex-1" disabled={up} onClick={resume}><Play size={16} aria-hidden className="mr-2" />{t('tr.resume')}</Button>}
            <Button className="flex-1" onClick={() => setFinishing(true)}><Square size={16} aria-hidden className="mr-2" />{t('tr.finish')}</Button>
          </div>
          <label className="block text-xs text-muted">{t('tr.notes')}
            <textarea className={`${field} py-2`} rows={2} value={active.notes} onChange={(e) => setNotes(e.target.value)} />
          </label>
        </>
      )}
      {finishing && (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs text-muted">{t('tr.solved')}<input className={field} type="number" min={0} value={solved} onChange={(e) => setSolved(e.target.value)} /></label>
            <label className="text-xs text-muted">{t('tr.correct')}<input className={field} type="number" min={0} value={correct} onChange={(e) => setCorrect(e.target.value)} /></label>
          </div>
          <label className="block text-xs text-muted">{t('tr.understanding')}
            <select className={field} value={understanding} onChange={(e) => setUnderstanding(e.target.value)}>
              <option value="">—</option>
              {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          {err && <p role="alert" className="text-sm text-danger">{err}</p>}
          <div className="flex gap-2">
            <Button className="flex-1" onClick={() => void save()}>{t('tr.saveSession')}</Button>
            <Button variant="ghost" onClick={() => { setFinishing(false); setErr(null) }}>{t('common.cancel')}</Button>
          </div>
        </div>
      )}
    </Card>
  )
}
