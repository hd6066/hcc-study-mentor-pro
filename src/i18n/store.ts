import { create } from 'zustand'
import { en, hi } from './strings'
import type { Key } from './strings'

export type Lang = 'en' | 'hi'
const KEY = 'hcc-lang'

function initial(): Lang {
  try {
    const v = localStorage.getItem(KEY)
    if (v === 'en' || v === 'hi') return v
  } catch {
    /* storage unavailable */
  }
  return typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('hi') ? 'hi' : 'en'
}

interface I18nState {
  lang: Lang
  setLang: (l: Lang) => void
}

export const useI18n = create<I18nState>((set) => ({
  lang: initial(),
  setLang: (lang) => {
    try {
      localStorage.setItem(KEY, lang)
    } catch {
      /* storage unavailable */
    }
    document.documentElement.lang = lang
    set({ lang })
  },
}))

export function translate(lang: Lang, key: Key, vars?: Record<string, string | number>): string {
  let s: string = (lang === 'hi' ? hi : en)[key]
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v))
  return s
}

export function useT() {
  const lang = useI18n((s) => s.lang)
  return (key: Key, vars?: Record<string, string | number>) => translate(lang, key, vars)
}

/** Shows the Hindi name when Hindi is selected and one exists; otherwise the PDF wording. */
export function pick(lang: Lang, english: string, hindi?: string | null): string {
  return lang === 'hi' && hindi ? hindi : english
}
