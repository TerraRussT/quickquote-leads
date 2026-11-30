import * as React from "react"
import { Link } from "react-router"
import { ArrowLeft, ArrowRight, Check, Loader2, Minus, Plus } from "lucide-react"
import { RadioGroup } from "radix-ui"
import { Button } from "@/components/ui/button"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { SeasonStrip } from "@/components/pricer/app-header"
import { Elevation } from "@/components/pricer/elevation"
import { HOUSES } from "@/configurator/scene"
import { defaultDesign, frameHex, webChoices, webPrice, type Design } from "@/configurator/design"
import { Hero, PlanView } from "@/configurator/hero"
import { buildEnquiry, sendEnquiry } from "@/configurator/send-enquiry"
import type { PriceDisplay } from "@/configurator/settings"
import { sizeLimits } from "@/data/catalogue"
import { money } from "@/lib/format"
import { cn } from "@/lib/utils"
import { LanguageToggle } from "@/components/settings-menu"

/**
 * THE WEBSITE DESIGNER (layout 2A)
 * Full screen: the picture on the left, one question at a time on the right,
 * and the price pinned to the bottom of the panel so it is always in view.
 * Six short steps (Hick's law), joined by a line so they read as one task.
 */
const STEPS = [
  { id: "style", label: "Style", question: "Choose a room style", help: "You can change anything later." },
  { id: "walls", label: "Walls", question: "How much glass?", help: "What sits under the windows." },
  { id: "roof", label: "Roof", question: "Pick a roof", help: "Shade or sky." },
  { id: "colour", label: "Colour", question: "Pick a frame colour", help: "Frames and wall panels change together." },
  { id: "size", label: "Size", question: "How big?", help: "Width runs along the house; projection is how far it comes out." },
  { id: "details", label: "Your quote", question: "Where should we send it?", help: "A local Four Seasons designer will be in touch to arrange a free visit." },
] as const

const ROOFS = [
  { id: "glass", name: "Glass roof", description: "Sky overhead and the most light." },
  { id: "panel", name: "Insulated roof", description: "Shade, quiet and year-round comfort." },
] as const

