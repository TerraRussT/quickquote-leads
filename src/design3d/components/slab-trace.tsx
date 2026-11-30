/**
 * TRACING THE SLAB ON THE CUSTOMER'S PHOTO (On your home)
 * Existing slab: four taps, starting at a house corner and going along the house
 * first. With its tape sizes (set on the Plan) it gives the ground's perspective
 * (lib/homography). New slab: then a true rectangle on the ground, square to the
 * house: tap two opposite corners; drag a corner and it stays square.
 * Once traced, the outline sits under the 3D room as a guide for lining it up.
 */
import * as React from "react"
import { Check, RotateCcw } from "lucide-react"
import { useApp } from "@/design3d/store/app"
import { usePhoto, type Pt, type SlabKind } from "@/design3d/store/photo"
import { Glass, Segmented } from "@/design3d/components/ui"
import { apply, groundFrom } from "@/design3d/lib/homography"

export const SLAB_COL: Record<SlabKind, string> = { existing: "#c21e87", new: "#f89b37" }
const NAME: Record<SlabKind, string> = { existing: "Existing slab", new: "New slab" }

/** Shared geometry: what's drawn for each slab, in photo pixels. */
function useSlabs() {
  const s = useApp()
  const ph = usePhoto()
  const ex = ph.slabs.existing
  const ground = ex.length === 4 ? groundFrom(ex, s.site.patioW, s.site.patioD) : null
  const rect = ph.newRect
  const rectPts = (r: NonNullable<typeof rect>): Pt[] => ([[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1]] as Pt[]).map((p) => apply(ground!.toPhoto, p))
  const slabs: Record<SlabKind, Pt[]> = {
    existing: ex,
    new: ground ? (rect ? rectPts(rect) : ph.newAnchor ? [apply(ground.toPhoto, ph.newAnchor)] : []) : ph.slabs.new,
  }
  return { s, ph, ground, rect, slabs }
}

export function SlabSvg({ editing }: { editing: boolean }) {
  const { s, ph, ground, rect, slabs } = useSlabs()
  const svg = React.useRef<SVGSVGElement>(null)
  const drag = React.useRef<null | { k: SlabKind; i: number }>(null)
  const cur = slabs[ph.tool]
  const snap = (v: number) => Math.round(v * 2) / 2
  const toPhoto = (e: React.PointerEvent | React.MouseEvent): Pt => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse())
    return [Math.max(0, Math.min(ph.w, p.x)), Math.max(0, Math.min(ph.h, p.y))]
  }
  const groundAt = (p: Pt): [number, number] => {
    const g = apply(ground!.toGround, p)
    return [snap(g[0]), snap(g[1])]
  }
  const placeRect = (a: [number, number], b: [number, number]) => {
    const r = { x0: Math.min(a[0], b[0]), z0: Math.min(a[1], b[1]), x1: Math.max(a[0], b[0]), z1: Math.max(a[1], b[1]) }
    if (r.x1 - r.x0 < 1) r.x1 = r.x0 + 1
    if (r.z1 - r.z0 < 1) r.z1 = r.z0 + 1
    ph.setNewRect(r)
    s.setSite({ newW: r.x1 - r.x0, newD: r.z1 - r.z0 })
  }
  const tap = (p: Pt) => {
    if (ph.tool === "new" && ground) {
      if (rect) return
      if (!ph.newAnchor) return ph.setNewAnchor(groundAt(p))
      placeRect(ph.newAnchor, groundAt(p))
      ph.setNewAnchor(null)
      return
    }
    if (cur.length < 4) ph.addPoint(p)
  }
  const r = Math.max(ph.w, ph.h) / 160
  const fs = Math.max(ph.w, ph.h) / 80
  return (
    <svg
      ref={svg}
      viewBox={`0 0 ${ph.w} ${ph.h}`}
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 size-full touch-none"
      style={{ zIndex: editing ? 6 : undefined, pointerEvents: editing ? "auto" : "none", cursor: editing && cur.length < 4 ? "crosshair" : undefined, fontFamily: "inherit" }}
      onClick={(e) => editing && tap(toPhoto(e))}
      onPointerMove={(e) => {
        const d = drag.current
        if (!d) return
        if (d.k === "new" && ground && rect) {
          // a rectangle stays a rectangle: the opposite corner stays put
          const c = [[rect.x0, rect.z0], [rect.x1, rect.z0], [rect.x1, rect.z1], [rect.x0, rect.z1]][(d.i + 2) % 4] as [number, number]
          const g = groundAt(toPhoto(e))
          placeRect(c, g)
          const xs = g[0] >= c[0], zs = g[1] >= c[1]
          drag.current = { k: "new", i: zs ? (xs ? 2 : 3) : xs ? 1 : 0 }
        } else ph.movePoint(d.k, d.i, toPhoto(e))
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
    >
      {editing && <rect x={0} y={0} width={ph.w} height={ph.h} fill="rgba(6,7,18,.12)" />}
      {(["existing", "new"] as const).map((k) => {
        const pts = slabs[k]
        if (!pts.length) return null
        const c = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0])
        const W = k === "existing" ? s.site.patioW : s.site.newW
        const Dp = k === "existing" ? s.site.patioD : s.site.newD
        const text = `${NAME[k]}${W > 0 ? ` ${W}′ × ${Dp}′` : ""}`
        return (
          <g key={k} opacity={editing ? 1 : 0.85}>
            {pts.length >= 2 && (
              <polygon
                points={pts.map((p) => p.join(",")).join(" ")}
                fill={pts.length === 4 ? (k === "existing" ? "rgba(194,30,135,.10)" : "rgba(248,155,55,.18)") : "none"}
                stroke={SLAB_COL[k]}
                strokeWidth={r * 0.45}
                strokeDasharray={`${r * 1.3} ${r}`}
                strokeLinejoin="round"
              />
            )}
            {pts.length === 4 && editing && (
              <g pointerEvents="none">
                <rect x={c[0] - fs * text.length * 0.29} y={c[1] - fs * 1.1} width={fs * text.length * 0.58} height={fs * 2.2} rx={fs * 1.1} fill={SLAB_COL[k]} />
                <text x={c[0]} y={c[1] + fs * 0.38} fontSize={fs} fontWeight={600} textAnchor="middle" fill={k === "existing" ? "#fff" : "#060712"}>
                  {text}
                </text>
              </g>
            )}
            {editing &&
              pts.map((p, i) => (
                <g
                  key={i}
                  className={ph.tool === k ? "cursor-grab" : "pointer-events-none"}
                  onClick={(e) => e.stopPropagation()}
                  onPointerDown={(e) => {
                    e.stopPropagation()
                    ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
                    drag.current = { k, i }
                  }}
                >
                  <circle cx={p[0]} cy={p[1]} r={r * 2.6} fill="transparent" />
                  <circle cx={p[0]} cy={p[1]} r={r} fill="#fff" stroke={SLAB_COL[k]} strokeWidth={r * 0.45} />
                </g>
              ))}
          </g>
        )
      })}
    </svg>
  )
}

