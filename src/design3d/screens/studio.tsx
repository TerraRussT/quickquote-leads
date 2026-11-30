/**
 * SCREEN 2: DESIGN STUDIO
 * The live 3D fills the screen (drawn by <Viewer> in App). One panel along the
 * bottom holds the steps as tabs and the current step's options; its handle
 * tucks it away to show the whole room. Same layout on laptop and every iPad.
 */
import * as React from "react"
import { Check, ChevronRight, LayoutGrid, Minus, Plus } from "lucide-react"
import { getViewer } from "@/design3d/components/viewer/viewer"
import { FramesTray } from "@/design3d/screens/frames"
import { useApp, activeDesign, steps, type Step } from "@/design3d/store/app"
import { delta, frames, type Design } from "@/design3d/lib/design"
import { optionGroups, sizeLimits } from "@/data/catalogue"
import { Button, Delta, Glass, keyColour } from "@/design3d/components/ui"
import { TopBar } from "@/design3d/components/top-bar"
import { WalkThroughButton } from "@/design3d/components/walk-through"
import { cn } from "@/lib/utils"
import { LAYOUTS } from "@/design3d/lib/furniture"
import { useFurnish } from "@/design3d/components/furniture-plan"

export function Studio() {
  const s = useApp()
  const idx = steps.findIndex((x) => x.id === s.step)
  const [open, setOpen] = React.useState(true)
  // a new step (from a tab, Next or help's "show me") always shows its options
  React.useEffect(() => setOpen(true), [s.step])
  // swipe the handle down to tuck the panel away, up to bring it back
  const y0 = React.useRef<number | null>(null)
  // keep the room centred in the space between the top bar and this panel
  const panel = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    const el = panel.current
    if (!el) return
    const report = () => {
      const r = el.getBoundingClientRect()
      getViewer()?.setVisibleArea(92, window.innerHeight - r.top + 8)
    }
    report()
    const ro = new ResizeObserver(report)
    ro.observe(el)
    window.addEventListener("resize", report)
    return () => {
      ro.disconnect()
      window.removeEventListener("resize", report)
      getViewer()?.setVisibleArea(0, 0)
    }
  }, [])
  const next = idx < steps.length - 1 ? steps[idx + 1] : null
  return (
    <>
      <TopBar />
      <WalkThroughButton />
      <Glass ref={panel} className="absolute right-5 bottom-5 left-5 z-10 overflow-hidden px-0 pt-0 pb-0">
        {/* handle: tap or swipe */}
        <button
          data-help="panel-handle"
          aria-label={open ? "Hide the options" : "Show the options"}
          className="flex h-5 w-full touch-none items-center justify-center"
          onClick={() => setOpen(!open)}
          onPointerDown={(e) => (y0.current = e.clientY)}
          onPointerUp={(e) => {
            if (y0.current === null) return
            const dy = e.clientY - y0.current
            y0.current = null
            if (dy > 24) setOpen(false)
            if (dy < -24) setOpen(true)
          }}
        >
          <span className="h-[5px] w-10 rounded-full bg-black/20" />
        </button>
        {/* step tabs */}
        <div className="flex items-center gap-1 border-b border-black/[.06] px-3 pb-1.5">
          <div className="no-scrollbar flex min-w-0 flex-1 gap-0.5 overflow-x-auto">
            {steps.map((st) => {
              const on = s.step === st.id
              const done = s.visited.includes(st.id) && !on
              return (
                <button
                  key={st.id}
                  data-help={`step-${st.id}`}
                  onClick={() => {
                    s.setStep(st.id)
                    setOpen(true)
                  }}
                  className={cn("relative flex h-11 max-[1280px]:h-10 flex-none items-center gap-1.5 rounded-lg px-3 text-[15px] whitespace-nowrap transition", on ? "font-semibold" : "text-muted-foreground hover:text-foreground")}
                >
                  {st.label}
                  {done && <Check className="size-3.5" />}
                  <span className="absolute inset-x-2 bottom-0 h-[3px] rounded-full" style={{ background: keyColour[st.key], opacity: on ? 1 : 0 }} />
                </button>
              )
            })}
          </div>
          {next ? (
            <Button size="sm" className="flex-none" onClick={() => { s.setStep(next.id); setOpen(true) }}>
              <span className="max-[1180px]:hidden">Next:</span> {next.label} <ChevronRight className="size-4" />
            </Button>
          ) : (
            <Button size="sm" className="flex-none" onClick={() => s.go("close")}>
              Review <ChevronRight className="size-4" />
            </Button>
          )}
        </div>
        {/* the step's options */}
        {open && (
          <div className="px-5 pt-3 pb-4 max-[1280px]:pt-2.5 max-[1280px]:pb-3">
            <p className="mb-3 text-[17px] font-semibold tracking-tight max-[1280px]:mb-2 max-[1280px]:text-[16px]">{questions[s.step]}</p>
            <Tray step={s.step} />
          </div>
        )}
      </Glass>
    </>
  )
}

