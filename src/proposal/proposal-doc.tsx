import * as React from "react"
import { Check, Loader2, Quote as QuoteIcon, Star } from "lucide-react"
import { SeasonStrip } from "@/components/pricer/app-header"
import { Hero } from "@/configurator/hero"
import { Turntable } from "@/proposal/turntable"
import { money } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { Proposal, Snapshot } from "@/proposal/store"
import { LOCKED, type SectionKey } from "@/proposal/template"
import { Drawings, Elevation } from "@/design3d/components/drawings"
import { has } from "@/edition"
import { locale } from "@/i18n"

const LiveRoom = __HAS_DESIGN__ ? React.lazy(() => import("@/design3d/components/live-room")) : () => null

/** Can this device draw 3D? */
const hasWebGL = () => {
  try {
    const c = document.createElement("canvas")
    return !!(c.getContext("webgl2") || c.getContext("webgl"))
  } catch {
    return false
  }
}

/** The customer's sunroom: live 3D of their exact design, loaded when it scrolls into view. */
function YourSunroom3D({ s }: { s: Snapshot }) {
  const ref = React.useRef<HTMLDivElement>(null)
  const [show, setShow] = React.useState(false)
  const d = s.drawing?.design
  React.useEffect(() => {
    const el = ref.current
    if (!el || !d || !hasWebGL()) return
    const io = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && (setShow(true), io.disconnect()), { rootMargin: "300px" })
    io.observe(el)
    return () => io.disconnect()
  }, [d])
  // proposals sent before the 3D design travelled with them keep the old picture
  if (!d) return <Turntable design={s.design} className="size-full" />
  const still = (
    <div className="grid size-full place-items-center bg-card p-4">
      <Elevation d={d} wall="front" />
    </div>
  )
  // the live 3D on the proposal is part of the Design package; Price on its own shows the drawing
  if (!has.design) return still
  return (
    <div ref={ref} className="size-full">
      {show ? (
        <React.Suspense fallback={still}>
          <LiveRoom design={d} className="size-full" />
        </React.Suspense>
      ) : (
        still
      )}
    </div>
  )
}


const KEYS = ["var(--season-teal)", "var(--season-green)", "var(--season-orange)", "var(--season-magenta)"]
const date = (iso: string) => new Date(iso).toLocaleDateString(locale(), { month: "long", day: "numeric", year: "numeric" })

/**
 * The customer-facing proposal. Rendered from a frozen snapshot, so the
 * editor preview, the dealer's view and the customer's page always match.
 */
