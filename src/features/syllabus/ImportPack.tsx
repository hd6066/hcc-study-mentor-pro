import { useState } from 'react'
import { Button } from '../../components/common/Button'
import { Card } from '../../components/common/Card'
import { pick, useI18n, useT } from '../../i18n/store'
import { friendlyError, importPackExam } from './api'
import { useRefresh } from './hooks'
import { PACK, packCounts } from './pack'

type Outcome = { kind: 'done' | 'skipped' | 'failed'; text?: string }

export function ImportPack({ onClose }: { onClose: () => void }) {
  const t = useT()
  const lang = useI18n((s) => s.lang)
  const refresh = useRefresh()
  const [selected, setSelected] = useState<Set<string>>(() => new Set(PACK.filter((e) => e.code !== 'RPSC-SR-TEACHER-SCI').map((e) => e.code)))
  const [open, setOpen] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [results, setResults] = useState<Record<string, Outcome>>({})

  const toggle = (code: string) =>
    setSelected((s) => {
      const n = new Set(s)
      if (n.has(code)) n.delete(code)
      else n.add(code)
      return n
    })

  async function run() {
    if (selected.size === 0) return setMsg(t('imp.none'))
    setMsg(null)
    setBusy(true)
    for (const e of PACK.filter((x) => selected.has(x.code))) {
      try {
        const r = await importPackExam(e)
        setResults((p) => ({ ...p, [e.code]: { kind: r.status } }))
      } catch (err) {
        setResults((p) => ({ ...p, [e.code]: { kind: 'failed', text: friendlyError(err) } }))
      }
    }
    await refresh()
    setBusy(false)
  }

  return (
    <Card className="space-y-3">
      <h2 className="font-semibold">{t('imp.title')}</h2>
      <p className="text-xs text-muted">{t('imp.desc')}</p>
      <p className="text-xs text-warning">{t('imp.warn')}</p>
      <ul className="space-y-2">
        {PACK.map((e) => {
          const c = packCounts(e)
          const r = results[e.code]
          return (
            <li key={e.code} className="rounded-xl border border-border p-3">
              <label className="flex items-start gap-3">
                <input type="checkbox" className="mt-1 size-5" checked={selected.has(e.code)} disabled={busy} onChange={() => toggle(e.code)} />
                <span className="flex-1">
                  <span className="block text-sm font-medium">{pick(lang, e.name, e.name_hi)}</span>
                  <span className="block text-xs text-muted">{t('imp.counts', { p: c.papers, u: c.units, t: c.topics })}</span>
                </span>
              </label>
              {r && (
                <p role="status" className={`mt-1 text-xs ${r.kind === 'failed' ? 'text-danger' : 'text-success'}`}>
                  {r.kind === 'done' ? t('imp.done') : r.kind === 'skipped' ? t('imp.skipped') : `${t('imp.failed')}: ${r.text ?? ''}`}
                </p>
              )}
              <button className="mt-1 min-h-9 text-xs text-primary" onClick={() => setOpen(open === e.code ? null : e.code)}>
                {open === e.code ? t('imp.hide') : t('imp.preview')}
              </button>
              {open === e.code && (
                <div className="mt-1 space-y-2">
                  {e.papers.map((p) => (
                    <div key={p.title}>
                      <p className="text-xs font-semibold">{pick(lang, p.title, p.title_hi)}</p>
                      <ul className="list-inside list-disc">
                        {p.units.map((u) => (
                          <li key={u.title} className="text-xs text-muted">{pick(lang, u.title, u.title_hi)} ({u.topics.length})</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {msg && <p role="alert" className="text-sm text-danger">{msg}</p>}
      <div className="flex gap-2">
        <Button disabled={busy} onClick={() => void run()}>{busy ? t('imp.working') : t('imp.go')}</Button>
        <Button variant="ghost" disabled={busy} onClick={onClose}>{t('imp.close')}</Button>
      </div>
    </Card>
  )
}
