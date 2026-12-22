import { useState } from 'react'
import type { ReactNode } from 'react'
import { ChevronDown, ChevronRight, Pencil, Trash2 } from 'lucide-react'
import { Button } from '../../components/common/Button'
import { deleteRow, friendlyError, updateRow } from './api'
import type { Table } from './api'
import { useRefresh } from './hooks'

export const field = 'min-h-11 w-full rounded-xl border border-border bg-bg px-3 text-sm'

export function InlineAdd({ placeholder, onAdd }: { placeholder: string; onAdd: (title: string) => Promise<unknown> }) {
  const refresh = useRefresh()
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
        <Button variant="ghost" onClick={() => void add()}>Add</Button>
      </div>
      {err && <p role="alert" className="mt-1 text-xs text-danger">{err}</p>}
    </div>
  )
}

export function Node({ table, id, title, meta, leaf = false, depth = 0, forceOpen = false, children }: {
  table: Table; id: string; title: string; meta?: ReactNode; leaf?: boolean
  depth?: number; forceOpen?: boolean; children?: ReactNode
}) {
  const refresh = useRefresh()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(title)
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
            <input className={field} value={text} aria-label="Title" onChange={(e) => setText(e.target.value)} />
            <Button onClick={() => void run(async () => { if (text.trim()) await updateRow(table, id, { title: text.trim() }); setEditing(false) })}>Save</Button>
            <Button variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
          </>
        ) : (
          <>
            {leaf ? (
              <span className="flex-1 text-sm">{title}</span>
            ) : (
              <button className="flex min-h-11 flex-1 items-center gap-2 text-left" aria-expanded={isOpen} onClick={() => setOpen(!open)}>
                {isOpen ? <ChevronDown size={16} aria-hidden /> : <ChevronRight size={16} aria-hidden />}
                <span className="text-sm font-medium">{title}</span>
              </button>
            )}
            {meta}
            <button className={icon} aria-label={`Rename ${title}`} onClick={() => { setText(title); setEditing(true) }}><Pencil size={15} /></button>
            {confirm ? (
              <>
                <Button variant="ghost" className="text-danger" onClick={() => void run(() => deleteRow(table, id))}>Delete</Button>
                <Button variant="ghost" onClick={() => setConfirm(false)}>Keep</Button>
              </>
            ) : (
              <button className={icon} aria-label={`Delete ${title}`} onClick={() => setConfirm(true)}><Trash2 size={15} /></button>
            )}
          </>
        )}
      </div>
      {err && <p role="alert" className="pb-1 text-xs text-danger">{err}</p>}
      {isOpen && !leaf && <div>{children}</div>}
    </div>
  )
}