/** Controls while tracing: which slab, what to do next, clear, done. */
export function SlabTools({ onDone, style }: { onDone: () => void; style?: React.CSSProperties }) {
  const { s, ph, ground, rect, slabs } = useSlabs()
  const cur = slabs[ph.tool]
  const hint =
    ph.tool === "new" && ground
      ? rect
        ? "Drag a corner to resize; it stays square to the house"
        : ph.newAnchor
          ? "Tap the opposite corner"
          : "Tap one corner of the new slab"
      : ph.tool === "new" && cur.length < 4
        ? "Trace the existing slab first so the new one can be squared up"
        : cur.length < 4
          ? cur.length === 0
            ? "Tap a corner where the slab meets the house, then go along the house first"
            : `Tap corner ${cur.length + 1} of 4`
          : "Drag the corners to adjust"
  return (
    <div className="absolute z-10 flex flex-col items-start gap-2" style={style}>
      <Glass className="flex items-center gap-2.5 px-4 py-2.5 text-sm font-medium">
        <span className="size-2 animate-pulse rounded-full" style={{ background: SLAB_COL[ph.tool] }} />
        {hint}
        <span className="text-muted-foreground">· sizes from the tape: {s.site.patioW}′ × {s.site.patioD}′</span>
      </Glass>
      <Glass data-help="slab-tool" className="flex items-center gap-1 p-1">
        <Segmented
          value={ph.tool}
          onChange={ph.setTool}
          className="bg-transparent"
          options={(["existing", "new"] as const).map((k) => ({
            id: k,
            label: (
              <span className="flex items-center gap-2">
                <i className="size-2.5 rounded-full" style={{ background: SLAB_COL[k] }} />
                {NAME[k]}
              </span>
            ),
          }))}
        />
        <button title="Clear this slab and start again" onClick={() => ph.clear(ph.tool)} className="grid size-10 place-items-center rounded-lg hover:bg-black/5">
          <RotateCcw className="size-4" />
        </button>
        <button onClick={onDone} className="flex h-10 items-center gap-1.5 rounded-lg bg-foreground px-3.5 text-sm font-semibold text-background">
          <Check className="size-4" /> Done
        </button>
      </Glass>
    </div>
  )
}
