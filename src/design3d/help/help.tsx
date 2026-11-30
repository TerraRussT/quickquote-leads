/**
 * HELP: the "?" button, the help panel and the "show me" highlight.
 *  - The panel opens on the answers for the screen you're on, and searches all of them.
 *  - "Show me" goes to the right screen and rings the actual control.
 *  - "Contact RPS support" sends the question with where the rep was in the app,
 *    so they don't have to explain it (demo: nothing is sent).
 */
import * as React from "react"
import { create } from "zustand"
import { ChevronLeft, ChevronRight, CircleHelp, LifeBuoy, MousePointerClick, Search, Send, ThumbsDown, ThumbsUp, X, Check } from "lucide-react"
import { ARTICLES, SCREEN_NAMES, TOPICS, byId, search, type Article } from "@/design3d/help/articles"
import { useApp, activeDesign, steps, customer } from "@/design3d/store/app"
import { describe, price } from "@/design3d/lib/design"
import { money } from "@/lib/format"
import { cn } from "@/lib/utils"
import { useT } from "@/i18n"

type View = { kind: "home" } | { kind: "article"; id: string } | { kind: "contact"; prefill?: string } | { kind: "sent"; ref: string }
type HelpState = {
  open: boolean
  view: View
  query: string
  highlight: { targets: string[]; label: string } | null
  rated: Record<string, "up" | "down">
  /** Screen the panel was last opened on: a new screen starts at its own answers */
  openedOn: string | null
  setOpenedOn: (s: string) => void
  toggle: (on?: boolean) => void
  go: (v: View) => void
  setQuery: (q: string) => void
  setHighlight: (h: HelpState["highlight"]) => void
  rate: (id: string, r: "up" | "down") => void
}
export const useHelp = create<HelpState>()((set) => ({
  open: false,
  view: { kind: "home" },
  query: "",
  highlight: null,
  rated: {},
  openedOn: null,
  setOpenedOn: (openedOn) => set({ openedOn, view: { kind: "home" }, query: "" }),
  toggle: (on) => set((s) => ({ open: on ?? !s.open, highlight: null })),
  go: (view) => set({ view }),
  setQuery: (query) => set({ query, view: { kind: "home" } }),
  setHighlight: (highlight) => set({ highlight }),
  rate: (id, r) => set((s) => ({ rated: { ...s.rated, [id]: r } })),
}))

/** The round "?" that sits on every screen. */
export function HelpButton({ className, dark }: { className?: string; dark?: boolean }) {
  const toggle = useHelp((h) => h.toggle)
  const open = useHelp((h) => h.open)
  return (
    <button
      data-help="help-button"
      aria-label="Help"
      title="Help (press ?)"
      onClick={() => toggle()}
      className={cn(
        "pointer-events-auto grid size-12 flex-none place-items-center rounded-2xl border shadow-[0_18px_40px_-22px_rgba(6,7,18,.4)] backdrop-blur-xl transition active:scale-95",
        open ? "border-foreground bg-foreground text-background" : dark ? "border-white/10 bg-black/40 text-white" : "border-white/70 bg-white/85 text-foreground",
        className,
      )}
    >
      <CircleHelp className="size-6" />
    </button>
  )
}

/** Turn **bold** into <b>. */
function Rich({ text: en }: { text: string }) {
  const t = useT()
  const text = t(en)
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/).map((p, i) => (p.startsWith("**") ? <b key={i} className="font-semibold text-foreground">{p.slice(2, -2)}</b> : p))}
    </>
  )
}

function Row({ a, onClick }: { a: Article; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[15px] hover:bg-secondary">
      <span className="min-w-0 flex-1">{a.q}</span>
      <ChevronRight className="size-4 flex-none text-muted-foreground" />
    </button>
  )
}

