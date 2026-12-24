import { describe, it, expect } from 'vitest'
import { groupByArea } from './CommonView'
import { pick } from '../../i18n/store'
import { PACK, packCounts } from './pack'
import type { AreaUnit } from './api'

const u = (id: string, exam: string, keys: string[]): AreaUnit => ({
  id, kind: 'area', exam, examHi: null, paper: 'P', paperHi: null, unit: 'U', unitHi: null, areaKeys: keys,
})

describe('common areas', () => {
  it('lists only areas that appear in two or more exams', () => {
    const g = groupByArea([u('1', 'A', ['ode', 'pde']), u('2', 'B', ['ode']), u('3', 'A', ['pde'])])
    expect(g.map(([k]) => k)).toEqual(['ode'])
  })
})

describe('syllabus pack', () => {
  it('has the six exams, each with papers, units and topics', () => {
    expect(PACK.map((e) => e.code)).toContain('RPSC-AP-MATH')
    for (const e of PACK) {
      const c = packCounts(e)
      expect(c.papers).toBeGreaterThan(0)
      expect(c.topics).toBeGreaterThan(c.units)
      expect(e.source_note).toMatch(/not checked/i)
    }
  })
  it('never contains empty titles', () => {
    for (const e of PACK) for (const p of e.papers) for (const un of p.units) {
      expect(un.title.trim()).not.toBe('')
      for (const tp of un.topics) expect(tp.title.trim().length).toBeGreaterThan(1)
    }
  })
  it('has a Hindi name for every topic that is not just a symbol (M/M/C, Fe, Ca)', () => {
    const devanagari = /[\u0900-\u097f]/
    const missing: string[] = []
    for (const e of PACK) for (const p of e.papers) for (const un of p.units) for (const tp of un.topics)
      if (!devanagari.test(pick('hi', tp.title)) && /[A-Za-z]{3,}/.test(pick('hi', tp.title))) missing.push(tp.title)
    expect(missing).toEqual([])
  })
})
