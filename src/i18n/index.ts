/**
 * LANGUAGE: English (the source), US/Latin American Spanish or Canadian French.
 *
 * Every screen is written in English. In another language, a translation layer swaps
 * each piece of English text on the page for its translation (es.ts, fr.ts) as it
 * appears, and swaps it back when the language changes. So screens need no changes to
 * be translated: a new English string only needs its translations adding.
 *
 * Text that's split up before it's shown (the help articles' **bold** words) is
 * translated whole first with t(), so the sentence is translated, not its pieces.
 * Anything inside [data-no-translate] (names, addresses, notes people type) is left alone.
 */
import { create } from "zustand"
import { persist } from "zustand/middleware"
import { es, esReplace, esTemplates } from "@/i18n/es"
import { fr, frReplace, frTemplates } from "@/i18n/fr"

export type Lang = "en" | "es" | "fr"
/** Each language with its flag (public/flags, from the MIT-licensed flag-icons set), so it can be
 *  spotted without reading. English shows the US flag: these are North American products. */
export const LANGS: { id: Lang; label: string; short: string; flag: string; locale: string }[] = [
  { id: "en", label: "English", short: "EN", flag: "/flags/us.svg", locale: "en-US" },
  { id: "es", label: "Español", short: "ES", flag: "/flags/mx.svg", locale: "es-US" },
  { id: "fr", label: "Français", short: "FR", flag: "/flags/ca.svg", locale: "fr-CA" },
]

export const useLang = create<{ lang: Lang; setLang: (l: Lang) => void }>()(
  persist((set) => ({ lang: "en", setLang: (lang) => set({ lang }) }), { name: "app-language" }),
)

function norm(s: string) {
  return s.replace(/\s+/g, " ").trim()
}
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/** "Continue to {0}" becomes a pattern; the parts that change are translated too where they're words.
 *  Longest fixed text first, so "Site work priced for {0}, {1}" wins over "{0}, {1}". */
type Pattern = [RegExp, (m: RegExpMatchArray, tr: (s: string) => string) => string]
type Replace = [RegExp, string | ((...m: string[]) => string)][]
function patterns(templates: Record<string, string>): Pattern[] {
  return Object.entries(templates)
    .map(([en, to]) => {
      const parts = norm(en).split(/\{(\d)\}/)
      const order: number[] = []
      let src = "^"
      parts.forEach((p, i) => {
        if (i % 2) {
          order.push(Number(p))
          src += "(.+?)"
        } else src += esc(p)
      })
      const fixed = parts.filter((_, i) => i % 2 === 0).join("").replace(/\W/g, "").length
      const fn: Pattern[1] = (m, tr) => to.replace(/\{(\d)\}/g, (_, n) => tr(m[order.indexOf(Number(n)) + 1] ?? ""))
      return { re: new RegExp(src + "$"), fn, fixed }
    })
    .filter((p) => p.fixed >= 3)
    .sort((a, b) => b.fixed - a.fixed)
    .map((p) => [p.re, p.fn] as Pattern)
}
function tables(d: Record<string, string>, templates: Record<string, string>, replace: Replace) {
  return {
    dict: new Map(Object.entries(d).map(([k, v]) => [norm(k), v])),
    /** lower-case lookup, for words that appear mid-sentence ("Continue to walls and doors") */
    lower: new Map(Object.entries(d).map(([k, v]) => [norm(k).toLowerCase(), v])),
    patterns: patterns(templates),
    replace,
  }
}
const TABLES = { es: tables(es, esTemplates, esReplace as Replace), fr: tables(fr, frTemplates, frReplace as Replace) }

/** The translation of an English string, or null when there isn't one. Keeps the string's outer spaces. */
export function translate(s: string, lang: Lang = useLang.getState().lang): string | null {
  if (lang === "en") return null
  const T = TABLES[lang]
  const core = norm(s)
  if (!core || !/[A-Za-z]/.test(core)) return null
  let out = T.dict.get(core) ?? null
  if (out === null && /^[a-z]/.test(core)) {
    const l = T.lower.get(core.toLowerCase())
    if (l) out = lowerFirst(l)
  }
  if (out === null) {
    for (const [re, fn] of T.patterns) {
      const m = core.match(re)
      if (m) {
        out = fn(m, (x: string) => translate(x, lang) ?? x)
        break
      }
    }
  }
  if (out === null) {
    // built from pieces: swap the pieces we know
    let r = core
    for (const [re, to] of T.replace) r = r.replace(re, to as never)
    if (r !== core) out = r
  }
  if (out === null) return null
  const lead = s.match(/^\s*/)![0]
  const trail = s.match(/\s*$/)![0]
  return lead + out + trail
}

