import * as React from "react"
import { Blinds, Box, CloudRain, Smartphone, Eye, Lightbulb, Loader2, Moon, RotateCcw, Sun, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { RadioGroup } from "radix-ui"
import type { CameraPreset, EquinoxViewer } from "@/equinox/scene/viewer"
export type { CameraPreset }
import { colour, describe, FABRICS, FURNITURE, type EqDesign } from "@/equinox/catalogue"
import { coverage, loadManifest, PhotoCompositor, type PhotoManifest } from "@/equinox/photo"
import { EqPlan } from "@/equinox/plan"
import { cn } from "@/lib/utils"

export type SceneState = { open: number; hours: number; lights: boolean; drop: number }
export const DAY: Pick<SceneState, "hours" | "lights"> = { hours: 13, lights: false }
export const DUSK: Pick<SceneState, "hours" | "lights"> = { hours: 20.3, lights: true }

const clock = (h: number) => {
  const hh = Math.floor(h), mm = Math.round((h - hh) * 60 / 15) * 15
  const m = mm === 60 ? 0 : mm, H = mm === 60 ? hh + 1 : hh
  return `${((H + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${H < 12 ? "am" : "pm"}`
}

type Mode = "photo" | "3d" | "plan"
const VIEWS: { id: CameraPreset; label: string }[] = [
  { id: "corner", label: "Corner" },
  { id: "front", label: "Front" },
  { id: "under", label: "Underneath" },
  { id: "above", label: "Above" },
  { id: "eye", label: "On the patio" },
]

/**
 * The picture. PHOTO first: the Blender renders, recoloured and blended live, which
 * load in about a second. LIVE 3D on request (the 3D engine only downloads when it's
 * opened): free orbit, any size, screens and furniture. And the PLAN, to scale.
 * The same controls drive all three: louvers, time of day, lights, camera view.
 */
export function EqViewport({
  design,
  onDesign,
  scene,
  onScene,
  camera,
  className,
  frameClassName,
}: {
  design: EqDesign
  onDesign: (patch: Partial<EqDesign>) => void
  scene: SceneState
  onScene: (patch: Partial<SceneState>) => void
  /** a camera move asked for by the questions (n changes each time) */
  camera?: { preset: CameraPreset; n: number }
  /** the picture */
  className?: string
  /** the picture plus, on a phone, the controls under it */
  frameClassName?: string
}) {
  const photoCanvas = React.useRef<HTMLCanvasElement>(null)
  const canvas3d = React.useRef<HTMLCanvasElement>(null)
  const viewer = React.useRef<EquinoxViewer | null>(null)
  const photo = React.useRef<PhotoCompositor | null>(null)
  const [manifest, setManifest] = React.useState<PhotoManifest | null | undefined>(undefined)
  const [mode, setMode] = React.useState<Mode>("photo")
  const [view, setView] = React.useState<CameraPreset>("corner")
  const [ready3d, setReady3d] = React.useState(false)
  const [wants3d, setWants3d] = React.useState(false)
  const [busy, setBusy] = React.useState(true)
  // phone: 3D opens full screen, after saying what it will download on this connection
  // a phone either way up: narrow, or short with a touch screen (landscape)
  const phone = useMedia("(max-width: 639px), (max-height: 500px) and (pointer: coarse)")
  const portrait = useMedia("(orientation: portrait)")
  const [ask3d, setAsk3d] = React.useState<null | { full: number; lite: number }>(null)
  const [lite, setLite] = React.useState(false)
  const [turnHint, setTurnHint] = React.useState(true)
  const [progress, setProgress] = React.useState(0)

  const cov = coverage(manifest ?? null, design.house, design.mount, design.width, design.projection)
  const photoOk = !!cov && cov.views.includes(view === "top" ? "above" : view)
  // no photos for this setting (yet): show the live model instead
  const shown: Mode = mode === "photo" && manifest !== undefined && !photoOk ? "3d" : mode
  const photoView = view === "top" ? "above" : view
  const full3d = phone && shown === "3d"
  const wide3d = full3d && !portrait

  /** Photo, 3D or plan. On a phone, 3D is a download worth asking about first. */
  const pickMode = (m: Mode) => {
    if (m === "3d" && phone && !viewer.current) {
      const t = estimate3d()
      if (t.full > 4) return setAsk3d(t)
      return open3d(false)
    }
    if (m === "3d" && phone) goFullScreen()
    setMode(m)
  }
  const open3d = (useLite: boolean) => {
    setAsk3d(null)
    setLite(useLite)
    goFullScreen()
    setMode("3d")
  }
  const close3d = () => {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {})
    setMode("photo")
  }

  // looking up from underneath, lowered screens just box the camera in: raise them while
  // on that view (the toggle still lowers them) and put them back down on leaving it
  const raised = React.useRef(false)
  React.useEffect(() => {
    if (view === "under") {
      if (scene.drop > 0.05) {
        raised.current = true
        onScene({ drop: 0 })
      }
    } else if (raised.current) {
      raised.current = false
      onScene({ drop: 1 })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view])

  // ---- photos ---------------------------------------------------------------
  React.useEffect(() => {
    loadManifest().then((m) => {
      setManifest(m)
      if (!m) setMode("3d")
    })
  }, [])
  React.useEffect(() => {
    if (!manifest || photo.current || !photoCanvas.current) return
    try {
      const c = new PhotoCompositor(photoCanvas.current, manifest)
      c.onLoading = (b) => {
        setBusy(b)
        if (!b) document.body.setAttribute("data-photo-ready", String(Math.round(performance.now())))
      }
      photo.current = c
    } catch {
      setMode("3d")
    }
  }, [manifest])
  const state = cov
    ? {
        house: design.house,
        mount: design.mount,
        size: cov.size,
        view: photoView,
        open: scene.open,
        hours: scene.hours,
        lights: scene.lights,
        frame: colour(design.frame).hex,
        louver: colour(design.louver).hex,
        strip: design.lighting === "strip" || design.lighting === "both",
        down: design.lighting === "recessed" || design.lighting === "both",
        heaters: design.heaters,
        fan: design.fan,
        screens: design.screens === "none" ? [] : design.screens === "front" ? ["front"] : design.mount === "freestanding" ? ["back", "front", "left", "right"] : ["front", "left", "right"],
        fabric: FABRICS.find((f) => f.id === design.fabric)!.hex,
        drop: scene.drop,
      }
    : null
  const stateKey = JSON.stringify(state)
  React.useEffect(() => {
    const c = photo.current
    if (!c || !state || shown !== "photo") return
    c.draw(state)
    // get the neighbours ready: the other louver openings, dusk, and the other views
    const idle = setTimeout(() => {
      for (const open of [0, 0.5, 1]) c.prefetch({ ...state, open })
      c.prefetch({ ...state, hours: 20.25 })
      for (const v of cov!.views) c.prefetch({ ...state, view: v })
    }, 2500)
    return () => clearTimeout(idle)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stateKey, shown, manifest])
  React.useEffect(() => {
    const ro = new ResizeObserver(() => state && photo.current?.draw(state))
    if (photoCanvas.current) ro.observe(photoCanvas.current)
    return () => ro.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stateKey])

  // ---- live 3D: only loaded when it's first needed ----------------------------
  React.useEffect(() => {
    if (shown === "3d") setWants3d(true)
  }, [shown])
  React.useEffect(() => {
    if (!wants3d || viewer.current) return
    // the engine is the first ~45%: creep towards it while it downloads
    const t = setInterval(() => setProgress((p) => (p < 0.42 ? p + 0.02 : p)), 250)
    return () => clearInterval(t)
  }, [wants3d])
  React.useEffect(() => {
    if (!wants3d || viewer.current) return
    let gone = false
    import("@/equinox/scene/viewer").then(({ EquinoxViewer }) => {
      if (gone || !canvas3d.current) return
      setProgress(0.45)
      const v = new EquinoxViewer(canvas3d.current, { quality: /iPad|iPhone|Android/.test(navigator.userAgent) ? "balanced" : "high", lite })
      v.onReady = () => setReady3d(true)
      v.onProgress = (k) => setProgress(0.45 + 0.55 * k)
      viewer.current = v
      v.setDesign(design)
      v.setLouvers(scene.open)
      v.setTime(scene.hours)
      v.setLights(scene.lights)
      v.setScreens(scene.drop)
      v.view(view)
    })
    return () => {
      gone = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wants3d])
  React.useEffect(() => () => viewer.current?.dispose(), [])
  // the 3D model only follows the design while it's on screen (a rebuild costs seconds);
  // it catches up the moment it's shown again
  React.useEffect(() => {
    const v = viewer.current
    if (!v) return
    v.active = shown === "3d"
    if (shown === "3d") v.setDesign(design)
  }, [design, shown, ready3d])
  React.useEffect(() => viewer.current?.setLouvers(scene.open), [scene.open])
  React.useEffect(() => viewer.current?.setTime(scene.hours), [scene.hours])
  React.useEffect(() => viewer.current?.setLights(scene.lights), [scene.lights])
  React.useEffect(() => viewer.current?.setScreens(scene.drop), [scene.drop])

  // a picture of whatever is showing, for "Save a picture"
  React.useEffect(() => {
    ;(window as unknown as { __eq?: { snapshot(): string } }).__eq = { snapshot: () => (shown === "photo" && photo.current ? photo.current.snapshot() : viewer.current?.snapshot() ?? "") }
  }, [shown])

  const go = (p: CameraPreset) => {
    setView(p)
    if (mode === "plan") setMode(photoOk || !manifest ? "photo" : "3d")
    viewer.current?.view(p)
  }
  React.useEffect(() => {
    if (camera) go(camera.preset)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera])

  const hasLights = design.lighting !== "none"
  const hasScreens = design.screens !== "none"
  const sizeNote = shown === "photo" && cov && (cov.w !== design.width || cov.p !== design.projection) ? ` · Photo shows ${cov.w} × ${cov.p} ft; your size is on the plan` : " · Your real sizes, drawn to scale"

  const dusk = scene.hours >= 19.5 || scene.hours < 6.5
  return (
    <div className={cn("flex min-w-0 flex-col", frameClassName, full3d && "fixed inset-0 z-50 bg-[var(--eq-charcoal)]")}>
    <div className={cn("relative overflow-hidden bg-[#c9d6e3] sm:rounded-2xl", className, full3d && "!aspect-auto min-h-0 flex-1")}>
      {full3d && (
        <button type="button" onClick={close3d} className="absolute top-2 left-2 z-10 flex h-9 items-center gap-1.5 rounded-xl bg-black/55 px-3 text-sm font-semibold text-white backdrop-blur outline-none focus-visible:ring-2 focus-visible:ring-white">
          <X className="size-4" /> Close 3D
        </button>
      )}
      {full3d && portrait && turnHint && ready3d && (
        <div className="absolute inset-x-4 top-1/2 z-10 -translate-y-1/2 rounded-2xl bg-black/70 p-4 text-center text-white backdrop-blur">
          <Smartphone className="mx-auto size-7 rotate-90" />
          <p className="mt-2 font-semibold">Turn your phone sideways</p>
          <p className="mt-1 text-sm text-white/75">for a bigger view. Drag to walk round the roof, pinch to zoom.</p>
          <button type="button" onClick={() => setTurnHint(false)} className="mt-3 h-9 rounded-lg bg-white/15 px-4 text-sm font-semibold">
            OK
          </button>
        </div>
      )}
      {ask3d && (
        <div className="absolute inset-0 z-20 grid place-items-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-[320px] rounded-2xl bg-card p-4 text-card-foreground shadow-xl" role="dialog" aria-label="Open the 3D view">
            <p className="font-semibold">Open the 3D view?</p>
            <p className="mt-1 text-sm text-muted-foreground">
              It downloads about {SIZE_3D.full} MB, around {secs(ask3d.full)} on your connection. Wi-Fi is quicker.
            </p>
            <div className="mt-3 grid gap-2">
              <Button onClick={() => open3d(false)}>Load 3D ({SIZE_3D.full} MB)</Button>
              {ask3d.full > 8 && (
                <Button variant="outline" onClick={() => open3d(true)}>
                  Quick 3D ({SIZE_3D.lite} MB, about {secs(ask3d.lite)})
                </Button>
              )}
              <Button variant="ghost" onClick={() => setAsk3d(null)}>
                Not now
              </Button>
            </div>
          </div>
        </div>
      )}
      <canvas ref={photoCanvas} className={cn("absolute inset-0 size-full", shown !== "photo" && "invisible")} aria-label="Photo of your louvered roof" />
      <canvas ref={canvas3d} className={cn("absolute inset-0 size-full touch-none outline-none", shown !== "3d" && "invisible")} aria-label="3D view of your louvered roof. Drag to turn, scroll to zoom." />
      {shown === "plan" && (
        <div className="absolute inset-0 grid place-items-center bg-card p-6 text-foreground">
          <div className="size-full max-w-[860px]">
            <EqPlan design={design} />
          </div>
        </div>
      )}
      {((shown === "photo" && (busy || manifest === undefined)) || (shown === "3d" && !ready3d)) && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <p className="flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-[var(--eq-ink)] shadow">
            <Loader2 className="size-4 animate-spin" /> {shown === "3d" ? `Loading the 3D model${progress > 0.02 ? ` · ${Math.round(progress * 100)}%` : ""}` : "Loading your roof"}
          </p>
        </div>
      )}

      {/* top left: the setting */}
      <div className="absolute top-2 left-2 flex flex-wrap gap-2 sm:top-3 sm:left-3">
        {(design.sensor || design.smart) && (
          <div className="flex gap-1.5 rounded-xl bg-black/45 p-1 text-white backdrop-blur" aria-label="Smart features included">
            {design.sensor && (
              <span className="flex h-9 items-center gap-1.5 rounded-lg bg-white/10 px-2.5 text-xs font-semibold">
                <CloudRain className="size-4" /> <span className="sr-only sm:not-sr-only">Rain and wind sensor</span>
              </span>
            )}
            {design.smart && (
              <span className="flex h-9 items-center gap-1.5 rounded-lg bg-white/10 px-2.5 text-xs font-semibold">
                <Smartphone className="size-4" /> <span className="sr-only sm:not-sr-only">Phone and voice control</span>
              </span>
            )}
          </div>
        )}
        {shown === "3d" && !full3d && <div className="hidden sm:block"><Chips label="Furniture" value={design.furniture} options={FURNITURE} onChange={(v) => onDesign({ furniture: v as EqDesign["furniture"] })} /></div>}
      </div>
      {/* top right: photo, live 3D or plan */}
      <div className="absolute top-2 right-2 sm:top-3 sm:right-3">
        <Chips
          label="View"
          value={shown}
          options={[
            ...(manifest ? [{ id: "photo", label: "Photo" }] : []),
            { id: "3d", label: "3D" },
            { id: "plan", label: "Plan" },
          ]}
          onChange={(v) => pickMode(v as Mode)}
        />
      </div>
      {mode === "photo" && shown === "3d" && manifest && (
        <p className="absolute top-12 right-2 left-2 rounded-lg bg-black/60 px-3 py-2 text-xs text-white backdrop-blur sm:top-16 sm:right-3 sm:left-auto sm:max-w-[300px]">
          {"Photos for this setting aren't ready yet, so this is the live 3D model."}
        </p>
      )}

      {/* bottom: what you're looking at, and the live controls */}
      <div className={cn("absolute inset-x-3 bottom-3 hidden gap-2 sm:grid", full3d && "!hidden")}>
        <p className="max-w-full justify-self-start truncate rounded-lg bg-black/55 px-3 py-1.5 text-xs text-white backdrop-blur">
          {describe(design)}
          <span className="text-white/60">{sizeNote}</span>
        </p>
        {shown !== "plan" && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl bg-[var(--eq-panel)]/80 px-4 py-2.5 text-white shadow-lg backdrop-blur-md">
            <Slider icon={<Blinds className="size-4" />} label="Louvers" value={Math.round(scene.open * 100)} min={0} max={100} step={1} text={scene.open < 0.03 ? "Closed" : `${Math.round(scene.open * 100)}% open`} onChange={(v) => onScene({ open: v / 100 })} />
            <Slider
              icon={scene.hours >= 19.5 || scene.hours < 6.5 ? <Moon className="size-4" /> : <Sun className="size-4" />}
              label="Time of day"
              value={scene.hours}
              min={6}
              max={22}
              step={0.25}
              text={clock(scene.hours)}
              onChange={(v) => onScene({ hours: v })}
            />
            {hasScreens && shown === "3d" && <Slider icon={<Box className="size-4" />} label="Screens" value={Math.round(scene.drop * 100)} min={0} max={100} step={1} text={scene.drop < 0.03 ? "Up" : `${Math.round(scene.drop * 100)}% down`} onChange={(v) => onScene({ drop: v / 100 })} />}
            {hasScreens && shown === "photo" && (
              <button
                type="button"
                aria-pressed={scene.drop > 0.05}
                onClick={() => onScene({ drop: scene.drop > 0.05 ? 0 : 1 })}
                className={cn("flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-white", scene.drop > 0.05 ? "bg-[var(--eq-orange)] text-white" : "bg-white/10 hover:bg-white/20")}
              >
                <Box className="size-4" /> {scene.drop > 0.05 ? "Screens down" : "Screens up"}
              </button>
            )}
            <button
              type="button"
              disabled={!hasLights}
              aria-pressed={scene.lights}
              onClick={() => onScene({ lights: !scene.lights })}
              title={hasLights ? "Lights on or off" : "Add lighting to try it"}
              className={cn(
                "flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-40",
                scene.lights && hasLights ? "bg-[var(--eq-orange)] text-white" : "bg-white/10 hover:bg-white/20",
              )}
            >
              <Lightbulb className="size-4" />
              {scene.lights && hasLights ? "Lights on" : "Lights off"}
            </button>
            <div className="ml-auto flex flex-wrap items-center gap-1" role="radiogroup" aria-label="Camera">
              {VIEWS.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={photoView === id}
                  onClick={() => go(id)}
                  className={cn("flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-sm text-white/85 outline-none hover:bg-white/15 hover:text-white focus-visible:ring-2 focus-visible:ring-white", photoView === id && "bg-white/15 font-semibold text-white")}
                >
                  {id === "under" ? <Eye className="size-3.5" /> : id === "front" ? <RotateCcw className="size-3.5" /> : null}
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
    {/* phone: the controls sit under the picture (on it, they'd cover it), labelled, as big taps not sliders */}
    {shown !== "plan" && (
      <div className={cn("grid grid-cols-[minmax(0,1fr)] gap-2.5 bg-[var(--eq-charcoal)] px-3 pt-2 pb-3 text-white sm:hidden", full3d && "!grid", wide3d && "py-1.5")}>
        <div className="flex items-center gap-2">
          <Lbl>View</Lbl>
          <div className="-mr-3 flex min-w-0 flex-1 gap-1 overflow-x-auto pr-3 [scrollbar-width:none]" role="radiogroup" aria-label="Camera view">
            {VIEWS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={photoView === id}
                onClick={() => go(id)}
                className={cn("h-9 shrink-0 rounded-full bg-white/10 px-3.5 text-sm whitespace-nowrap text-white/85 outline-none focus-visible:ring-2 focus-visible:ring-white", photoView === id && "bg-white font-semibold text-[var(--eq-ink)]")}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className={cn("grid grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-2", wide3d && "hidden")}>
          <div className="grid min-w-0 gap-1">
            <Lbl>Time of day</Lbl>
            <Seg
              label="Time of day"
              value={dusk ? "dusk" : "day"}
              options={[
                { id: "day", label: <><Sun className="size-3.5" /> Day</>, name: "Day" },
                { id: "dusk", label: <><Moon className="size-3.5" /> Dusk</>, name: "Dusk" },
              ]}
              onChange={(v) => onScene(v === "dusk" ? { hours: 20.3, lights: hasLights } : { hours: 13, lights: false })}
            />
          </div>
          <div className="grid min-w-0 gap-1">
            <Lbl>Louvers</Lbl>
            <Seg
              label="Louvers"
              value={scene.open < 0.25 ? "0" : scene.open > 0.75 ? "1" : "0.5"}
              options={[
                { id: "0", label: "Shut", name: "Louvers closed" },
                { id: "0.5", label: "Half", name: "Louvers half open" },
                { id: "1", label: "Open", name: "Louvers open" },
              ]}
              onChange={(v) => onScene({ open: Number(v) })}
            />
          </div>
        </div>
        {(hasLights || hasScreens || shown === "3d") && !wide3d && (
          <div className="flex flex-wrap items-center gap-2">
            {hasLights && (
              <PillToggle on={scene.lights} onClick={() => onScene(scene.lights ? { lights: false } : { lights: true, hours: dusk ? scene.hours : 20.3 })}>
                <Lightbulb className="size-4" /> Lights {scene.lights ? "on" : "off"}
              </PillToggle>
            )}
            {hasScreens && (
              <PillToggle on={scene.drop > 0.05} onClick={() => onScene({ drop: scene.drop > 0.05 ? 0 : 1 })}>
                <Box className="size-4" /> Screens {scene.drop > 0.05 ? "down" : "up"}
              </PillToggle>
            )}
            {shown === "3d" && (
              <div className="flex items-center gap-2">
                <Lbl>Furniture</Lbl>
                <Seg label="Furniture" value={design.furniture} options={FURNITURE.map((f) => ({ id: f.id, label: f.label, name: f.label }))} onChange={(v) => onDesign({ furniture: v as EqDesign["furniture"] })} />
              </div>
            )}
          </div>
        )}
      </div>
    )}
    </div>
  )
}

function Seg({ label, value, options, onChange }: { label: string; value: string; options: { id: string; label: React.ReactNode; name: string }[]; onChange: (v: string) => void }) {
  return (
    <RadioGroup.Root value={value} onValueChange={onChange} aria-label={label} className="flex w-full rounded-full bg-white/10 p-0.5">
      {options.map((o) => (
        <RadioGroup.Item
          key={o.id}
          value={o.id}
          aria-label={o.name}
          className="flex h-9 min-w-0 flex-1 items-center justify-center gap-1 rounded-full px-1.5 text-[13px] font-medium text-white/80 outline-none data-[state=checked]:bg-white data-[state=checked]:text-[var(--eq-ink)] focus-visible:ring-2 focus-visible:ring-white"
        >
          {o.label}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  )
}

function PillToggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn("flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-white", on ? "bg-[var(--eq-orange)] text-white" : "bg-white/10 text-white/85")}
    >
      {children}
    </button>
  )
}

function Lbl({ children }: { children: React.ReactNode }) {
  return <span className="shrink-0 text-[10px] font-semibold tracking-[0.12em] text-white/55 uppercase">{children}</span>
}

function Chips({ label, value, options, onChange }: { label: string; value: string; options: { id: string; label: string }[]; onChange: (v: string) => void }) {
  return (
    <RadioGroup.Root value={value} onValueChange={onChange} aria-label={label} className="flex gap-1 rounded-xl bg-black/45 p-1 backdrop-blur">
      {options.map((o) => (
        <RadioGroup.Item
          key={o.id}
          value={o.id}
          className="h-8 rounded-lg px-2.5 text-[13px] font-medium text-white/85 sm:h-9 sm:px-3 sm:text-sm outline-none data-[state=checked]:bg-white data-[state=checked]:text-[var(--eq-ink)] focus-visible:ring-2 focus-visible:ring-white"
        >
          {o.label}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  )
}

function Slider({ icon, label, value, min, max, step, text, onChange }: { icon: React.ReactNode; label: string; value: number; min: number; max: number; step: number; text: string; onChange: (v: number) => void }) {
  return (
    <label className="flex min-w-[210px] flex-1 items-center gap-2.5 text-sm">
      <span className="text-white/80">{icon}</span>
      <span className="grid flex-1 gap-0.5">
        <span className="flex justify-between text-xs">
          <span className="font-semibold">{label}</span>
          <span className="text-white/75 tabular">{text}</span>
        </span>
        <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-5 w-full cursor-pointer accent-[var(--eq-orange)]" aria-valuetext={text} />
      </span>
    </label>
  )
}

/** What the 3D view downloads (compressed): full, and quick (no baked shadow, plain sky). */
const SIZE_3D = { full: 2.7, lite: 1.7 }
const secs = (t: number) => (t < 1.5 ? "a second" : `${Math.round(t)} seconds`)

/** Seconds to fetch the 3D view, from how fast this phone fetched the photos already shown. */
function estimate3d() {
  const res = performance.getEntriesByType("resource") as PerformanceResourceTiming[]
  let bytes = 0, ms = 0
  for (const r of res) {
    if (!/\/renders\/.*\.(webp|png)$/.test(r.name) || r.transferSize < 30000) continue
    bytes += r.transferSize
    ms += r.responseEnd - r.responseStart || 1
  }
  // nothing to go on (all cached): assume an ordinary 4G phone, 9 Mbit/s
  const bps = bytes > 0 && ms > 0 ? (bytes * 8) / (ms / 1000) : 9e6
  const t = (mb: number) => (mb * 8e6) / bps + 0.6 + 1.5 // download, round trips, setting up the 3D
  return { full: t(SIZE_3D.full), lite: t(SIZE_3D.lite) }
}

function goFullScreen() {
  const el = document.documentElement as HTMLElement & { requestFullscreen?: () => Promise<void> }
  // Android: full screen, then landscape. iPhone can't do either for a web page; the hint asks instead.
  el.requestFullscreen?.()
    .then(() => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> })?.lock?.("landscape"))
    .catch(() => {})
}

function useMedia(q: string) {
  const [m, setM] = React.useState(() => typeof window !== "undefined" && window.matchMedia(q).matches)
  React.useEffect(() => {
    const mq = window.matchMedia(q)
    const on = () => setM(mq.matches)
    mq.addEventListener("change", on)
    return () => mq.removeEventListener("change", on)
  }, [q])
  return m
}
