import { describe, it, expect } from 'vitest'
import { AiError, parseAiResponse } from './ai'

const rec = { title: 'Revise groups', recommendation: 'Revise Lagrange theorem', reason: 'Due 3 days ago', evidence: ['revision due: 3 days'], priority: 4, suggestedMinutes: 30, expectedOutcome: 'Fresher recall', confidence: 'medium' as const }

describe('AI response checking', () => {
  it('accepts a well-formed answer and its usage figures', () => {
    const r = parseAiResponse({ ok: true, cached: false, data: { recommendations: [rec] }, usage: { requests: 3, limit: 30 } })
    expect(r.data.recommendations).toHaveLength(1)
    expect(r.usage).toEqual({ requests: 3, limit: 30 })
  })
  it('rejects answers that break the schema instead of showing them', () => {
    expect(() => parseAiResponse({ ok: true, data: { recommendations: [{ ...rec, priority: 9 }] } })).toThrow(AiError)
    expect(() => parseAiResponse({ ok: true, data: { recommendations: [{ ...rec, evidence: undefined }] } })).toThrow(AiError)
    expect(() => parseAiResponse({ ok: true, data: 'free text' })).toThrow(AiError)
    expect(() => parseAiResponse(null)).toThrow(AiError)
  })
  it('turns server error codes into known errors', () => {
    for (const code of ['not_configured', 'rate_limited', 'provider_error']) {
      try { parseAiResponse({ ok: false, code }); throw new Error('should fail') } catch (e) { expect((e as AiError).code).toBe(code) }
    }
    try { parseAiResponse({ ok: false, code: 'something new' }) } catch (e) { expect((e as AiError).code).toBe('server_error') }
  })
})