/** For code that needs a whole sentence translated before it's split up (help articles). */
export function useT() {
  const lang = useLang((s) => s.lang)
  return (s: string) => translate(s, lang) ?? s
}
/** The same, outside React. */
export const t = (s: string) => translate(s) ?? s

/** Locale for dates and numbers. */
export const locale = () => LANGS.find((l) => l.id === useLang.getState().lang)!.locale

// ---------------------------------------------------------------- the page layer
const ATTRS = ["placeholder", "title", "aria-label", "alt"]
const textOrig = new WeakMap<Text, { en: string; tr: string }>()
const attrOrig = new WeakMap<Element, Record<string, { en: string; tr: string }>>()
let observer: MutationObserver | null = null
/** dev aid: English text seen on the page with no translation yet */
export const missing = new Set<string>()

const skip = (el: Element | null) => !!el?.closest("script,style,textarea,[data-no-translate],[contenteditable=true]")

function doText(n: Text) {
  const cur = n.nodeValue ?? ""
  const known = textOrig.get(n)
  if (known && cur === known.tr) return // our own change
  if (skip(n.parentElement)) return
  const tr = translate(cur)
  if (tr === null) {
    if (/[A-Za-z]{3}/.test(cur) && !known) missing.add(norm(cur))
    if (known) textOrig.delete(n)
    return
  }
  textOrig.set(n, { en: cur, tr })
  if (tr !== cur) n.nodeValue = tr
}
function doAttrs(el: Element) {
  if (skip(el)) return
  for (const a of ATTRS) {
    const cur = el.getAttribute(a)
    if (cur == null) continue
    const rec = (attrOrig.get(el) ?? {}) as Record<string, { en: string; tr: string }>
    if (rec[a] && cur === rec[a].tr) continue
    const tr = translate(cur)
    if (tr === null) continue
    rec[a] = { en: cur, tr }
    attrOrig.set(el, rec)
    if (tr !== cur) el.setAttribute(a, tr)
  }
}
function sweep(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) return doText(root as Text)
  if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return
  if (root.nodeType === Node.ELEMENT_NODE) doAttrs(root as Element)
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
  for (let n = w.nextNode(); n; n = w.nextNode()) (n.nodeType === Node.TEXT_NODE ? doText(n as Text) : doAttrs(n as Element))
}
function restore(root: Node) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (n.nodeType === Node.TEXT_NODE) {
      const k = textOrig.get(n as Text)
      if (k && n.nodeValue === k.tr) n.nodeValue = k.en
      textOrig.delete(n as Text)
    } else {
      const rec = attrOrig.get(n as Element)
      if (rec) for (const [a, v] of Object.entries(rec)) if ((n as Element).getAttribute(a) === v.tr) (n as Element).setAttribute(a, v.en)
      attrOrig.delete(n as Element)
    }
  }
}

let title = ""
function apply(lang: Lang) {
  document.documentElement.lang = lang
  if (!title) title = document.title
  // back to English first, so a switch between two other languages starts clean
  observer?.disconnect()
  observer = null
  restore(document.body)
  document.title = title
  if (lang === "en") return
  document.title = translate(title, lang) ?? title
  sweep(document.body)
  observer = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === "characterData") doText(m.target as Text)
      else if (m.type === "attributes") doAttrs(m.target as Element)
      else m.addedNodes.forEach((n) => sweep(n))
    }
  })
  observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS })
}

/** Starts the layer; follows the language setting from then on. */
export function startTranslation() {
  apply(useLang.getState().lang)
  useLang.subscribe((s, prev) => s.lang !== prev.lang && apply(s.lang))
  ;(window as unknown as { __missingText: () => string[] }).__missingText = () => [...missing].sort()
}
