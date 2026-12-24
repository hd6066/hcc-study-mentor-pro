import { describe, it, expect } from 'vitest'
import { en, hi } from './strings'
import { pick, translate } from './store'

describe('i18n', () => {
  it('has a Hindi string for every English key', () => {
    expect(Object.keys(hi).sort()).toEqual(Object.keys(en).sort())
  })
  it('fills in variables', () => {
    expect(translate('en', 'upd.banner', { v: '1.2.3' })).toBe('Version 1.2.3 is available.')
    expect(translate('hi', 'upd.banner', { v: '1.2.3' })).toContain('1.2.3')
  })
  it('falls back to the PDF wording when no Hindi name exists', () => {
    expect(pick('hi', 'Calculus', 'कलन')).toBe('कलन')
    expect(pick('hi', 'Calculus', null)).toBe('Calculus')
    expect(pick('en', 'Calculus', 'कलन')).toBe('Calculus')
  })
  it('uses the app translation for topics, but your own edit wins', () => {
    expect(pick('hi', 'Curvature')).toBe('वक्रता')
    expect(pick('hi', 'Curvature', 'मेरा नाम')).toBe('मेरा नाम')
    expect(pick('en', 'Curvature')).toBe('Curvature')
  })
})