export function ProposalDoc({ s, children }: { s: Snapshot; children?: React.ReactNode }) {
  const t = s.template
  const visible = t.sections.filter((x) => x.visible || LOCKED.includes(x.key)).map((x) => x.key)
  // proposals from templates saved before plans existed: plans go after the sunroom
  if (!t.sections.some((x) => x.key === "plans")) visible.splice(visible.indexOf("sunroom") + 1, 0, "plans")
  const first = s.customer.name.split(" ")[0] || "there"

  const section = (key: SectionKey, i: number) => {
    const color = KEYS[i % 4]
    const H = ({ children: c }: { children: React.ReactNode }) => (
      <div className="mb-5 flex items-center gap-3">
        <span className="h-6 w-1 rounded-full" style={{ background: color }} />
        <h2 className="text-title">{c}</h2>
      </div>
    )
    switch (key) {
      case "intro":
        return (
          <section key={key} className="max-w-[62ch]">
            <p className="text-lg leading-relaxed">Dear {first},</p>
            <p className="mt-3 leading-relaxed whitespace-pre-line text-muted-foreground">{t.intro}</p>
            <p className="mt-5 font-medium">{t.dealer.rep}</p>
            <p className="text-caption">
              {t.dealer.name} · {t.dealer.phone}
            </p>
          </section>
        )
      case "sunroom":
        return (
          <section key={key}>
            <H>Your sunroom</H>
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
              <div className="relative aspect-[3/2] overflow-hidden rounded-2xl border bg-muted">
                <YourSunroom3D s={s} />
              </div>
              <div className="grid content-start gap-4">
                {s.spec.map((g) => (
                  <div key={g.section}>
                    <p className="text-eyebrow">{g.section}</p>
                    <ul className="mt-1.5 divide-y rounded-xl border bg-card">
                      {g.items.map((it, k) => (
                        <li key={k} className="px-3.5 py-2.5 text-sm">
                          <span className="font-medium">{it.label}</span>
                          {it.detail && <span className="block text-caption">{it.detail}</span>}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )
      case "plans":
        if (!s.drawing) return null
        return (
          <section key={key}>
            <H>Plans and elevations</H>
            <div className={cn("grid gap-5", s.homePhoto && "lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]")}>
              <Drawings d={s.drawing.design} site={s.drawing.site} className="h-[440px] max-md:h-[360px]" />
              {s.homePhoto && (
                <figure className="grid content-start gap-2">
                  <img src={s.homePhoto} alt="Your sunroom shown on a photo of your home" className="w-full rounded-2xl border object-cover" />
                  <figcaption className="text-caption">On your home · an illustration to help you picture it</figcaption>
                </figure>
              )}
            </div>
            <p className="mt-3 text-caption">Drawings are not to scale. Final dimensions are confirmed at the site survey.</p>
            {s.images && s.images.length > 0 && (
              <div className="mt-6">
                <p className="text-eyebrow">On your home · Visionary</p>
                <div className={cn("mt-2 grid gap-3", s.images.length > 1 && "md:grid-cols-2", s.images.length > 2 && "lg:grid-cols-3")}>
                  {s.images.map((im, k) => (
                    <figure key={k} className="grid gap-1.5">
                      <img src={im.image} alt={`Your sunroom on your home, ${im.label}`} className="w-full rounded-2xl border object-cover" />
                      <figcaption className="text-caption">{im.label} · AI-enhanced illustration, final design confirmed at survey</figcaption>
                    </figure>
                  ))}
                </div>
              </div>
            )}
          </section>
        )
      case "investment":
        return (
          <section key={key}>
            <H>Your investment</H>
            <div className="grid gap-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
              <div className="rounded-2xl border bg-card p-6 shadow-card">
                <dl className="grid gap-2.5 text-sm">
                  {s.discount > 0 && (
                    <>
                      <div className="flex justify-between"><dt className="text-muted-foreground">List price</dt><dd className="tabular">{money(s.msrp)}</dd></div>
                      <div className="flex justify-between"><dt className="text-muted-foreground">{s.promotionName}</dt><dd className="tabular">− {money(s.discount)}</dd></div>
                    </>
                  )}
                  <div className="flex items-baseline justify-between border-t pt-3">
                    <dt className="font-semibold">Your price</dt>
                    <dd className="text-[2rem] leading-none font-bold tracking-tight tabular">{money(s.total)}</dd>
                  </div>
                  <div className="flex justify-between"><dt className="text-muted-foreground">Deposit on acceptance ({t.depositPct}%)</dt><dd className="tabular">{money(s.deposit)}</dd></div>
                  <div className="flex justify-between"><dt className="text-muted-foreground">Balance on completion</dt><dd className="tabular">{money(s.balance)}</dd></div>
                </dl>
                <p className="mt-4 text-caption">Guide price based on the design above. Your designer confirms the final figure after a free survey of your home.</p>
              </div>
              <div className="rounded-2xl border p-6" style={{ background: "color-mix(in srgb, var(--season-green) 10%, var(--card))" }}>
                <p className="text-eyebrow">Or spread the cost</p>
                <p className="mt-2 text-[2rem] leading-none font-bold tracking-tight tabular">
                  {money(s.plan.monthly)}
                  <span className="text-lg font-medium text-muted-foreground">/mo</span>
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  Example: {s.plan.months} months at {s.plan.apr}% APR, subject to credit approval.
                </p>
              </div>
            </div>
          </section>
        )
      case "why":
      case "guarantees":
        return (
          <section key={key}>
            <H>{key === "why" ? "Why choose us" : "Our guarantees"}</H>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(key === "why" ? t.why : t.guarantees).map((p, k) => (
                <li key={p.id} className="rounded-2xl border bg-card p-5" style={{ borderTop: `3px solid ${KEYS[(i + k) % 4]}` }}>
                  {key === "guarantees" && <Check className="mb-2 size-5" />}
                  <p className="font-semibold">{p.title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{p.text}</p>
                </li>
              ))}
            </ul>
          </section>
        )
      case "steps":
        return (
          <section key={key}>
            <H>What happens next</H>
            <ol className="grid gap-0 md:grid-cols-4">
              {t.steps.map((p, k) => (
                <li key={p.id} className="relative pr-4 pb-5 md:pb-0">
                  <div className="flex items-center">
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-foreground text-sm font-semibold text-background">{k + 1}</span>
                    {k < t.steps.length - 1 && <span className="mx-2 h-0.5 flex-1 rounded-full bg-border max-md:hidden" />}
                  </div>
                  <p className="mt-3 font-semibold">{p.title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{p.text}</p>
                </li>
              ))}
            </ol>
          </section>
        )
      case "testimonials":
        return (
          <section key={key}>
            <H>What our customers say</H>
            {t.reviewLine && (
              <p className="-mt-2 mb-4 flex items-center gap-1.5 text-sm font-medium">
                {[0, 1, 2, 3, 4].map((k) => <Star key={k} className="size-4 fill-season-orange text-season-orange" />)}
                <span className="ml-1">{t.reviewLine}</span>
              </p>
            )}
            <ul className="grid gap-3 md:grid-cols-3">
              {t.testimonials.map((r) => (
                <li key={r.id} className="rounded-2xl border bg-card p-5">
                  <QuoteIcon className="size-5 text-muted-foreground" />
                  <p className="mt-2 leading-relaxed">{r.quote}</p>
                  <p className="mt-3 text-sm font-semibold">{r.name}</p>
                  <p className="text-caption">{r.place}</p>
                </li>
              ))}
            </ul>
          </section>
        )
      case "about":
        return (
          <section key={key} className="max-w-[70ch]">
            <H>About us</H>
            <p className="leading-relaxed whitespace-pre-line text-muted-foreground">{t.about}</p>
          </section>
        )
      case "terms":
        return (
          <section key={key} className="max-w-[80ch]">
            <H>Terms and conditions</H>
            <p className="text-sm leading-relaxed whitespace-pre-line text-muted-foreground">{t.terms}</p>
          </section>
        )
    }
  }

  return (
    <article className="bg-background text-foreground">
      <header className="relative overflow-hidden bg-[#0d0f12] text-white">
        <div className="absolute inset-0 opacity-90">
          {/* their own home first: the chosen Visionary picture, else the room on their photo */}
          {s.images?.[0] || s.homePhoto ? (
            <img src={s.images?.[0]?.image ?? s.homePhoto} alt="" className="size-full object-cover" />
          ) : s.drawing ? (
            <div className="size-full" style={{ background: "radial-gradient(120% 90% at 75% 40%, #2a3340 0%, #0d0f12 70%)" }} />
          ) : (
            <Hero design={s.design} className="size-full rounded-none" />
          )}
        </div>
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgb(6_7_18/0.85)_0%,rgb(6_7_18/0.55)_45%,rgb(6_7_18/0.05)_75%)]" />
        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#060712]/60 to-transparent" />
        <div className="relative flex min-h-[420px] flex-col justify-between gap-8 px-5 py-6 md:px-12 md:py-8">
          <div className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-3">
              <span className="text-lg font-bold tracking-tight">{t.dealer.name}</span>
              <span className="hidden items-center gap-2 border-l border-white/25 pl-3 text-xs text-white/75 sm:flex">
                <img src="/brand/fs-logo-dark.png" alt="Four Seasons" className="h-5 w-auto" /> {t.dealer.tagline}
              </span>
            </span>
            <span className="text-sm text-white/80">{t.dealer.phone}</span>
          </div>
          <div className="max-w-[560px]">
            <p className="text-xs font-bold tracking-[0.12em] text-white/75 uppercase">Sunroom proposal · {s.quoteNumber}</p>
            <h1 className="mt-3 text-[2.5rem] leading-[1.05] font-semibold tracking-tight md:text-[3.25rem]">
              {s.customer.name ? `Prepared for ${s.customer.name}` : "Your sunroom proposal"}
            </h1>
            <p className="mt-3 text-white/80">
              {[s.customer.street, s.customer.city && `${s.customer.city}, ${s.customer.state}`].filter(Boolean).join(" · ")}
            </p>
            <p className="mt-1 text-sm text-white/65">
              Issued {date(s.issuedAt)} · Valid until {date(s.validUntil)}
            </p>
          </div>
        </div>
        <SeasonStrip className="relative h-1" />
      </header>
      <div className="mx-auto grid max-w-6xl gap-14 px-5 py-12 md:px-12">
        {visible.map((k, i) => section(k, i))}
        {children}
      </div>
      <footer className="border-t px-5 py-6 text-center text-caption">
        {t.dealer.name} · {t.dealer.phone} · {t.dealer.email} · Demonstration proposal: placeholder prices, not a binding contract.
      </footer>
    </article>
  )
}

/* ---------- signing ---------- */

export function SignaturePad({ onChange }: { onChange: (dataUrl: string | null) => void }) {
  const ref = React.useRef<HTMLCanvasElement>(null)
  const drawing = React.useRef(false)
  const ink = React.useRef(false)
  React.useEffect(() => {
    const c = ref.current!
    const s = window.devicePixelRatio || 1
    c.width = c.offsetWidth * s
    c.height = 160 * s
    const g = c.getContext("2d")!
    g.scale(s, s)
    g.lineWidth = 2.4
    g.lineCap = "round"
    g.lineJoin = "round"
    g.strokeStyle = "#060712"
  }, [])
  const pos = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top]
  }
  return (
    <div>
      <canvas
        ref={ref}
        aria-label="Signature. Draw your signature with a finger, pen or mouse."
        className="h-40 w-full touch-none rounded-xl border-2 border-dashed bg-card"
        onPointerDown={(e) => {
          drawing.current = true
          ref.current!.setPointerCapture(e.pointerId)
          const [x, y] = pos(e)
          const g = ref.current!.getContext("2d")!
          g.beginPath()
          g.moveTo(x, y)
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return
          const [x, y] = pos(e)
          const g = ref.current!.getContext("2d")!
          g.lineTo(x, y)
          g.stroke()
          ink.current = true
        }}
        onPointerUp={() => {
          drawing.current = false
          if (ink.current) onChange(ref.current!.toDataURL("image/png"))
        }}
      />
      <button
        type="button"
        className="mt-1.5 text-sm text-muted-foreground underline-offset-4 hover:underline"
        onClick={() => {
          const c = ref.current!
          c.getContext("2d")!.clearRect(0, 0, c.width, c.height)
          ink.current = false
          onChange(null)
        }}
      >
        Clear signature
      </button>
    </div>
  )
}

export function SignedBlock({ p }: { p: Proposal }) {
  if (!p.signature) return null
  return (
    <section className="rounded-2xl border-2 p-6 text-center" style={{ borderColor: "var(--season-green)", background: "color-mix(in srgb, var(--season-green) 8%, var(--card))" }}>
      <span className="mx-auto grid size-12 place-items-center rounded-full bg-season-green text-[#060712]">
        <Check className="size-6" strokeWidth={2.5} />
      </span>
      <p className="mt-3 text-heading">Accepted and signed</p>
      <p className="mt-1 text-sm text-muted-foreground">
        Signed by {p.signature.name} on {new Date(p.signature.signedAt).toLocaleString(locale(), { dateStyle: "long", timeStyle: "short" })}
      </p>
      <img src={p.signature.image} alt={`Signature of ${p.signature.name}`} className="mx-auto mt-3 h-20" />
      <p className="mt-2 font-mono text-xs text-muted-foreground">Document fingerprint {p.signature.fingerprint}</p>
    </section>
  )
}

export function AcceptBlock({ total, deposit, onSign, onDecline }: { total: number; deposit: number; onSign: (name: string, image: string) => Promise<void>; onDecline: () => void }) {
  const [name, setName] = React.useState("")
  const [sig, setSig] = React.useState<string | null>(null)
  const [agreed, setAgreed] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const ready = name.trim().length > 1 && !!sig && agreed
  return (
    <section className="rounded-2xl border bg-card p-6 shadow-card md:p-8">
      <div className="mb-5 flex items-center gap-3">
        <span className="h-6 w-1 rounded-full bg-season-green" />
        <h2 className="text-title">Accept your proposal</h2>
      </div>
      <p className="max-w-[60ch] text-muted-foreground">
        Signing accepts the design and guide price of <span className="font-semibold text-foreground tabular">{money(total)}</span>, with a deposit of{" "}
        <span className="font-semibold text-foreground tabular">{money(deposit)}</span>. Your designer will call to book the survey.
      </p>
      <div className="mt-6 grid gap-5 md:grid-cols-2">
        <div className="grid content-start gap-2">
          <label htmlFor="sign-name" className="text-label">Your full name</label>
          <input
            id="sign-name"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-14 rounded-lg border border-input bg-card px-4 text-base outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring"
          />
          <label className="mt-3 flex cursor-pointer items-start gap-3 text-sm">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 size-5 accent-[#060712]" />
            <span>I have read and agree to the terms and conditions in this proposal.</span>
          </label>
        </div>
        <div className="grid content-start gap-2">
          <span className="text-label">Signature</span>
          <SignaturePad onChange={setSig} />
        </div>
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={!ready || busy}
          onClick={async () => {
            setBusy(true)
            await onSign(name.trim(), sig!)
            setBusy(false)
          }}
          className={cn("inline-flex h-14 items-center gap-2 rounded-lg bg-primary px-6 font-semibold text-primary-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2", (!ready || busy) && "opacity-50")}
        >
          {busy ? <Loader2 className="size-5 animate-spin" /> : <Check className="size-5" />} Accept and sign
        </button>
        <button type="button" onClick={onDecline} className="h-14 rounded-lg px-4 font-semibold text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
          Not right now
        </button>
        {!ready && <span className="text-caption">Add your name, signature and tick the box to accept.</span>}
      </div>
      <p className="mt-4 text-caption">Demonstration only: this signature is not a legally binding e-signature.</p>
    </section>
  )
}