export function Configurator({
  priceDisplay,
  onSent,
  embedded = false,
  backTo,
  dealer = "Lakeshore Sunrooms",
}: {
  priceDisplay: PriceDisplay
  onSent?: () => void
  /** Inside a dealer's iframe: no back link, the host page owns the chrome. */
  embedded?: boolean
  backTo?: string
  dealer?: string
}) {
  const [design, setDesign] = React.useState<Design>(defaultDesign)
  const [step, setStep] = React.useState(0)
  const [furthest, setFurthest] = React.useState(0)
  const [view, setView] = React.useState<"outside" | "plan">("outside")
  const [sent, setSent] = React.useState<string | null>(null)
  const railRef = React.useRef<HTMLDivElement>(null)
  const set = <K extends keyof Design>(k: K, v: Design[K]) => setDesign((d) => ({ ...d, [k]: v }))
  const price = webPrice(design)
  const current = STEPS[step]
  const isLast = current.id === "details"

  const goTo = (i: number) => {
    setStep(i)
    setFurthest((f) => Math.max(f, i))
    if (STEPS[i].id === "size") setView("plan")
    else if (view === "plan") setView("outside")
    railRef.current?.scrollTo({ top: 0 })
  }

  // What each answer costs against the first (standard) answer, shown on the option itself.
  const delta = <K extends keyof Design>(k: K, v: Design[K], base: Design[K]) => webPrice({ ...design, [k]: v }).total - webPrice({ ...design, [k]: base }).total

  return (
    <div className="flex min-h-dvh flex-col bg-background lg:h-dvh lg:min-h-0">
      {/* ---------- header with the connected stepper ---------- */}
      <header className="border-b bg-card">
        <div className="flex h-16 items-center gap-4 px-4 lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {!embedded && backTo && (
              <>
                <Link to={backTo} className="flex h-11 items-center gap-1.5 rounded-lg pr-2 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
                  <ArrowLeft className="size-4" />
                  <span className="hidden sm:inline">{dealer}</span>
                </Link>
                <span className="hidden h-5 w-px bg-border sm:block" />
              </>
            )}
            <h1 className="truncate font-semibold">Design your sunroom</h1>
          </div>
          <ol className="ml-auto hidden flex-1 items-center justify-end gap-0 md:flex md:max-w-[640px]" aria-label="Steps">
            {STEPS.map((s, i) => {
              const done = i < step || (sent && i <= step)
              const reachable = i <= furthest && !sent
              return (
                <li key={s.id} className={cn("flex items-center", i > 0 && "flex-1")}>
                  {i > 0 && <span aria-hidden className={cn("mx-2 h-0.5 min-w-3 flex-1 rounded-full transition-colors", i <= step ? "bg-foreground" : "bg-border")} />}
                  <button
                    type="button"
                    disabled={!reachable}
                    onClick={() => goTo(i)}
                    aria-current={i === step ? "step" : undefined}
                    className={cn(
                      "flex h-11 items-center gap-2 rounded-lg text-sm font-medium whitespace-nowrap text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default",
                      i === step && "text-foreground",
                      reachable && i !== step && "hover:text-foreground",
                    )}
                  >
                    <span
                      className={cn(
                        "grid size-6 place-items-center rounded-full border text-xs tabular transition-colors",
                        done ? "border-foreground bg-foreground text-background" : i === step ? "border-2 border-foreground text-foreground" : "bg-card",
                      )}
                    >
                      {done ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
                    </span>
                    <span className="hidden lg:inline">{s.label}</span>
                  </button>
                </li>
              )
            })}
          </ol>
          <span className="ml-auto text-sm text-muted-foreground md:hidden">
            Step {step + 1} of {STEPS.length}
          </span>
          <LanguageToggle className="shrink-0" />
        </div>
        <SeasonStrip className="h-1" />
      </header>

      <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(380px,420px)]">
        {/* ---------- the picture ---------- */}
        <div className="p-3 lg:min-h-0 lg:p-5 lg:pr-0">
          <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-muted lg:aspect-auto lg:h-full">
            {view === "plan" ? (
              <div className="grid size-full place-items-center bg-card p-6">
                <div className="aspect-[22/15] w-full max-w-[720px]">
                  <PlanView design={design} />
                </div>
              </div>
            ) : (
              <Hero design={design} className="size-full rounded-none" />
            )}
            <div className="absolute top-3 left-3 flex gap-2">
              <HousePicker value={design.house} onChange={(v) => set("house", v)} />
            </div>
            <div role="radiogroup" aria-label="View" className="absolute top-3 right-3 flex gap-1 rounded-xl bg-black/45 p-1 backdrop-blur">
              {(["outside", "plan"] as const).map((v) => (
                <button
                  key={v}
                  role="radio"
                  aria-checked={view === v}
                  onClick={() => setView(v)}
                  className={cn("h-9 rounded-lg px-3 text-sm font-medium text-white/85 outline-none focus-visible:ring-2 focus-visible:ring-white", view === v && "bg-white text-[#060712]")}
                >
                  {v === "outside" ? "Outside" : "Plan"}
                </button>
              ))}
            </div>
            <p className="absolute right-3 bottom-3 max-w-[calc(100%-1.5rem)] truncate lg:max-w-[60%] rounded-lg bg-black/55 px-3 py-1.5 text-xs text-white backdrop-blur">
              {webChoices.styles.find((s) => s.id === design.styleId)?.name} · {design.width} × {design.projection} ft ·{" "}
              {webChoices.walls.find((w) => w.id === design.wallSystem)?.name} · {ROOFS.find((r) => r.id === design.roof)?.name}
              <span className="text-white/60"> · Illustration, real sizes on the plan</span>
            </p>
          </div>
        </div>

        {/* ---------- one question at a time ---------- */}
        <aside className="flex min-h-0 flex-col">
          <div ref={railRef} className="flex-1 px-4 pt-4 pb-6 lg:overflow-y-auto lg:px-7 lg:pt-7">
            {sent ? (
              <SentPanel name={sent} onAgain={() => { setSent(null); setDesign(defaultDesign); setStep(0); setFurthest(0) }} />
            ) : (
              <div key={current.id} className="duration-300 animate-in fade-in slide-in-from-right-2">
                <p className="text-eyebrow">
                  Step {step + 1} of {STEPS.length}
                </p>
                <h2 className="mt-1.5 text-[1.75rem] leading-tight font-semibold tracking-tight">{current.question}</h2>
                <p className="mt-1.5 text-sm text-muted-foreground">{current.help}</p>

                <div className="mt-6">
                  {current.id === "style" && (
                    <OptionList
                      label="Room style"
                      value={design.styleId}
                      onChange={(v) => set("styleId", v as Design["styleId"])}
                      options={webChoices.styles.map((s) => ({
                        id: s.id,
                        name: s.name,
                        description: s.description,
                        delta: delta("styleId", s.id as Design["styleId"], webChoices.styles[0].id as Design["styleId"]),
                        art: <Elevation roof={s.drawing} walls="fullglass" bays={3} strokeWidth={2.4} />,
                      }))}
                      showDelta={priceDisplay !== "hidden"}
                    />
                  )}
                  {current.id === "walls" && (
                    <OptionList
                      label="Walls"
                      value={design.wallSystem}
                      onChange={(v) => set("wallSystem", v as Design["wallSystem"])}
                      options={webChoices.walls.map((w) => ({ id: w.id, name: w.name, description: w.description, delta: delta("wallSystem", w.id as Design["wallSystem"], webChoices.walls[0].id as Design["wallSystem"]) }))}
                      showDelta={priceDisplay !== "hidden"}
                    />
                  )}
                  {current.id === "roof" && (
                    <OptionList
                      label="Roof"
                      value={design.roof}
                      onChange={(v) => set("roof", v as Design["roof"])}
                      options={ROOFS.map((r) => ({ ...r, delta: delta("roof", r.id, ROOFS[0].id) }))}
                      showDelta={priceDisplay !== "hidden"}
                    />
                  )}
                  {current.id === "colour" && (
                    <OptionList
                      label="Frame colour"
                      value={design.frame}
                      onChange={(v) => set("frame", v as Design["frame"])}
                      options={webChoices.frames.map((f) => ({
                        id: f.id,
                        name: f.name,
                        delta: delta("frame", f.id as Design["frame"], webChoices.frames[0].id as Design["frame"]),
                        swatch: frameHex(f.id),
                      }))}
                      showDelta={priceDisplay !== "hidden"}
                    />
                  )}
                  {current.id === "size" && (
                    <div className="grid gap-3">
                      <SizeStepper label="Width" value={design.width} {...sizeLimits.width} onChange={(v) => set("width", v)} />
                      <SizeStepper label="Projection" value={design.projection} {...sizeLimits.projection} onChange={(v) => set("projection", v)} />
                      <p className="text-sm text-muted-foreground">
                        <span className="font-semibold text-foreground tabular">{design.width * design.projection} sq ft</span> of new living space. Your designer confirms
                        exact sizes at the free visit.
                      </p>
                    </div>
                  )}
                  {current.id === "details" && <EnquiryFields design={design} priceDisplay={priceDisplay} onSent={(name) => { setSent(name); onSent?.() }} />}
                </div>
              </div>
            )}
          </div>

          {/* ---------- price dock: always in view ---------- */}
          {!sent && (
            <PriceDock
              display={priceDisplay}
              total={price.total}
              monthly={price.monthly}
              months={price.months}
              apr={price.apr}
              onBack={step > 0 ? () => goTo(step - 1) : undefined}
              next={
                isLast
                  ? { label: "Send my design", form: "enquiry-form" }
                  : { label: `Next: ${STEPS[step + 1].label}`, onClick: () => goTo(step + 1) }
              }
            />
          )}
        </aside>
      </div>
    </div>
  )
}

