import { useState } from 'react'
import { Button } from '../../components/common/Button'
import { Card } from '../../components/common/Card'
import { pick, useI18n, useT } from '../../i18n/store'
import { friendlyError } from '../syllabus/api'
import { field } from '../syllabus/components'
import { useRefresh } from '../syllabus/hooks'
import { BLOCKS, saveAvailability, saveExam } from './api'
import type { PlannerData } from './api'
import type { Block } from './engine'
import { weekAvailability } from './hooks'

export function SettingsView({ data }: { data: PlannerData }) {
  const t = useT()
  const lang = useI18n((s) => s.lang)
  const refresh = useRefresh()
  const [mins, setMins] = useState<string[]>(() => weekAvailability(data.settings).map(String))
  const [blocks, setBlocks] = useState<Block[]>(data.settings.blocks)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const days = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'long' }).format(new Date(2026, 11, 21 + i)))

  async function run(fn: () => Promise<void>) {
    try { await fn(); setMsg({ ok: true, text: t('pl.savedOk') }); await refresh() } catch (e) { setMsg({ ok: false, text: friendlyError(e) }) }
  }
  function saveHours() {
    const n = mins.map((m) => Math.round(Number(m)))
    if (n.some((m) => !Number.isFinite(m) || m < 0 || m > 1080)) return setMsg({ ok: false, text: t('pl.errHours') })
    void run(() => saveAvailability(n, blocks))
  }
  return (
    <div className="space-y-3">
      <Card className="space-y-3">
        <h2 className="font-semibold">{t('pl.hours')}</h2>
        <div className="grid grid-cols-2 gap-2">
          {days.map((d, i) => (
            <label key={d} className="text-xs text-muted">{d}
              <input className={field} type="number" min={0} max={1080} step={15} value={mins[i]} onChange={(e) => setMins(mins.map((m, j) => (j === i ? e.target.value : m)))} />
            </label>
          ))}
        </div>
        <h2 className="font-semibold">{t('pl.blocks')}</h2>
        <div className="flex flex-wrap gap-2">
          {BLOCKS.map((b) => (
            <button key={b} aria-pressed={blocks.includes(b)} onClick={() => setBlocks(blocks.includes(b) ? blocks.filter((x) => x !== b) : [...blocks, b].sort((x, y) => BLOCKS.indexOf(x) - BLOCKS.indexOf(y)))}
              className={`min-h-10 rounded-xl px-3 text-sm ${blocks.includes(b) ? 'bg-primary text-primary-fg' : 'border border-border bg-surface'}`}>{t(`pl.block.${b}`)}</button>
          ))}
        </div>
        <Button onClick={saveHours}>{t('common.save')}</Button>
      </Card>
      <Card className="space-y-3">
        {data.exams.map((e) => (
          <div key={e.id} className="space-y-2 border-b border-border pb-3 last:border-0 last:pb-0">
            <p className="text-sm font-medium">{pick(lang, e.name, e.name_hi)}</p>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs text-muted">{t('pl.examDate')}
                <input key={e.exam_date ?? 'none'} className={field} type="date" defaultValue={e.exam_date ?? ''} onBlur={(ev) => (ev.target.value || null) !== e.exam_date && void run(() => saveExam(e.id, { exam_date: ev.target.value || null }))} />
              </label>
              <label className="text-xs text-muted">{t('pl.priority')}
                <select className={field} value={e.priority} onChange={(ev) => void run(() => saveExam(e.id, { priority: Number(ev.target.value) }))}>
                  {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </label>
            </div>
          </div>
        ))}
      </Card>
      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`text-sm ${msg.ok ? 'text-success' : 'text-danger'}`}>{msg.text}</p>}
    </div>
  )
}
