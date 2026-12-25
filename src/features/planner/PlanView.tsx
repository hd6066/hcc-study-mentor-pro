import { pick, useI18n, useT } from '../../i18n/store'
import type { TopicRow } from '../dashboard/aggregate'
import type { DayPlan } from './engine'
import { renderReason } from './reasons'
import { encodeReasons } from './reasons'
import type { NewTask } from './api'
import type { PlanTopic } from './engine'

export const toNewTasks = (plan: DayPlan, topics: PlanTopic[]): NewTask[] =>
  plan.items.map((i) => ({
    topic_id: i.topicId, task_type: i.type, planned_for: plan.date, planned_minutes: i.minutes, reason: encodeReasons(i.reasons),
    origin: 'planner', time_block: i.block, reschedule_count: topics.find((t) => t.id === i.topicId)?.missedCount ?? 0,
  }))

export function PlanItems({ plan, names }: { plan: DayPlan; names: Map<string, TopicRow> }) {
  const t = useT()
  const lang = useI18n((s) => s.lang)
  if (plan.items.length === 0) return <p className="text-sm text-muted">{t('pl.noPlan')}</p>
  const planned = plan.items.reduce((n, i) => n + i.minutes, 0)
  return (
    <div className="space-y-2">
      {plan.items.map((i) => {
        const r = names.get(i.topicId)
        return (
          <div key={i.topicId} className="space-y-1 rounded-xl border border-border p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-medium">{r ? pick(lang, r.title, r.title_hi) : i.topicId}</p>
                <p className="text-xs text-muted">{t(`pl.type.${i.type}`)}{i.block ? ` · ${t(`pl.block.${i.block}`)}` : ''}</p>
              </div>
              <p className="shrink-0 text-sm font-semibold">{t('dash.minutes', { m: i.minutes })}</p>
            </div>
            <p className="text-xs text-muted">{t('pl.why')}: {renderReason(encodeReasons(i.reasons), t)}</p>
          </div>
        )
      })}
      <p className="text-xs text-muted">{t('pl.total', { m: planned })}{plan.unusedMinutes > 0 ? ` · ${t('pl.unused', { m: plan.unusedMinutes })}` : ''}</p>
    </div>
  )
}
