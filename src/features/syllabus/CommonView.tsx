import { useMemo } from 'react'
import { Share2 } from 'lucide-react'
import { Card } from '../../components/common/Card'
import { EmptyState } from '../../components/common/EmptyState'
import { Skeleton } from '../../components/common/Skeleton'
import { pick, useI18n, useT } from '../../i18n/store'
import { friendlyError } from './api'
import type { AreaUnit } from './api'
import { areaName } from './areas'
import { useAreaUnits } from './hooks'

export function groupByArea(units: AreaUnit[]): [string, AreaUnit[]][] {
  const map = new Map<string, AreaUnit[]>()
  for (const u of units) for (const k of u.areaKeys) map.set(k, [...(map.get(k) ?? []), u])
  return [...map.entries()]
    .filter(([, list]) => new Set(list.map((u) => u.exam)).size >= 2)
    .sort((a, b) => new Set(b[1].map((u) => u.exam)).size - new Set(a[1].map((u) => u.exam)).size || b[1].length - a[1].length)
}

export function CommonView() {
  const t = useT()
  const lang = useI18n((s) => s.lang)
  const q = useAreaUnits()
  const groups = useMemo(() => groupByArea(q.data ?? []), [q.data])
  if (q.isLoading) return <Skeleton className="h-40 w-full" />
  if (q.error) return <p role="alert" className="text-danger">{friendlyError(q.error)}</p>
  return (
    <div className="space-y-3">
      <div>
        <h2 className="font-semibold">{t('com.title')}</h2>
        <p className="text-xs text-muted">{t('com.desc')}</p>
      </div>
      {groups.length === 0 && <Card><EmptyState icon={Share2} title={t('com.title')} description={t('com.empty')} /></Card>}
      {groups.map(([key, list]) => (
        <Card key={key}>
          <p className="text-sm font-semibold">{areaName(key, lang)}</p>
          <ul className="mt-2 list-inside list-disc space-y-0.5">
            {list.map((u) => (
              <li key={u.id} className="text-xs">
                {[pick(lang, u.exam, u.examHi), pick(lang, u.paper, u.paperHi), pick(lang, u.unit, u.unitHi)].join(' · ')}
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  )
}
