import type { Key } from '../../i18n/strings'
import { encodeReasons, renderReason } from '../planner/reasons'
import type { Facts } from './facts'

export type TFn = (key: Key, vars?: Record<string, string | number>) => string
export type Tab = 'today' | 'week'
export interface Rec {
  id: string; tab: Tab; origin: 'rule' | 'ai'
  title: string; body: string; reason: string; evidence: string[]
  priority: number; minutes: number | null; outcome: string; confidence: 'high' | 'medium' | 'low'; uncertainty?: string | null
}

/** Rule-based suggestions. They work offline, use only your records, and say how sure they are. */
export function ruleRecs(f: Facts, t: TFn, lang: 'en' | 'hi' = 'en'): Rec[] {
  const out: Rec[] = []
  const nm = (en: string, hi: string | null) => (lang === 'hi' && hi ? hi : en)
  const add = (r: Omit<Rec, 'origin'>) => out.push({ ...r, origin: 'rule' })

  if (f.exams.length === 0) {
    add({ id: 'no-syllabus', tab: 'today', title: t('mn.noSyllabus.title'), body: t('mn.noSyllabus.body'), reason: t('mn.noSyllabus.reason'), evidence: [], priority: 5, minutes: null, outcome: t('mn.noSyllabus.outcome'), confidence: 'high' })
    return out
  }
  if (!f.hasAnyRecords) {
    add({ id: 'start', tab: 'today', title: t('mn.start.title'), body: t('mn.start.body'), reason: t('mn.start.reason'), evidence: [], priority: 4, minutes: null, outcome: t('mn.start.outcome'), confidence: 'low', uncertainty: t('mn.start.unc') })
  }

  if (f.today.planned.length > 0) {
    const total = f.today.planned.reduce((n, i) => n + i.minutes, 0)
    add({
      id: 'plan', tab: 'today', title: t('mn.plan.title'), body: t('mn.plan.body', { n: f.today.planned.length, m: total }), reason: t('mn.plan.reason'),
      evidence: f.today.planned.slice(0, 5).map((i) => t('mn.plan.item', { topic: nm(i.topic, i.topicHi), type: t(`pl.type.${i.type}`), m: i.minutes, why: renderReason(encodeReasons(i.reasons), t) })),
      priority: 5, minutes: total, outcome: t('mn.plan.outcome'), confidence: 'high',
    })
  } else if (f.today.availableMinutes === 0) {
    add({ id: 'no-time', tab: 'today', title: t('mn.noTime.title'), body: t('mn.noTime.body'), reason: t('mn.noTime.reason'), evidence: [], priority: 2, minutes: null, outcome: t('mn.noTime.outcome'), confidence: 'medium' })
  }

  if (f.revision.dueNow > 0) {
    const k = Math.min(f.revision.dueNow, f.revision.cap)
    add({
      id: 'revision', tab: 'today', title: t('mn.rev.title'), body: t('mn.rev.body', { n: f.revision.dueNow, k }), reason: t('mn.rev.reason'),
      evidence: [t('mn.rev.ev1', { n: f.revision.dueNow }), t('mn.rev.ev2', { d: f.revision.overdueMax })],
      priority: f.revision.overdueMax > 7 ? 5 : 4, minutes: Math.min(240, k * 25), outcome: t('mn.rev.outcome'), confidence: 'high',
    })
  }

  if (f.revision.backlog > 0 || f.tasks.missed14 >= 3 || f.tasks.overdue > 0) {
    add({
      id: 'backlog', tab: 'today', title: t('mn.back.title'), body: t('mn.back.body'), reason: t('mn.back.reason'),
      evidence: [t('mn.back.ev1', { n: f.revision.backlog }), t('mn.back.ev2', { n: f.tasks.missed14 }), t('mn.back.ev3', { n: f.tasks.overdue })],
      priority: 4, minutes: null, outcome: t('mn.back.outcome'), confidence: 'medium',
    })
  }

  if (f.weak.length > 0) {
    const top = f.weak.slice(0, 3)
    add({
      id: 'weak', tab: 'today', title: t('mn.weak.title'), body: top.map((w) => nm(w.topic, w.topicHi)).join('; '), reason: t('mn.weak.reason'),
      evidence: top.map((w) => (w.accuracy !== null ? t('mn.weak.evAcc', { topic: nm(w.topic, w.topicHi), a: w.accuracy, n: w.attempted }) : t('mn.weak.evConf', { topic: nm(w.topic, w.topicHi), c: w.confidence ?? '—' }))),
      priority: 4, minutes: top.length * 30, outcome: t('mn.weak.outcome'), confidence: top.every((w) => w.accuracy === null && w.confidence === null) ? 'low' : 'medium',
    })
  }

  // ---- week ----
  if (f.week.minutes > 0 || f.week.prevMinutes > 0) {
    const drop = f.week.prevMinutes > 0 && f.week.minutes < f.week.prevMinutes * 0.7
    add({
      id: 'weekly', tab: 'week', title: t('mn.week.title'), body: t('mn.week.body', { m: f.week.minutes, p: f.week.prevMinutes, d: f.week.studyDays }), reason: t('mn.week.reason'),
      evidence: [t('mn.week.ev1', { n: f.week.sessions }), t('mn.week.ev2', { n: f.week.revisions }), t('mn.week.note')],
      priority: drop || f.week.studyDays <= 3 ? 4 : 2, minutes: null, outcome: t('mn.week.outcome'), confidence: f.week.sessions >= 3 ? 'medium' : 'low', uncertainty: f.week.sessions >= 3 ? null : t('mn.week.unc'),
    })
  }
  if (f.neglected.length > 0) {
    add({ id: 'neglected', tab: 'week', title: t('mn.neg.title'), body: f.neglected.map((n) => `${n.paper} (${n.exam})`).join('; '), reason: t('mn.neg.reason'), evidence: [t('mn.neg.ev')], priority: 3, minutes: null, outcome: t('mn.neg.outcome'), confidence: 'medium' })
  }

  for (const e of f.exams) {
    if (e.daysLeft === null || e.daysLeft <= 0) continue
    const name = nm(e.name, e.nameHi)
    if (e.weeksToFinish === null || e.startedPerWeek === null) {
      if (e.notStarted > 0) add({ id: `pace-${e.name}`, tab: 'week', title: t('mn.pace.noData.title', { e: name }), body: t('mn.pace.noData.body'), reason: t('mn.pace.noData.reason'), evidence: [t('mn.pace.ev', { n: e.notStarted, d: e.daysLeft })], priority: 2, minutes: null, outcome: t('mn.pace.noData.outcome'), confidence: 'low', uncertainty: t('mn.pace.noData.unc') })
      continue
    }
    const late = e.weeksToFinish * 7 > e.daysLeft
    add({
      id: `pace-${e.name}`, tab: 'week', title: t(late ? 'mn.pace.late.title' : 'mn.pace.ok.title', { e: name }),
      body: t(late ? 'mn.pace.late.body' : 'mn.pace.ok.body', { w: e.weeksToFinish, d: e.daysLeft, need: Math.ceil(e.notStarted / Math.max(1, e.daysLeft / 7)) }), reason: t('mn.pace.reason'),
      evidence: [t('mn.pace.ev', { n: e.notStarted, d: e.daysLeft }), t('mn.pace.ev2', { r: e.startedPerWeek })],
      priority: late ? 5 : 2, minutes: null, outcome: t('mn.pace.outcome'), confidence: 'medium', uncertainty: t('mn.pace.unc'),
    })
  }

  const scored = f.tests.filter((x) => x.percent !== null)
  if (scored.length > 0) {
    const [a, b] = scored
    const ev = [t('mn.test.ev1', { t: a!.title, p: a!.percent!, a: a!.accuracy ?? '—', r: a!.attemptRate ?? '—' })]
    if (b) ev.push(t('mn.test.ev2', { d: Math.round((a!.percent! - b.percent!) * 10) / 10 }))
    const slow = (a!.accuracy ?? 0) >= 75 && (a!.attemptRate ?? 100) < 80
    const sloppy = (a!.attemptRate ?? 0) >= 90 && (a!.accuracy ?? 100) < 60
    add({
      id: 'tests', tab: 'week', title: t('mn.test.title'), body: t(slow ? 'mn.test.slow' : sloppy ? 'mn.test.sloppy' : 'mn.test.body'), reason: t('mn.test.reason'),
      evidence: ev, priority: slow || sloppy ? 4 : 3, minutes: null, outcome: t('mn.test.outcome'), confidence: b ? 'medium' : 'low', uncertainty: b ? null : t('mn.test.unc'),
    })
  }
  if (f.mistakesOpen >= 5) {
    add({ id: 'mistakes', tab: 'week', title: t('mn.mist.title'), body: t('mn.mist.body', { n: f.mistakesOpen }), reason: t('mn.mist.reason'), evidence: [t('mn.mist.ev', { n: f.mistakesOpen })], priority: 3, minutes: 20, outcome: t('mn.mist.outcome'), confidence: 'high' })
  }
  const wp = f.weekPlan
  const total = Object.values(wp.minutesByType).reduce((a, b) => a + b, 0)
  if (total > 0) {
    add({
      id: 'strategy', tab: 'week', title: t('mn.strat.title'), body: t('mn.strat.body', { m: total }), reason: t('mn.strat.reason'),
      evidence: [...(['new_topic', 'revision', 'weak_topic', 'practice'] as const).filter((k) => wp.minutesByType[k] > 0).map((k) => `${t(`pl.type.${k}`)}: ${wp.minutesByType[k]} min`), ...wp.minutesByExam.slice(0, 3).map((x) => `${x.exam}: ${x.minutes} min`)],
      priority: 3, minutes: null, outcome: t('mn.strat.outcome'), confidence: 'high',
    })
  }
  return out.sort((a, b) => b.priority - a.priority)
}
