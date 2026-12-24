import { pick, useI18n, useT } from '../../i18n/store'
import { useAppearances } from './hooks'
import type { Appearance } from './api'

function Line({ a, lang }: { a: Appearance; lang: 'en' | 'hi' }) {
  const parts = [pick(lang, a.exam, a.examHi), pick(lang, a.paper, a.paperHi), pick(lang, a.unit, a.unitHi)]
  return <li className="text-xs">{parts.join(' · ')}{a.topic ? ` — ${pick(lang, a.topic)}` : ''}</li>
}

/** Shows which other syllabi contain this topic or its subject area. Reused by the study-session screen. */
export function TopicSyllabusInfo({ topicId, unitId, commonKey, areaKeys, enabled = true }: {
  topicId: string; unitId: string; commonKey: string | null; areaKeys: string[]; enabled?: boolean
}) {
  const t = useT()
  const lang = useI18n((s) => s.lang)
  const q = useAppearances(topicId, commonKey, areaKeys, unitId, enabled && (!!commonKey || areaKeys.length > 0))
  const same = (q.data ?? []).filter((a) => a.kind === 'topic')
  const area = (q.data ?? []).filter((a) => a.kind === 'area')
  return (
    <div className="rounded-xl bg-surface-2 p-3">
      <p className="text-xs font-medium">{t('info.title')}</p>
      {q.isLoading && <p className="mt-1 text-xs text-muted">{t('info.loading')}</p>}
      {q.data && same.length === 0 && area.length === 0 && <p className="mt-1 text-xs text-muted">{t('info.none')}</p>}
      {same.length > 0 && (
        <>
          <p className="mt-2 text-xs text-muted">{t('info.same')}</p>
          <ul className="list-inside list-disc space-y-0.5">{same.map((a) => <Line key={a.id} a={a} lang={lang} />)}</ul>
        </>
      )}
      {area.length > 0 && (
        <>
          <p className="mt-2 text-xs text-muted">{t('info.area')}</p>
          <ul className="list-inside list-disc space-y-0.5">{area.map((a) => <Line key={a.id} a={a} lang={lang} />)}</ul>
        </>
      )}
      <p className="mt-2 text-xs text-muted">{t('info.separate')}</p>
    </div>
  )
}