const questions: Record<Step, string> = {
  style: "Which roof shape suits the house?",
  size: "How big should the room be?",
  walls: "How much glass do you want?",
  doors: "How is each wall made up?",
  roof: "Glass overhead or a panel roof?",
  colour: "Which frame colour?",
  furnish: "How will you use the room?",
}

function Card({ on, onClick, title, sub, img, swatch }: { on: boolean; onClick: () => void; title: string; sub: React.ReactNode; img?: string; swatch?: string }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex min-h-[76px] items-center gap-3 rounded-xl bg-white p-2.5 pr-3.5 text-left transition",
        on ? "ring-[2.5px] ring-foreground" : "ring-1 ring-border hover:ring-foreground/40",
      )}
    >
      {img && <img src={img} alt="" className="h-14 w-20 flex-none rounded-lg object-cover" />}
      {swatch && <span className="size-12 flex-none rounded-full ring-1 ring-black/10" style={{ background: swatch }} />}
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] leading-tight font-semibold">{title}</span>
        <span className="mt-0.5 block text-[13px] text-muted-foreground">{sub}</span>
      </span>
      {on && (
        <span className="grid size-6 flex-none place-items-center rounded-full bg-foreground text-background">
          <Check className="size-3.5" />
        </span>
      )}
    </button>
  )
}

