import * as React from "react"
import { HOUSES, render as drawScene } from "@/configurator/scene"
import { frameHex, type Design } from "@/configurator/design"
import { cn } from "@/lib/utils"

/**
 * The picture. When a photo render exists for this exact option (made by
 * render/render_fourseasons.py and listed in /configurator/renders/manifest.json)
 * it is shown, with the frame colour applied live through its mask. Otherwise
 * the drawn, camera-matched version stands in. Same approach as WebWright.
 */
type RenderEntry = { x: number; y: number; w: number; h: number; img: string; dark?: string; mask: string }
type Manifest = Record<string, RenderEntry>
let manifestPromise: Promise<Manifest> | null = null
const loadManifest = (): Promise<Manifest> =>
  (manifestPromise ??= fetch("/configurator/renders/manifest.json")
    .then((r): Promise<Manifest> => (r.ok ? r.json() : Promise.resolve({})))
    .catch((): Manifest => ({})))

const imageCache = new Map<string, Promise<HTMLImageElement | null>>()
function loadImage(src: string) {
  if (!imageCache.has(src)) {
    imageCache.set(
      src,
      new Promise((res) => {
        const i = new Image()
        i.onload = () => res(i)
        i.onerror = () => res(null)
        i.src = src
      }),
    )
  }
  return imageCache.get(src)!
}

export const renderKey = (d: Design) => [d.house, d.styleId, d.wallSystem, d.roof].join("-")

/**
 * Each option is rendered twice: light frames (sRGB 243) and dark frames
 * (sRGB 80, render/fourseasons.py DARK_ALBEDO). Light colours are tinted down
 * from the light render; dark colours from the dark one, so they keep their
 * highlights instead of turning into a flat silhouette.
 */
const LIGHT_BASE = 243
const DARK_BASE = 80
const rgbOf = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.substr(i, 2), 16))
const isDark = (hex: string) => {
  const [r, g, b] = rgbOf(hex)
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 < 0.4
}
const tintFor = (hex: string, base: number) => `rgb(${rgbOf(hex).map((v) => Math.min(255, Math.round((255 * v) / base))).join(",")})`

function compose(canvas: HTMLCanvasElement, photo: HTMLImageElement, beauty: HTMLImageElement, mask: HTMLImageElement, r: RenderEntry, view: number[], frame: string, base: number) {
  const w = beauty.naturalWidth
  const h = beauty.naturalHeight
  const a = document.createElement("canvas")
  const b = document.createElement("canvas")
  a.width = b.width = w
  a.height = b.height = h
  const ac = a.getContext("2d")!
  const bc = b.getContext("2d")!
  ac.drawImage(beauty, 0, 0)
  // frame mask is the top half of the mask atlas: multiply the frame colour through it
  bc.fillStyle = tintFor(frame, base)
  bc.fillRect(0, 0, w, h)
  bc.globalCompositeOperation = "destination-in"
  bc.drawImage(mask, 0, 0, w, h, 0, 0, w, h)
  ac.globalCompositeOperation = "multiply"
  ac.drawImage(b, 0, 0)
  canvas.width = view[2]
  canvas.height = view[3]
  const ctx = canvas.getContext("2d")!
  ctx.drawImage(photo, -view[0], -view[1])
  ctx.drawImage(a, r.x - view[0], r.y - view[1])
}

export function Hero({ design, className }: { design: Design; className?: string }) {
  const svgRef = React.useRef<SVGSVGElement>(null)
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const [mode, setMode] = React.useState<"drawn" | "photo">("drawn")
  const house = HOUSES[design.house] ?? HOUSES.colonial
  const key = renderKey(design)
  const frame = frameHex(design.frame)

  React.useEffect(() => {
    let live = true
    const drawn = () => {
      if (!svgRef.current) return
      drawScene(svgRef.current, { house: design.house, style: design.styleId, walls: design.wallSystem, roof: design.roof, frame })
      setMode("drawn")
    }
    drawn() // instant, then upgrade to the photo render if one exists
    loadManifest().then((m) => {
      const r = m[key]
      if (!r || !live) return
      const dark = isDark(frame) && r.dark
      const img = dark ? r.dark! : r.img
      Promise.all([loadImage(house.img), loadImage(`/configurator/renders/${img}`), loadImage(`/configurator/renders/${r.mask}`)]).then(([photo, beauty, mask]) => {
        if (!live || !photo || !beauty || !mask || !canvasRef.current) return
        compose(canvasRef.current, photo, beauty, mask, r, house.view, frame, dark ? DARK_BASE : LIGHT_BASE)
        setMode("photo")
      })
    })
    return () => {
      live = false
    }
  }, [key, frame, design.house, design.styleId, design.wallSystem, design.roof, house])

  return (
    <div className={cn("relative overflow-hidden rounded-2xl bg-muted", className)}>
      <svg ref={svgRef} role="img" aria-label="Your sunroom on the house" className={cn("absolute inset-0 size-full transition-opacity duration-300", mode === "photo" && "opacity-0")} />
      <canvas ref={canvasRef} aria-hidden className={cn("absolute inset-0 size-full object-cover transition-opacity duration-300", mode === "photo" ? "opacity-100" : "opacity-0")} />
    </div>
  )
}

/** Plan view drawn to the buyer's real size (the picture is a generic size). */
export function PlanView({ design }: { design: Design }) {
  const scale = Math.min(156 / 24, 92 / 16)
  const w = design.width * scale
  const d = design.projection * scale
  const cx = 110
  const y0 = 34
  const x0 = cx - w / 2
  const x1 = cx + w / 2
  const y1 = y0 + d
  const cant = design.styleId === "victorian" ? Math.min(w * 0.28, d * 0.45) : 0
  const pts = (cant ? [[x0, y0], [x0, y1 - cant], [x0 + cant, y1], [x1 - cant, y1], [x1, y1 - cant], [x1, y0]] : [[x0, y0], [x0, y1], [x1, y1], [x1, y0]])
    .map((p) => p.join(","))
    .join(" ")
  const solid = design.wallSystem === "solidsides"
  return (
    <svg viewBox="0 0 220 150" className="h-full w-full" role="img" aria-label={`Plan, ${design.width} by ${design.projection} feet`}>
      <rect x="10" y="14" width="200" height="12" rx="2" fill="var(--border)" />
      <text x="110" y="10" textAnchor="middle" fontSize="7" fill="var(--muted-foreground)">House</text>
      <polygon points={pts} fill="var(--glass)" stroke="var(--foreground)" strokeWidth="1.2" strokeLinejoin="round" />
      {solid && (
        <>
          <line x1={x0} y1={y0} x2={x0} y2={cant ? y1 - cant : y1} stroke="var(--foreground)" strokeWidth="3.5" />
          <line x1={x1} y1={y0} x2={x1} y2={cant ? y1 - cant : y1} stroke="var(--foreground)" strokeWidth="3.5" />
        </>
      )}
      <line x1={x0} y1={y1 + 8} x2={x1} y2={y1 + 8} stroke="var(--muted-foreground)" strokeWidth=".8" />
      <text x={cx} y={y1 + 18} textAnchor="middle" fontSize="8.5" fill="var(--muted-foreground)">{design.width} ft</text>
      <line x1={x1 + 8} y1={y0} x2={x1 + 8} y2={y1} stroke="var(--muted-foreground)" strokeWidth=".8" />
      <text x={x1 + 11} y={(y0 + y1) / 2 + 3} fontSize="8.5" fill="var(--muted-foreground)">{design.projection} ft</text>
    </svg>
  )
}