export function HelpPanel() {
  const h = useHelp()
  const s = useApp()
  const input = React.useRef<HTMLInputElement>(null)

  // "?" opens and closes help from anywhere (except while typing)
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable) {
        if (e.key === "Escape" && h.open) h.toggle(false)
        return
      }
      if (e.key === "?") h.toggle()
      if (e.key === "Escape" && h.open) h.toggle(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [h])
  // opened on a different screen from last time: start at this screen's answers
  React.useEffect(() => {
    if (h.open && h.openedOn !== s.screen) h.setOpenedOn(s.screen)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [h.open])
  React.useEffect(() => {
    if (h.open && h.view.kind === "home") setTimeout(() => input.current?.focus({ preventScroll: true }), 50)
  }, [h.open, h.view.kind])

  if (!h.open) return null

  const results = h.query.trim() ? search(h.query) : null
  const here = ARTICLES.filter((a) => a.screens.includes(s.screen))
  const where = `${SCREEN_NAMES[s.screen]}${s.screen === "design" ? ` · ${steps.find((x) => x.id === s.step)?.label}` : ""}`

  /** Go to the answer's screen and ring the control. */
  const showMe = (a: Article) => {
    if (!a.show) return
    const app = useApp.getState()
    if (app.screen !== a.show.screen) app.go(a.show.screen)
    if (a.show.step) app.setStep(a.show.step)
    h.toggle(false)
    if (a.show.target) setTimeout(() => useHelp.getState().setHighlight({ targets: a.show!.target!, label: a.show!.label ?? a.q }), 450)
  }

  return (
    <div className="absolute top-5 right-5 bottom-5 z-50 flex w-[400px] max-w-[calc(100vw-40px)] flex-col overflow-hidden rounded-2xl border border-white/70 bg-white/95 shadow-[0_30px_70px_-25px_rgba(6,7,18,.55)] backdrop-blur-xl">
      {/* header */}
      <div className="flex items-center gap-2 border-b px-4 pt-4 pb-3">
        {h.view.kind !== "home" ? (
          <button aria-label="Back" onClick={() => h.go({ kind: "home" })} className="grid size-9 place-items-center rounded-lg hover:bg-secondary">
            <ChevronLeft className="size-5" />
          </button>
        ) : (
          <CircleHelp className="ml-1 size-5" />
        )}
        <p className="flex-1 text-[17px] font-semibold tracking-tight">{h.view.kind === "contact" || h.view.kind === "sent" ? "Contact RPS support" : "Help"}</p>
        <button aria-label="Close help" onClick={() => h.toggle(false)} className="grid size-9 place-items-center rounded-lg hover:bg-secondary">
          <X className="size-5" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {h.view.kind === "home" && (
          <div className="px-3 pt-3 pb-4">
            <label className="flex h-11 items-center gap-2 rounded-xl bg-secondary px-3">
              <Search className="size-4 text-muted-foreground" />
              <input
                ref={input}
                value={h.query}
                onChange={(e) => h.setQuery(e.target.value)}
                placeholder="What do you need to do?"
                className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted-foreground"
              />
              {h.query && (
                <button aria-label="Clear" onClick={() => h.setQuery("")} className="text-muted-foreground">
                  <X className="size-4" />
                </button>
              )}
            </label>

            {results ? (
              results.length ? (
                <div className="mt-2">
                  {results.map((a) => (
                    <Row key={a.id} a={a} onClick={() => h.go({ kind: "article", id: a.id })} />
                  ))}
                </div>
              ) : (
                <div className="mt-4 rounded-xl border border-dashed p-4 text-sm">
                  <p className="font-semibold">No answer for that yet.</p>
                  <p className="mt-1 text-muted-foreground">Ask RPS support and we'll add the answer here for everyone.</p>
                  <button onClick={() => h.go({ kind: "contact", prefill: h.query })} className="mt-3 flex h-10 items-center gap-2 rounded-xl bg-foreground px-3.5 text-sm font-semibold text-background">
                    <LifeBuoy className="size-4" /> Ask RPS support
                  </button>
                </div>
              )
            ) : (
              <>
                {here.length > 0 && (
                  <>
                    <p className="mt-4 px-3 text-[11px] font-semibold tracking-[.08em] text-muted-foreground uppercase">On this screen · {SCREEN_NAMES[s.screen]}</p>
                    <div className="mt-1">
                      {here.slice(0, 7).map((a) => (
                        <Row key={a.id} a={a} onClick={() => h.go({ kind: "article", id: a.id })} />
                      ))}
                    </div>
                  </>
                )}
                {TOPICS.map((t) => {
                  const list = ARTICLES.filter((a) => a.topic === t && !(here.slice(0, 7).includes(a)))
                  if (!list.length) return null
                  return (
                    <details key={t} className="group mt-1">
                      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-2.5 text-[15px] font-semibold hover:bg-secondary">
                        <ChevronRight className="size-4 transition group-open:rotate-90" /> {t}
                        <span className="ml-auto text-xs font-medium text-muted-foreground">{list.length}</span>
                      </summary>
                      <div className="pl-4">
                        {list.map((a) => (
                          <Row key={a.id} a={a} onClick={() => h.go({ kind: "article", id: a.id })} />
                        ))}
                      </div>
                    </details>
                  )
                })}
              </>
            )}
          </div>
        )}

        {h.view.kind === "article" && <ArticleView a={byId(h.view.id)!} onShow={showMe} />}
        {h.view.kind === "contact" && <Contact prefill={h.view.prefill} where={where} />}
        {h.view.kind === "sent" && (
          <div className="p-5">
            <div className="flex items-start gap-3 rounded-xl bg-[#e5f1e8] p-4 text-success">
              <Check className="mt-0.5 size-5 flex-none" />
              <div>
                <p className="font-semibold">Sent to RPS support</p>
                <p className="mt-0.5 text-sm">Reference {h.view.ref}. The team can see where you were in the app.</p>
                <p className="mt-1 text-xs">Demo: nothing was sent.</p>
              </div>
            </div>
            <button onClick={() => h.go({ kind: "home" })} className="mt-4 h-10 rounded-xl bg-secondary px-4 text-sm font-semibold">
              Back to help
            </button>
          </div>
        )}
      </div>

      {/* footer: always a way to a person */}
      {h.view.kind !== "contact" && h.view.kind !== "sent" && (
        <div className="border-t p-3">
          <button onClick={() => h.go({ kind: "contact", prefill: h.view.kind === "article" ? `About: ${byId(h.view.id)?.q}\n\n` : h.query })} className="flex h-12 w-full items-center gap-3 rounded-xl px-3 text-left hover:bg-secondary">
            <span className="grid size-9 place-items-center rounded-full bg-season-orange/20">
              <LifeBuoy className="size-5" />
            </span>
            <span className="flex-1">
              <span className="block text-[15px] font-semibold leading-tight">Still stuck? Contact RPS support</span>
              <span className="block text-xs text-muted-foreground">We'll see which screen you're on</span>
            </span>
            <ChevronRight className="size-4 text-muted-foreground" />
          </button>
        </div>
      )}
    </div>
  )
}

