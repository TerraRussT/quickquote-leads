import * as React from "react"
import { ArrowLeft, ArrowRight, Check, Download, Minus, Plus, RotateCcw } from "lucide-react"
import { RadioGroup } from "radix-ui"
import { Button } from "@/components/ui/button"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  colour,
  COLOURS,
  COMFORT,
  defaultDesign,
  FABRICS,
  layoutOf,
  LIGHTING,
  LIMITS,
  MOUNTS,
  priceOf,
  SCREEN_SIDES,
  type EqDesign,
} from "@/equinox/catalogue"
import { sendEqEnquiry, specRows } from "@/equinox/enquiry"
import { DAY, DUSK, EqViewport, type CameraPreset, type SceneState } from "@/equinox/viewport"
import { money } from "@/lib/format"
import { cn } from "@/lib/utils"
import { BRAND } from "@/equinox/brand"

export type PriceDisplay = "total" | "monthly" | "both" | "hidden"

/**
 * THE EQUINOX DESIGN VISUALIZER (layout 2A, as approved for Four Seasons)
 * The live 3D roof on the left, one question at a time on the right, the price
 * pinned under the questions. Seven short steps joined by one line.
 */
const STEPS = [
  { id: "mount", label: "Setting", question: "Where will it go?", help: "You can change anything later." },
  { id: "size", label: "Size", question: "How big?", help: "Width runs along the house; projection is how far it comes out." },
  { id: "colour", label: "Colour", question: "Pick your colours", help: "Frame and louvers can match, or contrast." },
  { id: "lighting", label: "Lighting", question: "Add lighting?", help: "We've switched to dusk so you can see it. Use the time slider any time." },
  { id: "screens", label: "Screens", question: "Add motorized screens?", help: "They drop from hidden cassettes in the beams." },
  { id: "comfort", label: "Comfort", question: "Anything else?", help: "Pick as many as you like." },
  { id: "quote", label: "Your quote", question: "Where should we send it?", help: `${BRAND.dealer} will be in touch to arrange a free design visit.` },
] as const
type StepId = (typeof STEPS)[number]["id"]