/* ---------------------------------------------------------------------------- */

type Opt = { id: string; name: string; description?: string; delta: number; art?: React.ReactNode; swatch?: string }

function OptionList({ label, value, onChange, options, showDelta }: { label: string; value: string; onChange: (v: string) => void; options: readonly Opt[]; showDelta: boolean }) {
  return (
    <RadioGroup.Root value={value} onValueChange={onChange} aria-label={label} className="grid gap-2.5">
      {options.map((o) => (
        <RadioGroup.Item
          key={o.id}
          value={o.id}
          className={cn(
            "group relative flex min-h-16 items-center gap-4 rounded-2xl border bg-card p-3 pr-12 text-left transition-[border-color,box-shadow,transform] duration-150 outline-none active:scale-[0.99]",
            "data-[state=checked]:border-foreground data-[state=checked]:shadow-[0_0_0_4px_color-mix(in_srgb,var(--foreground)_7%,transparent)] focus-visible:ring-2 focus-visible:ring-ring",
            "hover:border-foreground/40",
          )}
        >
          {o.art && (
            <span aria-hidden className="h-16 w-24 shrink-0 rounded-xl bg-muted p-1.5 text-foreground">
              {o.art}
            </span>
          )}
          {o.swatch && <span aria-hidden className="size-9 shrink-0 rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.15)]" style={{ background: o.swatch }} />}
          <span className="grid min-w-0 gap-0.5">
            <span className="font-semibold">{o.name}</span>
            {o.description && <span className="text-sm text-muted-foreground">{o.description}</span>}
            {showDelta && (
              <span className="text-sm text-muted-foreground tabular">
                {o.delta === 0 ? "Included" : `${o.delta > 0 ? "+" : "−"}${money(Math.abs(o.delta))}`}
              </span>
            )}
          </span>
          <span className="absolute top-1/2 right-4 grid size-6 -translate-y-1/2 place-items-center rounded-full border bg-card transition-colors group-data-[state=checked]:border-foreground group-data-[state=checked]:bg-foreground group-data-[state=checked]:text-background">
            <Check className="size-3.5 opacity-0 group-data-[state=checked]:opacity-100" strokeWidth={3} />
          </span>
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  )
}

function SizeStepper({ label, value, min, max, step, onChange }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  return (
    <div role="group" aria-label={label} className="flex h-16 items-center rounded-2xl border bg-card">
      <Button variant="ghost" size="icon" className="m-2 size-12" aria-label={`Smaller ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))}>
        <Minus />
      </Button>
      <span className="flex-1 text-center">
        <span className="block text-caption leading-none">{label}</span>
        <output aria-live="polite" className="text-lg font-semibold tabular">
          {value} ft
        </output>
      </span>
      <Button variant="ghost" size="icon" className="m-2 size-12" aria-label={`Larger ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))}>
        <Plus />
      </Button>
    </div>
  )
}

function HousePicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const keys = Object.keys(HOUSES)
  if (keys.length < 2) return null
  return (
    <RadioGroup.Root value={value} onValueChange={onChange} aria-label="House" className="flex gap-1 rounded-xl bg-black/45 p-1 backdrop-blur">
      {keys.map((k) => (
        <RadioGroup.Item
          key={k}
          value={k}
          className="h-9 rounded-lg px-3 text-sm font-medium text-white/85 outline-none data-[state=checked]:bg-white data-[state=checked]:text-[#060712] focus-visible:ring-2 focus-visible:ring-white"
        >
          {HOUSES[k].label}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  )
}

/** Price pinned under the questions. Monthly figures are examples and need finance disclosures before going live. */
function PriceDock({
  display,
  total,
  monthly,
  months,
  apr,
  onBack,
  next,
}: {
  display: PriceDisplay
  total: number
  monthly: number
  months: number
  apr: number
  onBack?: () => void
  next: { label: string; onClick?: () => void; form?: string }
}) {
  // flash the change for a moment after every pick
  const [change, setChange] = React.useState<number | null>(null)
  const last = React.useRef(total)
  React.useEffect(() => {
    const d = total - last.current
    last.current = total
    if (!d) return
    setChange(d)
    const t = setTimeout(() => setChange(null), 2500)
    return () => clearTimeout(t)
  }, [total])

  const big = display === "monthly" ? `${money(monthly)}` : money(total)
  return (
    <div className="sticky bottom-0 border-t bg-card px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] lg:px-7 lg:pb-6">
      <div className="flex items-end justify-between gap-3" aria-live="polite">
        {display === "hidden" ? (
          <div>
            <p className="font-semibold">Get your price</p>
            <p className="text-caption">Send your design and a local designer will price it for your home.</p>
          </div>
        ) : (
          <div className="min-w-0">
            <p className="text-eyebrow">Your price</p>
            <p className="mt-1 text-[2.25rem] leading-none font-bold tracking-tight tabular">
              <span className="mr-1.5 text-lg font-semibold text-muted-foreground">From</span>
              {big}
              {display === "monthly" && <span className="text-lg font-medium text-muted-foreground">/mo</span>}
            </p>
            {display !== "total" && (
              <p className="mt-1.5 text-caption">
                {display === "both" && <>or from {money(monthly)}/mo · </>}
                {months} months at {apr}% APR, subject to credit approval
              </p>
            )}
            <p className="mt-1.5 max-w-[40ch] text-caption">
              A close guide to your price. Your designer confirms the final figure after a free survey of your home.
            </p>
          </div>
        )}
        {change !== null && display !== "hidden" && (
          <span className={cn("mb-1 shrink-0 rounded-md px-2 py-1 text-xs font-semibold tabular duration-200 animate-in fade-in zoom-in-95", change > 0 ? "bg-season-orange/15 text-foreground" : "bg-season-green/20 text-foreground")}>
            {change > 0 ? "+" : "−"}
            {money(Math.abs(change))}
          </span>
        )}
      </div>
      <div className="mt-4 flex gap-2.5">
        {onBack && (
          <Button variant="outline" size="lg" onClick={onBack} aria-label="Back">
            <ArrowLeft />
            <span className="hidden sm:inline">Back</span>
          </Button>
        )}
        <Button size="lg" className="flex-1" onClick={next.onClick} type={next.form ? "submit" : "button"} form={next.form}>
          {next.label}
          {!next.form && <ArrowRight />}
        </Button>
      </div>
    </div>
  )
}

function EnquiryFields({ design, priceDisplay, onSent }: { design: Design; priceDisplay: PriceDisplay; onSent: (firstName: string) => void }) {
  const [form, setForm] = React.useState({ name: "", email: "", phone: "", zip: "", message: "", website: "" })
  const [showErrors, setShowErrors] = React.useState(false)
  const [sending, setSending] = React.useState(false)
  const errors = {
    name: !form.name.trim() ? "Enter your name." : "",
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()) ? "Enter an email address so the designer can reply." : "",
    zip: !/^\d{5}$/.test(form.zip.trim()) ? "Enter a 5-digit ZIP code." : "",
  }
  const err = (k: keyof typeof errors) => (showErrors ? errors[k] || undefined : undefined)
  const up = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (sending) return
    if (errors.name || errors.email || errors.zip) {
      setShowErrors(true)
      return
    }
    setSending(true)
    const enquiry = buildEnquiry(design, { name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim(), zip: form.zip.trim(), message: form.message.trim() }, priceDisplay)
    await sendEnquiry(enquiry, form.website)
    onSent(form.name.trim().split(" ")[0])
  }

  return (
    <form id="enquiry-form" onSubmit={submit} noValidate className="relative grid gap-4">
      <Field label="Your name" htmlFor="q-name" error={err("name")}>
        <Input id="q-name" autoComplete="name" value={form.name} onChange={up("name")} aria-invalid={!!err("name")} />
      </Field>
      <Field label="Email" htmlFor="q-email" error={err("email")}>
        <Input id="q-email" type="email" inputMode="email" autoComplete="email" placeholder="e.g. you@example.com" value={form.email} onChange={up("email")} aria-invalid={!!err("email")} />
      </Field>
      <div className="grid grid-cols-[1fr_120px] gap-3">
        <Field label="Phone (optional)" htmlFor="q-phone">
          <Input id="q-phone" type="tel" inputMode="tel" autoComplete="tel" value={form.phone} onChange={up("phone")} />
        </Field>
        <Field label="ZIP code" htmlFor="q-zip" error={err("zip")}>
          <Input id="q-zip" inputMode="numeric" autoComplete="postal-code" maxLength={5} value={form.zip} onChange={up("zip")} aria-invalid={!!err("zip")} />
        </Field>
      </div>
      <Field label="Anything we should know? (optional)" htmlFor="q-msg">
        <textarea
          id="q-msg"
          rows={2}
          value={form.message}
          onChange={up("message")}
          placeholder="e.g. Off the kitchen, facing the yard."
          className="w-full rounded-lg border border-input bg-card px-4 py-3 text-base outline-none placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring"
        />
      </Field>
      {/* bot trap: hidden from people, filled in by bots */}
      <input tabIndex={-1} autoComplete="off" aria-hidden value={form.website} onChange={up("website")} className="absolute -left-[9999px] size-px opacity-0" name="website" />
      <p className="text-caption">We use your details only to contact you about this design.</p>
      {sending && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <Loader2 className="size-4 animate-spin" /> Sending your design
        </p>
      )}
    </form>
  )
}

function SentPanel({ name, onAgain }: { name: string; onAgain: () => void }) {
  return (
    <div className="grid gap-4 pt-6 duration-300 animate-in fade-in slide-in-from-bottom-2" role="status">
      <span className="grid size-14 place-items-center rounded-full bg-season-green text-[#060712]">
        <Check className="size-7" strokeWidth={2.5} />
      </span>
      <h2 className="text-[1.75rem] leading-tight font-semibold tracking-tight">Design sent</h2>
      <p className="text-muted-foreground">
        Thanks, {name}. Your local Four Seasons designer will be in touch within one business day to arrange a free in-home visit.
      </p>
      <Button variant="outline" size="lg" className="justify-self-start" onClick={onAgain}>
        Design another room
      </Button>
    </div>
  )
}
