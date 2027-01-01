import { z } from 'zod'
import { getSupabase } from '../../lib/supabase'

export type AiKind = 'daily' | 'weekly' | 'strategy' | 'report' | 'ask'
export type AiErrorCode = 'unauthorized' | 'bad_request' | 'too_large' | 'not_configured' | 'rate_limited' | 'provider_error' | 'invalid_response' | 'server_error' | 'offline'

const Rec = z.object({
  title: z.string().max(120), recommendation: z.string().max(600), reason: z.string().max(600), evidence: z.array(z.string().max(220)).max(6),
  priority: z.number().int().min(1).max(5), suggestedMinutes: z.number().int().min(0).max(240).nullable(), expectedOutcome: z.string().max(300),
  confidence: z.enum(['high', 'medium', 'low']), uncertainty: z.string().max(300).nullable().optional(),
})
export const AiOut = z.object({ recommendations: z.array(Rec).max(8), answer: z.string().max(3000).nullable().optional(), report: z.string().max(4000).nullable().optional() })
export type AiResult = z.infer<typeof AiOut>

export class AiError extends Error {
  code: AiErrorCode
  constructor(code: AiErrorCode) {
    super(code)
    this.code = code
  }
}

const CODES: AiErrorCode[] = ['unauthorized', 'bad_request', 'too_large', 'not_configured', 'rate_limited', 'provider_error', 'invalid_response', 'server_error']

/** Validates what came back. Nothing from the network is trusted until it matches the schema. */
export function parseAiResponse(body: unknown): { data: AiResult; cached: boolean; usage: { requests: number; limit: number } | null } {
  const b = body as { ok?: boolean; code?: string; cached?: boolean; data?: unknown; usage?: { requests?: number; limit?: number } } | null
  if (!b || typeof b !== 'object') throw new AiError('invalid_response')
  if (b.ok !== true) throw new AiError(CODES.includes(b.code as AiErrorCode) ? (b.code as AiErrorCode) : 'server_error')
  const r = AiOut.safeParse(b.data)
  if (!r.success) throw new AiError('invalid_response')
  const u = b.usage
  return { data: r.data, cached: b.cached === true, usage: u && typeof u.requests === 'number' && typeof u.limit === 'number' ? { requests: u.requests, limit: u.limit } : null }
}

export async function askAi(input: { kind: AiKind; lang: 'en' | 'hi'; question?: string; snapshot: Record<string, unknown> }) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new AiError('offline')
  const { data, error } = await getSupabase().functions.invoke('mentor-ai', { body: input })
  if (error) {
    const ctx = (error as { context?: Response }).context
    const parsed = ctx && typeof ctx.json === 'function' ? await ctx.json().catch(() => null) : null
    if (parsed) return parseAiResponse(parsed)
    throw new AiError('server_error')
  }
  return parseAiResponse(data)
}

export async function todayUsage(): Promise<{ requests: number; inputTokens: number; outputTokens: number } | null> {
  const day = new Date().toISOString().slice(0, 10)
  const { data } = await getSupabase().from('ai_usage').select('requests,input_tokens,output_tokens').eq('day', day).maybeSingle()
  return data ? { requests: data.requests as number, inputTokens: data.input_tokens as number, outputTokens: data.output_tokens as number } : null
}