export function EquinoxDesigner({ priceDisplay = "both", embedded = false }: { priceDisplay?: PriceDisplay; embedded?: boolean }) {
  const [design, setDesign] = React.useState<EqDesign>(defaultDesign)
  const [scene, setScene] = React.useState<SceneState>({ open: 0.5, drop: 0, ...DAY })
  const [step, setStep] = React.useState(0)
  const [furthest, setFurthest] = React.useState(0)
  const [sent, setSent] = React.useState<string | null>(null)
  const [camera, setCamera] = React.useState<{ preset: CameraPreset; n: number }>()
  const look = (preset: CameraPreset) => setCamera((c) => ({ preset, n: (c?.n ?? 0) + 1 }))
  const railRef = React.useRef<HTMLDivElement>(null)
  const set = (patch: Partial<EqDesign>) => setDesign((d) => ({ ...d, ...patch }))
  const onScene = (patch: Partial<SceneState>) => setScene((s) => ({ ...s, ...patch }))
  const price = priceOf(design)
  const current = STEPS[step]

  // each step shows off what it's asking about
  const stage = (id: StepId, d: EqDesign = design) => {
    if (id === "lighting") onScene({ ...DUSK, lights: d.lighting !== "none" })
    else if (id === "screens") onScene({ ...DAY, hours: 17.5, drop: d.screens === "none" ? 0 : 0.7 })
    else if (id === "colour" || id === "mount" || id === "size") onScene({ ...DAY, lights: false })
    // heaters, fan and lights live under the roof: stand under it to see them
    if (id === "comfort") look("under")
    else if (id === "lighting") look("front")
    else if (id === "mount" || id === "size" || id === "colour" || id === "screens") look("corner")
  }
  const goTo = (i: number) => {
    setStep(i)
    setFurthest((f) => Math.max(f, i))
    stage(STEPS[i].id)
    railRef.current?.scrollTo({ top: 0 })
    // phone and tablet: back up to the picture, so the change is seen
    if (window.matchMedia("(max-width: 1023px)").matches) window.scrollTo({ top: 0, behavior: "smooth" })
  }
  const delta = (patch: Partial<EqDesign>, base: Partial<EqDesign>) => priceOf({ ...design, ...patch }).total - priceOf({ ...design, ...base }).total
  const showDelta = priceDisplay !== "hidden"
  const L = layoutOf(design)

  return (
    <div className={cn(BRAND.theme, "flex min-h-dvh flex-col bg-background text-foreground lg:h-dvh lg:min-h-0")}>
      {/* ---------- header: Equinox charcoal, connected stepper ---------- */}
      <header className="bg-[var(--eq-charcoal)] text-white">
        <div className="flex h-14 items-center gap-4 px-4 sm:h-16 lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {!embedded && (
              <>
                <BRAND.Logo />
                <span className="hidden h-6 w-px bg-white/20 sm:block" />
              </>
            )}
            <h1 className="sr-only truncate font-semibold sm:not-sr-only">Design your louvered roof</h1>
          </div>
          <ol className="ml-auto hidden flex-1 items-center justify-end md:flex md:max-w-[760px]" aria-label="Steps">
            {STEPS.map((s, i) => {
              const done = i < step || (sent && i <= step)
              const reachable = i <= furthest && !sent
              return (
                <li key={s.id} className={cn("flex items-center", i > 0 && "flex-1")}>
                  {i > 0 && <span aria-hidden className={cn("mx-2 h-0.5 min-w-3 flex-1 rounded-full transition-colors", i <= step ? "bg-[var(--eq-orange)]" : "bg-white/20")} />}
                  <button
                    type="button"
                    disabled={!reachable}
                    onClick={() => goTo(i)}
                    aria-current={i === step ? "step" : undefined}
                    className={cn(
                      "flex h-11 items-center gap-2 rounded-lg text-sm font-medium whitespace-nowrap text-white/60 outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-default",
                      i === step && "text-white",
                      reachable && i !== step && "hover:text-white",
                    )}
                  >
                    <span
                      className={cn(
                        "grid size-6 place-items-center rounded-full border text-xs tabular transition-colors",
                        done ? "border-[var(--eq-orange)] bg-[var(--eq-orange)] text-white" : i === step ? "border-2 border-[var(--eq-orange)] text-white" : "border-white/30",
                      )}
                    >
                      {done ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
                    </span>
                    <span className="hidden xl:inline">{s.label}</span>
                  </button>
                </li>
              )
            })}
          </ol>
          <span className="ml-auto text-sm whitespace-nowrap text-white/70 md:hidden">
            {step + 1} of {STEPS.length} · <span className="font-semibold text-white">{current.label}</span>
          </span>
        </div>
        {/* phone and small tablet: the bar fills as you go; wider screens have the stepper */}
        <div aria-hidden className="h-1 bg-white/15 md:bg-[var(--eq-orange)]">
          <div className="h-full bg-[var(--eq-orange)] transition-[width] duration-300 md:hidden" style={{ width: `${((sent ? STEPS.length : step + 1) / STEPS.length) * 100}%` }} />
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_minmax(380px,430px)]">
        {/* ---------- the picture ---------- */}
        <div className="sm:p-3 lg:min-h-0 lg:p-5 lg:pr-0">
          <EqViewport design={design} onDesign={set} scene={scene} onScene={onScene} camera={camera} frameClassName="lg:h-full" className="aspect-[4/3] lg:aspect-auto lg:min-h-0 lg:flex-1" />
        </div>

        {/* ---------- one question at a time ---------- */}
        <aside className="flex min-h-0 flex-col">
          <div ref={railRef} className="flex-1 px-4 pt-3.5 pb-6 sm:pt-4 lg:overflow-y-auto lg:px-7 lg:pt-7">
            {sent ? (
              <SentPanel
                name={sent}
                design={design}
                onAgain={() => {
                  setSent(null)
                  setDesign(defaultDesign)
                  setStep(0)
                  setFurthest(0)
                  onScene({ ...DAY, drop: 0, open: 0.5 })
                }}
              />
            ) : (
              <div key={current.id} className="duration-300 animate-in fade-in slide-in-from-right-2">
                <p className="hidden text-eyebrow sm:block">
                  Step {step + 1} of {STEPS.length}
                </p>
                <h2 className="mt-1 text-2xl leading-tight font-semibold tracking-tight sm:mt-1.5 sm:text-[1.75rem]">{current.question}</h2>
                <p className="mt-1.5 text-sm text-muted-foreground">{current.help}</p>

                <div className="mt-4 sm:mt-6">
                  {current.id === "mount" && (
                    <OptionList
                      label="Setting"
                      value={design.mount}
                      onChange={(v) => set({ mount: v as EqDesign["mount"] })}
                      options={MOUNTS.map((m) => ({ ...m, delta: delta({ mount: m.id }, { mount: "attached" }), art: <MountArt mount={m.id} /> }))}
                      showDelta={showDelta}
                    />
                  )}

                  {current.id === "size" && (
                    <div className="grid gap-3">
                      <SizeStepper label="Width" value={design.width} {...LIMITS.width} onChange={(v) => set({ width: v })} />
                      <SizeStepper label="Projection" value={design.projection} {...LIMITS.projection} onChange={(v) => set({ projection: v })} />
                      <SizeStepper label="Clear height" value={design.height} {...LIMITS.height} onChange={(v) => set({ height: v })} />
                      <p className="text-sm text-muted-foreground">
                        <span className="font-semibold text-foreground tabular">{design.width * design.projection} sq ft</span> of shade.{" "}
                        {L.baysX * L.baysZ > 1 ? (
                          <>
                            We've split it into <span className="font-semibold text-foreground">{L.baysX * L.baysZ} bays</span> so no louver spans more than {LIMITS.maxLouverSpan} ft.
                          </>
                        ) : (
                          <>One bay, {L.posts} posts.</>
                        )}{" "}
                        Your dealer confirms the engineering for your area's snow and wind at the free visit.
                      </p>
                    </div>
                  )}

                  {current.id === "colour" && (
                    <div className="grid gap-6">
                      <SwatchGroup label="Frame" value={design.frame} onChange={(v) => set({ frame: v as EqDesign["frame"] })} options={COLOURS} />
                      <SwatchGroup label="Louvers" value={design.louver} onChange={(v) => set({ louver: v as EqDesign["louver"] })} options={COLOURS} />
                      <div>
                        <p className="text-label">Popular pairings</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {(
                            [
                              ["white", "black"],
                              ["bronze", "bronze"],
                              ["white", "white"],
                              ["sandstone", "bronze"],
                            ] as const
                          ).map(([lv, fr]) => (
                            <button
                              key={lv + fr}
                              type="button"
                              onClick={() => set({ louver: lv, frame: fr })}
                              className={cn(
                                "flex h-11 items-center gap-2 rounded-full border bg-card pr-3.5 pl-1.5 text-sm font-medium outline-none hover:border-foreground/40 focus-visible:ring-2 focus-visible:ring-ring",
                                design.louver === lv && design.frame === fr && "border-[var(--eq-orange)]",
                              )}
                            >
                              <span className="relative size-8 overflow-hidden rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.15)]" style={{ background: `linear-gradient(135deg, ${colour(lv).hex} 50%, ${colour(fr).hex} 50%)` }} />
                              {lv === fr ? `All ${colour(fr).name.toLowerCase()}` : `${colour(lv).name} on ${colour(fr).name.toLowerCase()}`}
                            </button>
                          ))}
                        </div>
                      </div>
                      {showDelta && <p className="text-caption">Clay and Sandstone are made to order (+{money(delta({ frame: "clay", louver: "clay" }, { frame: "white", louver: "white" }))}). Two-tone adds {money(450)}.</p>}
                    </div>
                  )}

                  {current.id === "lighting" && (
                    <OptionList
                      label="Lighting"
                      value={design.lighting}
                      onChange={(v) => {
                        set({ lighting: v as EqDesign["lighting"] })
                        onScene({ ...DUSK, lights: v !== "none" })
                      }}
                      options={LIGHTING.map((l) => ({ ...l, delta: delta({ lighting: l.id }, { lighting: "none" }) }))}
                      showDelta={showDelta}
                    />
                  )}

                  {current.id === "screens" && (
                    <div className="grid gap-6">
                      <OptionList
                        label="Screens"
                        value={design.screens}
                        onChange={(v) => {
                          set({ screens: v as EqDesign["screens"] })
                          onScene({ drop: v === "none" ? 0 : 0.7 })
                        }}
                        options={SCREEN_SIDES.map((s) => ({
                          ...s,
                          description: s.id === "all" && design.mount === "attached" ? "Both sides and the front. Shade, privacy and no bugs." : s.description,
                          delta: delta({ screens: s.id }, { screens: "none" }),
                        }))}
                        showDelta={showDelta}
                      />
                      {design.screens !== "none" && (
                        <SwatchGroup label="Screen fabric" value={design.fabric} onChange={(v) => set({ fabric: v as EqDesign["fabric"] })} options={FABRICS} />
                      )}
                    </div>
                  )}

                  {current.id === "comfort" && (
                    <div className="grid gap-2.5" role="group" aria-label="Comfort and control">
                      {COMFORT.map((c) => {
                        const on = design[c.id]
                        const dlt = delta({ [c.id]: true }, { [c.id]: false })
                        return (
                          <button
                            key={c.id}
                            type="button"
                            role="checkbox"
                            aria-checked={on}
                            onClick={() => {
                              set({ [c.id]: !on })
                              if (c.id === "heaters" && !on) onScene({ ...DUSK })
                            }}
                            className={cn(
                              "relative flex min-h-16 items-center gap-4 rounded-2xl border bg-card p-4 pr-12 text-left transition-[border-color,box-shadow,transform] duration-150 outline-none active:scale-[0.99] hover:border-foreground/40 focus-visible:ring-2 focus-visible:ring-ring",
                              on && "border-[var(--eq-orange)] shadow-[0_0_0_4px_color-mix(in_srgb,var(--eq-orange)_12%,transparent)]",
                            )}
                          >
                            <span className="grid min-w-0 gap-0.5">
                              <span className="font-semibold">{c.name}</span>
                              <span className="text-sm text-muted-foreground">{c.description}</span>
                              {showDelta && <span className="text-sm text-muted-foreground tabular">+{money(dlt)}</span>}
                            </span>
                            <span className={cn("absolute top-1/2 right-4 grid size-6 -translate-y-1/2 place-items-center rounded-md border bg-card", on && "border-[var(--eq-orange)] bg-[var(--eq-orange)] text-white")}>
                              {on && <Check className="size-3.5" strokeWidth={3} />}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  )}

                  {current.id === "quote" && (
                    <>
                      <Summary design={design} showPrice={showDelta} />
                      <EnquiryFields
                        onSend={(c) => {
                          sendEqEnquiry(design, c)
                          setSent(c.name.split(" ")[0])
                          if (embedded && window.parent !== window) window.parent.postMessage({ type: "equinox-designer-sent" }, "*")
                        }}
                      />
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          {!sent && (
            <PriceDock
              display={priceDisplay}
              total={price.total}
              monthly={price.monthly}
              months={price.months}
              apr={price.apr}
              onBack={step > 0 ? () => goTo(step - 1) : undefined}
              next={current.id === "quote" ? { label: "Send my design", short: "Send", form: "eq-enquiry" } : { label: `Next: ${STEPS[step + 1].label}`, short: "Next", onClick: () => goTo(step + 1) }}
            />
          )}
        </aside>
      </div>
    </div>
  )
}

/* ---------------------------------------------------------------------------- */

type Opt = { id: string; name: string; description?: string; delta: number; art?: React.ReactNode }

function OptionList({ label, value, onChange, options, showDelta }: { label: string; value: string; onChange: (v: string) => void; options: readonly Opt[]; showDelta: boolean }) {
  return (
    <RadioGroup.Root value={value} onValueChange={onChange} aria-label={label} className="grid gap-2.5">
      {options.map((o) => (
        <RadioGroup.Item
          key={o.id}
          value={o.id}
          className={cn(
            "group relative flex min-h-16 items-center gap-4 rounded-2xl border bg-card p-3 pr-12 pl-4 text-left transition-[border-color,box-shadow,transform] duration-150 outline-none active:scale-[0.99]",
            "data-[state=checked]:border-[var(--eq-orange)] data-[state=checked]:shadow-[0_0_0_4px_color-mix(in_srgb,var(--eq-orange)_12%,transparent)] focus-visible:ring-2 focus-visible:ring-ring",
            "hover:border-foreground/40",
          )}
        >
          {o.art && (
            <span aria-hidden className="h-16 w-24 shrink-0 rounded-xl bg-muted p-1.5 text-foreground">
              {o.art}
            </span>
          )}
          <span className="grid min-w-0 gap-0.5">
            <span className="font-semibold">{o.name}</span>
            {o.description && <span className="text-sm text-muted-foreground">{o.description}</span>}
            {showDelta && <span className="text-sm text-muted-foreground tabular">{o.delta === 0 ? "Included" : `${o.delta > 0 ? "+" : "−"}${money(Math.abs(o.delta))}`}</span>}
          </span>
          <span className="absolute top-1/2 right-4 grid size-6 -translate-y-1/2 place-items-center rounded-full border bg-card transition-colors group-data-[state=checked]:border-[var(--eq-orange)] group-data-[state=checked]:bg-[var(--eq-orange)] group-data-[state=checked]:text-white">
            <Check className="size-3.5 opacity-0 group-data-[state=checked]:opacity-100" strokeWidth={3} />
          </span>
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  )
}

function SwatchGroup({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { id: string; name: string; hex: string; note?: string }[] }) {
  const chosen = options.find((o) => o.id === value)
  return (
    <div>
      <p className="flex items-baseline justify-between text-label">
        <span>{label}</span>
        <span className="text-caption">
          {chosen?.name}
          {chosen?.note ? ` · ${chosen.note}` : ""}
        </span>
      </p>
      <RadioGroup.Root value={value} onValueChange={onChange} aria-label={label} className="mt-2 grid grid-cols-5 gap-2">
        {options.map((o) => (
          <RadioGroup.Item
            key={o.id}
            value={o.id}
            aria-label={o.name}
            className="group grid justify-items-center gap-1.5 rounded-xl border border-transparent p-2 outline-none hover:bg-card focus-visible:ring-2 focus-visible:ring-ring data-[state=checked]:border-[var(--eq-orange)] data-[state=checked]:bg-card"
          >
            <span className="grid size-11 place-items-center rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.15)]" style={{ background: o.hex }}>
              <Check className={cn("size-4 opacity-0 group-data-[state=checked]:opacity-100", ["white", "sandstone", "clay", "beige"].includes(o.id) ? "text-[#1f2124]" : "text-white")} strokeWidth={3} />
            </span>
            <span className="text-xs font-medium">{o.name}</span>
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
    </div>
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

function MountArt({ mount }: { mount: EqDesign["mount"] }) {
  const stroke = { stroke: "currentColor", strokeWidth: 2.2, fill: "none", strokeLinecap: "round" as const }
  return (
    <svg viewBox="0 0 96 64" className="size-full">
      {mount === "attached" && <rect x={6} y={6} width={18} height={54} fill="currentColor" opacity={0.18} />}
      <path d={mount === "attached" ? "M24 20 L84 20 L76 30 L24 30 Z" : "M16 20 L84 20 L76 30 L10 30 Z"} {...stroke} />
      {[34, 44, 54, 64, 74].map((x) => (
        <line key={x} x1={x} y1={21} x2={x - 3} y2={29} stroke="currentColor" strokeWidth={1.4} />
      ))}
      <line x1={76} y1={30} x2={76} y2={58} {...stroke} />
      <line x1={84} y1={20} x2={84} y2={50} {...stroke} opacity={0.5} />
      {mount === "freestanding" && (
        <>
          <line x1={10} y1={30} x2={10} y2={58} {...stroke} />
          <line x1={16} y1={20} x2={16} y2={50} {...stroke} opacity={0.5} />
        </>
      )}
      <line x1={2} y1={59} x2={94} y2={59} stroke="currentColor" strokeWidth={1.2} opacity={0.4} />
    </svg>
  )
}

function Summary({ design, showPrice }: { design: EqDesign; showPrice: boolean }) {
  const p = priceOf(design)
  return (
    <details className="group mb-6 rounded-2xl border bg-card" open>
      <summary className="flex h-12 cursor-pointer list-none items-center justify-between px-4 font-semibold">
        Your design
        <span className="text-caption group-open:hidden">Show</span>
      </summary>
      <dl className="grid gap-1.5 border-t px-4 py-3 text-sm">
        {specRows(design).map(([k, v]) => (
          <div key={k} className="grid grid-cols-[110px_1fr] gap-2">
            <dt className="text-muted-foreground">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {showPrice && (
        <dl className="grid gap-1 border-t px-4 py-3 text-sm">
          {p.lines.map((l) => (
            <div key={l.label} className="flex justify-between gap-3">
              <dt className="text-muted-foreground">{l.label}</dt>
              <dd className="tabular">{money(l.amount)}</dd>
            </div>
          ))}
        </dl>
      )}
    </details>
  )
}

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
  next: { label: string; short?: string; onClick?: () => void; form?: string }
}) {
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
  const badge = change !== null && display !== "hidden" && (
    <span className={cn("shrink-0 rounded-md px-2 py-1 text-xs font-semibold tabular duration-200 animate-in fade-in zoom-in-95", change > 0 ? "bg-[var(--eq-orange)]/15" : "bg-success/15")}>
      {change > 0 ? "+" : "−"}
      {money(Math.abs(change))}
    </span>
  )
  return (
    <div className="sticky bottom-0 z-20 border-t bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-6px_20px_rgb(0_0_0/0.06)] lg:px-7 lg:pt-4 lg:pb-6 lg:shadow-none">
      {/* phone and tablet: one row, so the picture and the question get the screen */}
      <div className="flex items-center gap-2.5 lg:hidden">
        <div className="min-w-0 flex-1" aria-live="polite">
          {display === "hidden" ? (
            <p className="text-sm font-semibold">Send it for your price</p>
          ) : (
            <>
              <p className="flex items-center gap-2 text-[1.6rem] leading-none font-bold tracking-tight tabular">
                {display === "monthly" ? <>{money(monthly)}<span className="text-sm font-medium text-muted-foreground">/mo</span></> : money(total)}
                {badge}
              </p>
              <p className="mt-1 truncate text-xs text-muted-foreground">
                {display === "both" ? <>or {money(monthly)}/mo · </> : null}guide price, installed
              </p>
            </>
          )}
        </div>
        {onBack && (
          <Button variant="outline" size="lg" className="size-12 p-0" onClick={onBack} aria-label="Back">
            <ArrowLeft />
          </Button>
        )}
        <Button size="lg" className="h-12 px-5" onClick={next.onClick} type={next.form ? "submit" : "button"} form={next.form}>
          <span className="sm:hidden">{next.short ?? next.label}</span>
          <span className="hidden sm:inline">{next.label}</span>
          {!next.form && <ArrowRight />}
        </Button>
      </div>
      <div className="hidden lg:block">
      <div className="flex items-end justify-between gap-3" aria-live="polite">
        {display === "hidden" ? (
          <div>
            <p className="font-semibold">Get your price</p>
            <p className="text-caption">Send your design and your local dealer will price it for your home.</p>
          </div>
        ) : (
          <div className="min-w-0">
            <p className="text-eyebrow">Your price</p>
            <p className="mt-1 text-[2.25rem] leading-none font-bold tracking-tight tabular">
              <span className="mr-1.5 text-lg font-semibold text-muted-foreground">From</span>
              {display === "monthly" ? money(monthly) : money(total)}
              {display === "monthly" && <span className="text-lg font-medium text-muted-foreground">/mo</span>}
            </p>
            {display !== "total" && (
              <p className="mt-1.5 text-caption">
                {display === "both" && <>or from {money(monthly)}/mo · </>}
                {months} months at {apr}% APR, subject to credit approval
              </p>
            )}
            <p className="mt-1 text-caption">Installed guide price. Placeholder figures for this demonstration.</p>
          </div>
        )}
        {badge && <span className="mb-1">{badge}</span>}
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
    </div>
  )
}

function EnquiryFields({ onSend }: { onSend: (c: { name: string; email: string; phone: string; zip: string; message: string }) => void }) {
  const [f, setF] = React.useState({ name: "", email: "", phone: "", zip: "", message: "" })
  const [showErrors, setShowErrors] = React.useState(false)
  const errors = {
    name: !f.name.trim() ? "Enter your name." : "",
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim()) ? "Enter an email address so your dealer can reply." : "",
    zip: !/^\d{5}$/.test(f.zip.trim()) ? "Enter a 5-digit ZIP code. It finds your nearest dealer." : "",
  }
  const err = (k: keyof typeof errors) => (showErrors ? errors[k] || undefined : undefined)
  const up = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((s) => ({ ...s, [k]: e.target.value }))
  return (
    <form
      id="eq-enquiry"
      noValidate
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (errors.name || errors.email || errors.zip) return setShowErrors(true)
        onSend({ name: f.name.trim(), email: f.email.trim(), phone: f.phone.trim(), zip: f.zip.trim(), message: f.message.trim() })
      }}
    >
      <Field label="Your name" htmlFor="eq-name" error={err("name")}>
        <Input id="eq-name" autoComplete="name" value={f.name} onChange={up("name")} aria-invalid={!!err("name")} />
      </Field>
      <Field label="Email" htmlFor="eq-email" error={err("email")}>
        <Input id="eq-email" type="email" inputMode="email" autoComplete="email" value={f.email} onChange={up("email")} aria-invalid={!!err("email")} />
      </Field>
      <div className="grid grid-cols-[1fr_130px] gap-3">
        <Field label="Phone (optional)" htmlFor="eq-phone">
          <Input id="eq-phone" type="tel" inputMode="tel" autoComplete="tel" value={f.phone} onChange={up("phone")} />
        </Field>
        <Field label="ZIP code" htmlFor="eq-zip" error={err("zip")}>
          <Input id="eq-zip" inputMode="numeric" autoComplete="postal-code" maxLength={5} value={f.zip} onChange={up("zip")} aria-invalid={!!err("zip")} />
        </Field>
      </div>
      <Field label="Anything we should know? (optional)" htmlFor="eq-msg">
        <textarea
          id="eq-msg"
          rows={3}
          value={f.message}
          onChange={up("message")}
          placeholder="For example: over the hot tub, or we'd like it ready by June"
          className="w-full rounded-xl border border-input bg-card px-4 py-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </Field>
    </form>
  )
}

function SentPanel({ name, design, onAgain }: { name: string; design: EqDesign; onAgain: () => void }) {
  const save = () => {
    const v = (window as unknown as { __eq?: { snapshot(): string } }).__eq
    if (!v) return
    const a = document.createElement("a")
    a.href = v.snapshot()
    a.download = "my-equinox-design.jpg"
    a.click()
  }
  return (
    <div className="duration-300 animate-in fade-in">
      <span className="grid size-12 place-items-center rounded-full bg-[var(--eq-orange)] text-white">
        <Check className="size-6" strokeWidth={3} />
      </span>
      <h2 className="mt-4 text-[1.75rem] leading-tight font-semibold tracking-tight">Thanks, {name}. It's on its way.</h2>
      <p className="mt-2 text-muted-foreground">{BRAND.dealer} has your design and will call within one working day to book a free design visit.</p>
      <dl className="mt-6 grid gap-1.5 rounded-2xl border bg-card p-4 text-sm">
        {specRows(design).map(([k, v]) => (
          <div key={k} className="grid grid-cols-[110px_1fr] gap-2">
            <dt className="text-muted-foreground">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-6 grid gap-2.5">
        {window.self === window.top && (
          <Button variant="outline" size="lg" onClick={save}>
            <Download /> Save a picture of your design
          </Button>
        )}
        <Button variant="ghost" size="lg" onClick={onAgain}>
          <RotateCcw /> Start a new design
        </Button>
      </div>
    </div>
  )
}
