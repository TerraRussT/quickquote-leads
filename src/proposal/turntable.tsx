/**
 * PHOTO TURNTABLE
 * ---------------
 * Plays the Blender turntable frames for the chosen option
 * (render/render_turntables.py → /configurator/turntables/<style>-<walls>-<roof>/).
 * Drag with any mouse button or a finger to turn it; it sways slowly on its
 * own until touched. Frames are recoloured live to the frame colour using the
 * same light/dark render + mask method as the photo renders.
 * Falls back to the photo hero when an option has no turntable yet.
 */
import * as React from "react"
import { Loader2, Move3d } from "lucide-react"
import { frameHex, type Design } from "@/configurator/design"
import { Hero } from "@/configurator/hero"
import { cn } from "@/lib/utils"

type Meta = { frames: number; w: number; h: number }
let manifest: Promise<Record<string, Meta>> | null = null
const getManifest = () =>
  (manifest ??= fetch("/configurator/turntables/manifest.json")
    .then((r): Promise<Record<string, Meta>> => (r.ok ? r.json() : Promise.resolve({})))
    .catch((): Record<string, Meta> => ({})))

const load = (src: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image()
    i.decoding = "async"
    i.onload = () => res(i)
    i.onerror = rej
    i.src = src
  })

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.substr(i, 2), 16))
const isDark = (hex: string) => {
  const [r, g, b] = rgb(hex)
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 < 0.4
}

/** Multiply the frame colour through the mask, like the photo hero does. */
function compose(base: HTMLImageElement, mask: HTMLImageElement, hex: string, dark: boolean) {
  const w = base.naturalWidth, h = base.naturalHeight
  const out = document.createElement("canvas")
  out.width = w; out.height = h
  const o = out.getContext("2d")!
  o.drawImage(base, 0, 0)
  const t = document.createElement("canvas")
  t.width = w; t.height = h
  const g = t.getContext("2d", { willReadFrequently: true })!
  g.drawImage(mask, 0, 0, w, h)
  const px = g.getImageData(0, 0, w, h)
  const d = px.data
  const k = 255 / (dark ? 80 : 243)
  const [r, gg, b] = rgb(hex).map((v) => Math.min(255, v * k))
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i]
    d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = a
  }
  g.putImageData(px, 0, 0)
  // where the mask is off, multiply by white (no change)
  const m = document.createElement("canvas")
  m.width = w; m.height = h
  const mc = m.getContext("2d")!
  mc.fillStyle = "#fff"; mc.fillRect(0, 0, w, h); mc.drawImage(t, 0, 0)
  o.globalCompositeOperation = "multiply"
  o.drawImage(m, 0, 0)
  return out
}

export function Turntable({ design, className }: { design: Design; className?: string }) {
  const key = `${design.styleId}-${design.wallSystem}-${design.roof}`
  const hex = frameHex(design.frame)
  const [meta, setMeta] = React.useState<Meta | null | undefined>(undefined)
  const [frames, setFrames] = React.useState<HTMLCanvasElement[]>([])
  const [progress, setProgress] = React.useState(0)
  const [idx, setIdx] = React.useState(0)
  const canvas = React.useRef<HTMLCanvasElement>(null)
  const drag = React.useRef<{ x: number; i: number } | null>(null)
  const idle = React.useRef(0)
  const [touched, setTouched] = React.useState(false)

  React.useEffect(() => {
    let live = true
    setFrames([]); setProgress(0)
    getManifest().then((m) => live && setMeta(m[key] ?? null))
    return () => { live = false }
  }, [key])

  // load and colour every frame (middle first so something shows quickly)
  React.useEffect(() => {
    if (!meta) return
    let live = true
    const dark = isDark(hex)
    const N = meta.frames
    const order = Array.from({ length: N }, (_, i) => i).sort((a, b) => Math.abs(a - N / 2) - Math.abs(b - N / 2))
    const got: HTMLCanvasElement[] = new Array(N)
    let done = 0
    setIdx(Math.floor(N / 2))
    ;(async () => {
      for (const i of order) {
        const n = String(i).padStart(2, "0")
        try {
          const [b, mk] = await Promise.all([load(`/configurator/turntables/${key}/${dark ? "d" : "f"}${n}.webp`), load(`/configurator/turntables/${key}/m${n}.png`)])
          if (!live) return
          got[i] = compose(b, mk, hex, dark)
        } catch { /* missing frame: skip */ }
        done++
        setProgress(done / N)
        if (done === 1 || done === N || done % 6 === 0) setFrames([...got])
      }
    })()
    return () => { live = false }
  }, [meta, key, hex])

  // draw
  React.useEffect(() => {
    const c = canvas.current, f = frames[idx] ?? frames.find(Boolean)
    if (!c || !f) return
    if (c.width !== f.width) { c.width = f.width; c.height = f.height }
    c.getContext("2d")!.drawImage(f, 0, 0)
  }, [frames, idx])

  // gentle sway until the customer takes over
  React.useEffect(() => {
    if (!meta || touched || navigator.webdriver) return
    let raf = 0, t0 = performance.now()
    const N = meta.frames
    const tick = (t: number) => {
      if (performance.now() - idle.current > 4000) {
        const s = (Math.sin((t - t0) / 3200) + 1) / 2
        setIdx(Math.round(s * (N - 1)))
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [meta, touched])

  if (meta === null) return <Hero design={design} className={cn("rounded-none", className)} />

  const N = meta?.frames ?? 1
  const onDown = (e: React.PointerEvent) => {
    e.preventDefault()
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, i: idx }
    setTouched(true)
  }
  const onMove = (e: React.PointerEvent) => {
    if (!drag.current) return
    const w = (e.currentTarget as HTMLElement).clientWidth
    const step = w / (N * 1.1)
    const i = Math.max(0, Math.min(N - 1, Math.round(drag.current.i - (e.clientX - drag.current.x) / step)))
    setIdx(i)
  }
  const onUp = () => {
    drag.current = null
    idle.current = performance.now()
    window.setTimeout(() => setTouched(false), 5000)
  }

  return (
    <div
      className={cn("relative touch-none select-none", frames.length ? "cursor-grab active:cursor-grabbing" : "", className)}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") { setTouched(true); setIdx((i) => Math.max(0, i - 1)) }
        if (e.key === "ArrowRight") { setTouched(true); setIdx((i) => Math.min(N - 1, i + 1)) }
      }}
      tabIndex={0}
      role="img"
      aria-label="Your sunroom. Drag or use the arrow keys to turn it."
    >
      <canvas ref={canvas} className="size-full object-cover" />
      {!frames.some(Boolean) && (
        <div className="absolute inset-0 grid place-items-center bg-muted">
          <span className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Loading your sunroom
          </span>
        </div>
      )}
      {progress > 0 && progress < 1 && (
        <span className="absolute inset-x-0 bottom-0 h-0.5 bg-black/10">
          <span className="block h-full bg-foreground/60 transition-[width]" style={{ width: `${progress * 100}%` }} />
        </span>
      )}
      <span className="pointer-events-none absolute right-3 bottom-3 flex items-center gap-1.5 rounded-lg bg-black/55 px-3 py-1.5 text-xs text-white backdrop-blur">
        <Move3d className="size-3.5" /> Drag to turn
      </span>
    </div>
  )
}
