import { useState } from 'react'
import type { ReactNode } from 'react'
import { ChevronDown, ChevronRight, Pencil, Trash2 } from 'lucide-react'
import { Button } from '../../components/common/Button'
import { pick, useI18n, useT } from '../../i18n/store'
import { deleteRow, friendlyError, updateRow } from './api'
import type { Table } from './api'
import { useRefresh } from './hooks'

export const field = 'min-h-11 w-full rounded-xl border border-border bg-bg px-3 text-sm'

export function InlineAdd({ placeholder, onAdd }: { placeholder: string; onAdd: (title: string) => Promise<unknown> }) {
  const refresh = useRefresh()
  const t = useT()
  const [text, setText] = useState('')
  const [err, setErr] = useState<string | null>(null)
  async function add() {
    const title = text.trim()
    if (!title) return
    setErr(null)
    try {
      await onAdd(title)
      setText('')
      await refresh()
    } catch (e) {
      setErr(friendlyError(e))
    }
  }
  return (
    <div className="py-1">
      <div className="flex gap-2">
        <input className={field} value={text} placeholder={placeholder} aria-label={placeholder}
          onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void add()} />
        <Button variant="ghost" onClick={() => void add()}>{t('common.add')}</Button>
      </div>
      {err && <p role="alert" className="mt-1 text-xs text-danger">{err}</p>}
    </div>
  )
}

export function Node({ table, id, title, titleHi, meta, leaf = false, depth = 0, forceOpen = false, children }: {
  table: Table; id: string; title: string; titleHi?: string | null; meta?: ReactNode; leaf?: boolean
  depth?: number; forceOpen?: boolean; children?: ReactNode
}) {
  const refresh = useRefresh()
  const t = useT()
  const lang = useI18n((s) => s.lang)
  const shown = pick(lang, title, titleHi)
  const column = lang === 'hi' ? 'title_hi' : 'title'
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(shown)
  const [confirm, setConfirm] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function run(fn: () => Promise<unknown>) {
    setErr(null)
    try {
      await fn()
      await refresh()
    } catch (e) {
      setErr(friendlyError(e))
      setConfirm(false)
    }
  }
  const isOpen = open || forceOpen
  const icon = 'grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface-2'

  return (
    <div className={depth ? 'ml-3 border-l border-border pl-3' : ''}>
      <div className="flex min-h-11 items-center gap-1">
        {editing ? (
          <>
            <input className={field} value={text} aria-label={t('common.rename')} onChange={(e) => setText(e.target.value)} />
            <Button onClick={() => void run(async () => { if (text.trim()) await updateRow(table, id, { [column]: text.trim() }); setEditing(false) })}>{t('common.save')}</Button>
            <Button variant="ghost" onClick={() => setEditing(false)}>{t('common.cancel')}</Button>
          </>
        ) : (
          <>
            {leaf ? (
              <span className="flex-1 text-sm">{shown}</span>
            ) : (
              <button className="flex min-h-11 flex-1 items-center gap-2 text-left" aria-expanded={isOpen} onClick={() => setOpen(!open)}>
                {isOpen ? <ChevronDown size={16} aria-hidden className="shrink-0" /> : <ChevronRight size={16} aria-hidden className="shrink-0" />}
                <span className="text-sm font-medium">{shown}</span>
              </button>
            )}
            {meta}
            <button className={icon} aria-label={`${t('common.rename')}: ${shown}`} onClick={() => { setText(shown); setEditing(true) }}><Pencil size={15} /></button>
            {confirm ? (
              <>
                <Button variant="ghost" className="text-danger" onClick={() => void run(() => deleteRow(table, id))}>{t('common.delete')}</Button>
                <Button variant="ghost" onClick={() => setConfirm(false)}>{t('common.keep')}</Button>
              </>
            ) : (
              <button className={icon} aria-label={`${t('common.delete')}: ${shown}`} onClick={() => setConfirm(true)}><Trash2 size={15} /></button>
            )}
          </>
        )}
      </div>
      {err && <p role="alert" className="pb-1 text-xs text-danger">{err}</p>}
      {isOpen && !leaf && <div>{children}</div>}
    </div>
  )
}