function Tray({ step }: { step: Step }) {
  const s = useApp()
  const d = activeDesign(s)
  const pick = <K extends keyof Design>(k: K, v: Design[K]) => s.update({ [k]: v } as Partial<Design>)
  const grid = "grid grid-cols-3 gap-3"

  if (step === "style")
    return (
      <div className={grid}>
        {(
          [
            ["studio", "Studio", "Single slope, fits under most eaves"],
            ["cathedral", "Cathedral", "Cathedral roof, glass to the ridge"],
            ["victorian", "Victorian", "Angled front, hipped roof"],
          ] as const
        ).map(([id, t, sub]) => (
          <Card key={id} on={d.styleId === id} onClick={() => pick("styleId", id)} title={t} img={`/thumbs/style-${id}.jpg`} sub={<>{sub} · <Delta n={delta(d, "styleId", id)} /></>} />
        ))}
      </div>
    )

  if (step === "size") {
    const Stepper = ({ label, sub, k, min, max }: { label: string; sub: string; k: "width" | "projection"; min: number; max: number }) => (
      <div className="flex items-center justify-between rounded-xl bg-white p-2.5 pl-4 ring-1 ring-border">
        <div>
          <p className="text-[15px] font-semibold">{label}</p>
          <p className="text-[13px] text-muted-foreground">{sub}</p>
        </div>
        <div className="flex items-center gap-1.5">
          <button className="grid size-11 place-items-center rounded-xl bg-secondary disabled:opacity-30" disabled={d[k] <= min} onClick={() => pick(k, d[k] - 2)}>
            <Minus className="size-4" />
          </button>
          <span className="w-16 text-center text-lg font-bold tabular-nums">{d[k]}′</span>
          <button className="grid size-11 place-items-center rounded-xl bg-secondary disabled:opacity-30" disabled={d[k] >= max} onClick={() => pick(k, d[k] + 2)}>
            <Plus className="size-4" />
          </button>
        </div>
      </div>
    )
    return (
      <div className="grid grid-cols-[1fr_1fr_auto] gap-3">
        <Stepper label="Width" sub={`Across the house · ${d.width * d.projection} sq ft floor`} k="width" min={sizeLimits.width.min} max={sizeLimits.width.max} />
        <Stepper label="Projection" sub="Out from the house" k="projection" min={sizeLimits.projection.min} max={sizeLimits.projection.max} />
        <Button variant="ghost" className="h-auto" onClick={() => s.go("plan")}>
          <LayoutGrid className="size-4" /> Fit it on the plan
        </Button>
      </div>
    )
  }

  if (step === "walls")
    return (
      <div className="grid gap-3">
        <div className={grid}>
          {optionGroups.wallSystem.options.map((o) => (
            <Card key={o.id} on={d.wallSystem === o.id} onClick={() => pick("wallSystem", o.id)} title={o.name} img={`/thumbs/walls-${o.id}.jpg`} sub={<><Delta n={delta(d, "wallSystem", o.id)} /></>} />
          ))}
        </div>
        <div data-help="window-style" className="flex w-fit items-center gap-1 rounded-xl bg-white p-1 ring-1 ring-border">
          <span className="px-2 text-sm text-muted-foreground">Window style</span>
          {optionGroups.window.options.map((o) => (
            <button key={o.id} onClick={() => pick("window", o.id as Design["window"])} className={cn("h-9 rounded-lg px-2.5 text-[13px] font-medium whitespace-nowrap", d.window === o.id ? "bg-foreground text-background" : "hover:bg-secondary")}>
              {o.name} <span className={d.window === o.id ? "opacity-70" : "text-muted-foreground"}>· <Delta n={delta(d, "window", o.id as Design["window"])} /></span>
            </button>
          ))}
        </div>
      </div>
    )

  if (step === "doors") return <FramesTray />

  if (step === "furnish")
    return (
      <div className="grid grid-cols-[repeat(5,1fr)_auto] gap-3">
        {LAYOUTS.map((l) => (
          <Card key={l.id} on={!d.furniture && (d.layout ?? "lounge") === l.id} onClick={() => s.update({ layout: l.id, furniture: undefined })} title={l.name} sub={l.sub} />
        ))}
        <Button
          variant="ghost"
          className="h-auto"
          data-help="arrange-on-plan"
          onClick={() => {
            useFurnish.getState().setArrange(true)
            s.go("plan")
          }}
        >
          <LayoutGrid className="size-4" /> {d.furniture ? "Your layout · edit on the plan" : "Move pieces on the plan"}
        </Button>
      </div>
    )

  if (step === "roof")
    return (
      <div className="grid grid-cols-2 gap-3">
        {(
          [
            ["glass", "Full glass roof", "Conservaglass overhead"],
            ["panel", "Insulated panel roof", "6″ no-leak aluminium panel"],
          ] as const
        ).map(([id, t, sub]) => (
          <Card key={id} on={d.roof === id} onClick={() => pick("roof", id)} title={t} img={`/thumbs/roof-${id}.jpg`} sub={<>{sub} · <Delta n={delta(d, "roof", id)} /></>} />
        ))}
      </div>
    )

  return (
    <div className="grid grid-cols-4 gap-3">
      {frames.map((f) => (
        <Card key={f.id} on={d.frame === f.id} onClick={() => pick("frame", f.id as Design["frame"])} title={f.name} swatch={f.swatch} sub={<Delta n={delta(d, "frame", f.id as Design["frame"])} />} />
      ))}
    </div>
  )
}