function ArticleView({ a, onShow }: { a: Article; onShow: (a: Article) => void }) {
  const h = useHelp()
  const rated = h.rated[a.id]
  const related = ARTICLES.filter((x) => x.topic === a.topic && x.id !== a.id).slice(0, 3)
  return (
    <div className="px-5 pt-4 pb-5">
      <p className="text-[11px] font-semibold tracking-[.08em] text-muted-foreground uppercase">{a.topic}</p>
      <h2 className="mt-1 text-[20px] leading-snug font-semibold tracking-tight">{a.q}</h2>
      <ol className="mt-4 grid gap-3">
        {a.steps.map((st, i) => (
          <li key={i} className="flex gap-3 text-[15px] leading-snug text-foreground/80">
            <span className="grid size-6 flex-none place-items-center rounded-full bg-secondary text-xs font-bold text-foreground">{i + 1}</span>
            <span className="pt-0.5">
              <Rich text={st} />
            </span>
          </li>
        ))}
      </ol>
      {a.tip && (
        <p className="mt-4 rounded-xl bg-[#fdf0e1] px-4 py-3 text-sm leading-snug text-foreground/80">
          <Rich text={a.tip} />
        </p>
      )}
      {a.show && (
        <button onClick={() => onShow(a)} className="mt-5 flex h-11 items-center gap-2 rounded-xl bg-foreground px-4 text-[15px] font-semibold text-background">
          <MousePointerClick className="size-4" /> Show me
        </button>
      )}

      <div className="mt-6 flex items-center gap-2 border-t pt-4 text-sm text-muted-foreground">
        {rated ? (
          <span>{rated === "up" ? "Thanks, glad that helped." : "Thanks. Tell us what was missing below and we'll improve this answer."}</span>
        ) : (
          <>
            <span className="flex-1">Did this answer it?</span>
            <button aria-label="Yes" onClick={() => h.rate(a.id, "up")} className="grid size-9 place-items-center rounded-lg bg-secondary hover:text-foreground">
              <ThumbsUp className="size-4" />
            </button>
            <button aria-label="No" onClick={() => h.rate(a.id, "down")} className="grid size-9 place-items-center rounded-lg bg-secondary hover:text-foreground">
              <ThumbsDown className="size-4" />
            </button>
          </>
        )}
      </div>

      {related.length > 0 && (
        <>
          <p className="mt-5 text-[11px] font-semibold tracking-[.08em] text-muted-foreground uppercase">Related</p>
          <div className="-mx-3 mt-1">
            {related.map((r) => (
              <Row key={r.id} a={r} onClick={() => h.go({ kind: "article", id: r.id })} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function Contact({ prefill, where }: { prefill?: string; where: string }) {
  const h = useHelp()
  const s = useApp()
  const d = activeDesign(s)
  const [text, setText] = React.useState(prefill ?? "")
  const device = /iPad|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1 ? "iPad" : /Windows/.test(navigator.userAgent) ? "Windows laptop" : /Mac/.test(navigator.userAgent) ? "Mac" : "Browser"
  const context: [string, string][] = [
    ["Rep", `${customer.rep} · ${customer.dealer}`],
    ["Screen", where],
    ["Design", `${s.active} · ${describe(d)}`],
    ["Price shown", money(price(d).total)],
    ["Device", `${device} · ${window.innerWidth}×${window.innerHeight}`],
  ]
  return (
    <div className="px-5 pt-4 pb-5">
      <p className="text-[15px] leading-snug text-foreground/80">Tell us what you're trying to do. It goes to the RPS support team with the details below, so you don't have to explain where you are.</p>
      <textarea
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={5}
        placeholder="e.g. The customer wants the door on the left wall but it won't fit"
        className="mt-4 w-full resize-none rounded-xl bg-secondary p-3 text-[15px] outline-none placeholder:text-muted-foreground"
      />
      <p className="mt-4 text-[11px] font-semibold tracking-[.08em] text-muted-foreground uppercase">Sent with your message</p>
      <dl className="mt-2 grid grid-cols-[88px_1fr] gap-x-3 gap-y-1.5 rounded-xl border p-3 text-[13px]">
        {context.map(([k, v]) => (
          <React.Fragment key={k}>
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="min-w-0 truncate" title={v}>
              {v}
            </dd>
          </React.Fragment>
        ))}
      </dl>
      <button
        disabled={!text.trim()}
        onClick={() => h.go({ kind: "sent", ref: `RPS-${Math.floor(10000 + Math.random() * 89999)}` })}
        className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-foreground text-[15px] font-semibold text-background disabled:opacity-40"
      >
        <Send className="size-4" /> Send to RPS support
      </button>
    </div>
  )
}

/** Rings the control an answer is about, with a caption. Tap anywhere to dismiss. */
export function HelpHighlight() {
  const hl = useHelp((h) => h.highlight)
  const set = useHelp((h) => h.setHighlight)
  const [rect, setRect] = React.useState<DOMRect | null>(null)
  React.useEffect(() => {
    if (!hl) return setRect(null)
    let raf = 0
    const t0 = performance.now()
    // bring it into view first if it's further down the page (e.g. the drawings on Review)
    const first = hl.targets.map((t) => document.querySelector(`[data-help="${t}"]`)).find(Boolean) as HTMLElement | undefined
    const r0 = first?.getBoundingClientRect()
    if (first && r0 && (r0.top < 0 || r0.bottom > window.innerHeight)) first.scrollIntoView({ block: "center", behavior: "smooth" })
    const tick = () => {
      // follow the control while panels open or the page settles
      const el = hl.targets.map((t) => document.querySelector(`[data-help="${t}"]`)).find((e) => e && (e as HTMLElement).offsetParent !== null) as HTMLElement | undefined
      setRect(el ? el.getBoundingClientRect() : null)
      if (performance.now() - t0 < 2000) raf = requestAnimationFrame(tick)
    }
    tick()
    const done = setTimeout(() => set(null), 7000)
    const off = () => set(null)
    window.addEventListener("pointerdown", off)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(done)
      window.removeEventListener("pointerdown", off)
    }
  }, [hl, set])
  if (!hl || !rect) return null
  const pad = 6
  const below = rect.bottom + 70 < window.innerHeight
  const cx = Math.min(Math.max(rect.left + rect.width / 2, 170), window.innerWidth - 170)
  return (
    <div className="pointer-events-none fixed inset-0 z-[60]">
      <div
        className="absolute rounded-2xl ring-[3px] ring-season-orange"
        style={{ left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2, boxShadow: "0 0 0 9999px rgba(6,7,18,.35)", animation: "help-pulse 1.4s ease-in-out infinite" }}
      />
      <div
        className="absolute max-w-[320px] -translate-x-1/2 rounded-xl bg-foreground px-3.5 py-2 text-center text-sm font-semibold text-background shadow-lg"
        style={{ left: cx, top: below ? rect.bottom + pad + 12 : undefined, bottom: below ? undefined : window.innerHeight - rect.top + pad + 12 }}
      >
        {hl.label}
      </div>
    </div>
  )
}
