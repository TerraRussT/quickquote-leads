/**
 * SCREEN 3: PLAN AND SIZE
 * Drag the room to size on a plan of the patio. The live 3D (drawn by <Viewer>
 * in App, in the box on the right) and the price follow as you drag.
 */
import * as React from "react"
import { Check, MessageSquarePlus, Minus, Plus, Trash2, TriangleAlert, X as Close } from "lucide-react"
import { useApp, activeDesign } from "@/design3d/store/app"
import { delta, price, unitsFor, wallsFor, type Design, type PlanNote } from "@/design3d/lib/design"
import { DoorSymbol } from "@/design3d/components/door-symbol"
import { DOORS, fmtFtIn } from "@/design3d/lib/walls"
import { sizeLimits } from "@/data/catalogue"
import { planOutline, wallSegments } from "@/design3d/scene/shape"
import { FT, HOUSE, PATIO, fitsPatio, maxOffset } from "@/design3d/lib/site"
import { money } from "@/lib/format"
import { Delta, Eyebrow, Segmented, keyColour } from "@/design3d/components/ui"
import { TopBar } from "@/design3d/components/top-bar"
import { FurnSymbol, FurnishToolbar, useFurnish } from "@/design3d/components/furniture-plan"
import { clampInto, furnitureFor, newPiece, type Furn } from "@/design3d/lib/furniture"
import { Ruler as RulerIcon, Sofa } from "lucide-react"
import { DOOR_NAMES, SiteToolbar, useSiteEdit } from "@/design3d/components/site-plan"

export const PLAN_INSET = { top: 104, right: 20, width: 420, height: 280 }

export function PlanScreen() {
  const s = useApp()
  const d = activeDesign(s)
  const fits = fitsPatio(d.width, d.projection, d.offset ?? 0)
  const [hint, setHint] = React.useState<string | null>(null)
  const arrange = useFurnish((f) => f.arrange)
  const siteOn = useSiteEdit((x) => x.on)
  // leaving the plan finishes arranging and site set-up
  React.useEffect(
    () => () => {
      useFurnish.getState().setArrange(false)
      useSiteEdit.getState().setOn(false)
    },
    [],
  )
  const set = (patch: Partial<Design>) => s.update(patch)
  const Stepper = ({ label, sub, k, min, max }: { label: string; sub: string; k: "width" | "projection"; min: number; max: number }) => (
    <div className="flex items-center justify-between">
      <div>
        <p className="text-[15px] font-semibold">{label}</p>
        <p className="text-[13px] text-muted-foreground">{sub}</p>
      </div>
      <div className="flex items-center gap-1.5">
        <button className="grid size-11 place-items-center rounded-xl bg-secondary disabled:opacity-30" disabled={d[k] <= min} onClick={() => set({ [k]: d[k] - 2 })}>
          <Minus className="size-4" />
        </button>
        <span className="w-16 text-center text-lg font-bold tabular-nums">{d[k]}′ 0″</span>
        <button className="grid size-11 place-items-center rounded-xl bg-secondary disabled:opacity-30" disabled={d[k] >= max} onClick={() => set({ [k]: d[k] + 2 })}>
          <Plus className="size-4" />
        </button>
      </div>
    </div>
  )
  return (
    <div className="absolute inset-0 bg-background">
      <TopBar />
      <div className="absolute top-[104px] bottom-5 left-5 rounded-2xl border bg-card" style={{ right: PLAN_INSET.width + PLAN_INSET.right + 20 }}>
        <PlanDrawing d={d} onChange={set} patio={[s.site.patioW, s.site.patioD]} fresh={[s.site.newW, s.site.newD]} onSnap={setHint} />
        <div data-help="plan-fit" className={`absolute top-4 left-4 flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ${fits ? "bg-[#e5f1e8] text-success" : "bg-[#fdf0e1] text-warning"}`}>
          {fits ? <Check className="size-4" /> : <TriangleAlert className="size-4" />}
          {fits ? "Fits the existing slab" : "Runs past the existing slab: new slab included in the price"}
        </div>
        {hint && <div className="absolute top-4 right-4 rounded-full bg-foreground px-4 py-2 text-sm font-semibold text-background">{hint}</div>}
        <p className={`absolute right-4 ${siteOn || arrange ? "top-5" : "bottom-5"} text-xs text-muted-foreground`}>{siteOn ? "Drag the slab and the house door to where they really are" : arrange ? "Drag a piece to move it · tap it to turn, copy or remove" : "Drag the room to slide it · handles resize"}</p>
      </div>
      {/* the 3D sits here (positioned by App) */}
      <div className="absolute flex flex-col gap-4" style={{ top: PLAN_INSET.top + PLAN_INSET.height + 16, right: PLAN_INSET.right, width: PLAN_INSET.width, bottom: 20 }}>
        <div className="flex flex-1 flex-col gap-4 rounded-2xl border bg-card p-5">
          <Eyebrow color={keyColour.room}>Size</Eyebrow>
          <Stepper label="Width" sub="Across the house" k="width" min={sizeLimits.width.min} max={sizeLimits.width.max} />
          <Stepper label="Projection" sub="Out from the house" k="projection" min={sizeLimits.projection.min} max={sizeLimits.projection.max} />
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[15px] font-semibold">Position</p>
              <p className="text-[13px] text-muted-foreground">Drag the room on the plan</p>
            </div>
            <div data-help="plan-position" className="flex flex-wrap justify-end gap-1">
              {snapTargets(d).map((t) => (
                <button key={t.name} onClick={() => { set({ offset: t.offset }); setHint(t.name) }} className={`h-9 rounded-lg px-2.5 text-[13px] font-medium ${Math.abs((d.offset ?? 0) - t.offset) < 0.01 ? "bg-foreground text-background" : "bg-secondary"}`}>
                  {t.short}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[15px] font-semibold">Style</p>
              <p className="text-[13px] text-muted-foreground">Changes the outline</p>
            </div>
            <Segmented value={d.styleId} onChange={(v) => set({ styleId: v })} options={[{ id: "studio", label: "Studio" }, { id: "cathedral", label: "Cathedral" }, { id: "victorian", label: "Victorian" }]} />
          </div>
          <div className="mt-auto grid gap-1.5 border-t pt-4 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Floor area</span>
              <b>{d.width * d.projection} sq ft</b>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{d.width < sizeLimits.width.max ? "Make it 2 ft wider" : "Width"}</span>
              {d.width < sizeLimits.width.max ? <Delta n={delta(d, "width", d.width + 2)} /> : <span>At the {sizeLimits.width.max}′ maximum</span>}
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Today's price</span>
              <b>{money(price(d).total)}</b>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Places worth lining the room up with (room centre, feet along the house). */
function snapTargets(d: Design) {
  const hw = (d.width * FT) / 2
  const lim = maxOffset(d.width)
  const c = (m: number) => Math.max(-lim, Math.min(lim, m / FT))
  return [
    { name: "Centred on the patio door", short: "Patio door", offset: c(HOUSE.door.x) },
    { name: "Lined up with the slab's left edge", short: "Slab left", offset: c(PATIO.x0 + hw) },
    { name: "Lined up with the slab's right edge", short: "Slab right", offset: c(PATIO.x1 - hw) },
    { name: "Centred on the house", short: "House centre", offset: 0 },
  ]
}

function PlanDrawing({ d, onChange, patio, fresh, onSnap }: { d: Design; onChange: (p: Partial<Design>) => void; patio: [number, number]; fresh: [number, number]; onSnap: (s: string | null) => void }) {
  const svg = React.useRef<SVGSVGElement>(null)
  const [drag, setDrag] = React.useState<null | "w" | "p" | "move">(null)
  const grab = React.useRef(0)
  const X = (d.offset ?? 0) * FT
  // notes: "adding" waits for a tap on what the note points at
  const notes = d.notes ?? []
  const [adding, setAdding] = React.useState(false)
  const [sel, setSel] = React.useState<string | null>(null)
  const noteDrag = React.useRef<{ id: string; part: "at" | "tip"; dx: number; dy: number } | null>(null)
  const selNote = notes.find((n) => n.id === sel) ?? null
  const setNotes = (ns: PlanNote[]) => onChange({ notes: ns })
  const patchNote = (id: string, p: Partial<PlanNote>) => setNotes(notes.map((n) => (n.id === id ? { ...n, ...p } : n)))
  const out = planOutline(d)
  const W = d.width * FT, P = d.projection * FT
  // furniture: arranged by dragging while "arrange" is on; the 3D updates when a piece is let go
  const fs = useFurnish()
  const siteEdit = useSiteEdit()
  const app = useApp()
  const siteDrag = React.useRef<{ kind: "slab" | "door"; dx: number } | null>(null)
  const items = furnitureFor(d)
  const [live, setLive] = React.useState<{ id: string; x: number; z: number } | null>(null)
  const furnDrag = React.useRef<{ id: string; dx: number; dz: number } | null>(null)
  const shown = items.map((f) => (live && live.id === f.id ? { ...f, x: live.x, z: live.z } : f))
  const selF = shown.find((f) => f.id === fs.sel) ?? null
  const setItems = (list: Furn[]) => onChange({ furniture: list })
  const patchF = (id: string, p: Partial<Furn>) => setItems(items.map((f) => (f.id === id ? clampInto({ ...f, ...p }, W, P) : f)))
  // metres → svg units: x right, y = out from the house (down)
  const full = { x: -7.6, y: -1.6, w: 16.2, h: 8.6 }
  // arranging furniture: zoom in on the room so pieces are big enough to grab
  const vb = fs.arrange ? { x: X - W / 2 - 1.2, y: -0.9, w: W + 2.4, h: P + 3.4 } : full
  const pt = (x: number, z: number) => `${x},${-z}`

  const toPlan = (e: React.PointerEvent) => {
    const m = svg.current!.getScreenCTM()!.inverse()
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m)
    return { x: p.x, z: -p.y }
  }
  const snap = (ft: number, lim: { min: number; max: number }) => Math.max(lim.min, Math.min(lim.max, Math.round(ft / 2) * 2))
  const move = (e: React.PointerEvent) => {
    const sd = siteDrag.current
    if (sd) {
      const q = toPlan(e)
      const ft = Math.round(((q.x - sd.dx) / FT) * 2) / 2
      if (sd.kind === "slab") app.setSite({ patioX: ft })
      else {
        const lim = HOUSE.halfWidth / FT - app.site.doorW / 2
        app.setSite({ doorX: Math.max(-lim, Math.min(lim, ft)) })
      }
      return
    }
    const fd = furnDrag.current
    if (fd) {
      const q = toPlan(e)
      const f = items.find((i) => i.id === fd.id)
      if (f) {
        const c = clampInto({ ...f, x: q.x - X - fd.dx, z: q.z - fd.dz }, W, P)
        setLive({ id: f.id, x: c.x, z: c.z })
      }
      return
    }
    const nd = noteDrag.current
    if (nd) {
      const q = toPlan(e)
      patchNote(nd.id, { [nd.part]: [q.x - nd.dx, -q.z - nd.dy] as [number, number] })
      return
    }
    if (!drag) return
    const p = toPlan(e)
    if (drag === "move") {
      // slide along the house; snap to the patio door, slab edges and house centre
      const lim = maxOffset(d.width)
      let off = Math.round(((p.x - grab.current) / FT) * 2) / 2
      let hit: string | null = null
      for (const t of snapTargets(d)) if (Math.abs(off - t.offset) < 0.9) { off = t.offset; hit = t.name; break }
      off = Math.max(-lim, Math.min(lim, off))
      onSnap(hit)
      if (off !== (d.offset ?? 0)) onChange({ offset: off })
    } else if (drag === "w") {
      const w = snap((Math.abs(p.x - X) * 2) / FT, sizeLimits.width)
      if (w !== d.width) onChange({ width: w, offset: Math.max(-maxOffset(w), Math.min(maxOffset(w), d.offset ?? 0)) })
    } else {
      const pr = snap(-p.z / FT, sizeLimits.projection)
      if (pr !== d.projection) onChange({ projection: pr })
    }
  }
  const handle = (kind: "w" | "p", x: number, z: number) => (
    <g
      onPointerDown={(e) => {
        ;(e.target as Element).setPointerCapture(e.pointerId)
        setDrag(kind)
      }}
      className="cursor-grab"
    >
      <circle cx={x} cy={-z} r={0.42} fill="transparent" />
      <circle cx={x} cy={-z} r={0.24} fill="#fff" stroke="#060712" strokeWidth={0.06} />
      {kind === "w" ? <path d={`M${x - 0.12} ${-z}h0.24M${x - 0.12} ${-z}l0.07 -0.07M${x - 0.12} ${-z}l0.07 0.07M${x + 0.12} ${-z}l-0.07 -0.07M${x + 0.12} ${-z}l-0.07 0.07`} stroke="#060712" strokeWidth={0.04} fill="none" /> : <path d={`M${x} ${-z - 0.12}v0.24M${x} ${-z - 0.12}l-0.07 0.07M${x} ${-z - 0.12}l0.07 0.07M${x} ${-z + 0.12}l-0.07 -0.07M${x} ${-z + 0.12}l0.07 -0.07`} stroke="#060712" strokeWidth={0.04} fill="none" />}
    </g>
  )
  const dimLabel = (x: number, y: number, text: string) => (
    <g pointerEvents="none">
      <rect x={x - 0.62} y={y - 0.24} width={1.24} height={0.48} rx={0.24} fill="#060712" />
      <text x={x} y={y + 0.1} fill="#fff" fontSize={0.28} fontWeight={600} textAnchor="middle">
        {text}
      </text>
    </g>
  )

  return (
    <>
    <svg
      ref={svg}
      viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
      className={`size-full touch-none select-none ${adding ? "cursor-crosshair" : ""}`}
      onPointerMove={move}
      onPointerUp={() => {
        siteDrag.current = null
        if (furnDrag.current && live) patchF(live.id, { x: live.x, z: live.z })
        furnDrag.current = null
        setLive(null)
        noteDrag.current = null
        setDrag(null)
        setTimeout(() => onSnap(null), 1500)
      }}
      onPointerCancel={() => {
        furnDrag.current = null
        setLive(null)
        noteDrag.current = null
        setDrag(null)
      }}
      onPointerDownCapture={(e) => {
        // adding a note: the first tap anywhere is what the arrow points at
        if (!adding) return
        e.stopPropagation()
        e.preventDefault()
        const q = toPlan(e)
        const tip: [number, number] = [q.x, -q.z]
        const at: [number, number] = [q.x + (q.x > 2 ? -1.6 : 1.6), -q.z + (-q.z > 4 ? -1.2 : 1.2)]
        const n: PlanNote = { id: Math.random().toString(36).slice(2, 8), tip, at, text: "" }
        setNotes([...notes, n])
        setSel(n.id)
        setAdding(false)
      }}
      style={{ fontFamily: "inherit" }}
    >
      <defs>
        <pattern id="grid" width={0.6096} height={0.6096} patternUnits="userSpaceOnUse">
          <path d="M0.6096 0H0V0.6096" fill="none" stroke="#eef0ee" strokeWidth={0.02} />
        </pattern>
        <pattern id="hatch" width={0.18} height={0.18} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1={0} y1={0} x2={0} y2={0.18} stroke="#c9cbc6" strokeWidth={0.05} />
        </pattern>
      </defs>
      <rect x={vb.x} y={vb.y} width={vb.w} height={vb.h} fill="url(#grid)" onPointerDown={() => setSel(null)} />
      {/* house */}
      <rect x={-HOUSE.halfWidth} y={-1.1} width={HOUSE.halfWidth * 2} height={1.1} fill="url(#hatch)" stroke="#060712" strokeWidth={0.05} />
      <text x={-HOUSE.halfWidth + 0.15} y={-1.25} fontSize={0.24} fill="#5b636e" fontWeight={600} letterSpacing={0.03}>
        HOUSE
      </text>
      <DoorSymbol type={HOUSE.door.type} p0={[HOUSE.door.x - HOUSE.door.w / 2, -0.03]} p1={[HOUSE.door.x + HOUSE.door.w / 2, -0.03]} outward={[0, -1]} label={`House · ${DOOR_NAMES[HOUSE.door.type]}`} />
      {siteEdit.on && (
        <rect
          data-help="site-door-drag"
          x={HOUSE.door.x - HOUSE.door.w / 2 - 0.15}
          y={-0.75}
          width={HOUSE.door.w + 0.3}
          height={0.95}
          rx={0.12}
          fill="rgba(248,155,55,.10)"
          stroke="#f89b37"
          strokeWidth={0.05}
          strokeDasharray="0.12 0.08"
          className="cursor-ew-resize"
          onPointerDown={(e) => {
            e.stopPropagation()
            ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
            siteDrag.current = { kind: "door", dx: toPlan(e).x - HOUSE.door.x }
          }}
        />
      )}
      {/* patio */}
      <rect
        x={PATIO.x0}
        y={0}
        width={PATIO.x1 - PATIO.x0}
        height={-PATIO.z1}
        fill={siteEdit.on ? "rgba(194,30,135,.07)" : "#f3f2ee"}
        stroke={siteEdit.on ? "#c21e87" : "#d5d7d3"}
        strokeWidth={siteEdit.on ? 0.06 : 0.04}
        strokeDasharray="0.14 0.1"
        className={siteEdit.on ? "cursor-ew-resize" : undefined}
        onPointerDown={(e) => {
          if (!siteEdit.on) return
          e.stopPropagation()
          ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
          siteDrag.current = { kind: "slab", dx: toPlan(e).x - PATIO.x0 }
        }}
      />
      <text x={PATIO.x1 - 0.15} y={-PATIO.z1 - 0.15} fontSize={0.22} fill="#9aa1ab" textAnchor="end">
        Existing slab {patio[0]}′ × {patio[1]}′
      </text>
      {/* new slab drawn by the rep: shown in front of the existing one */}
      {fresh[0] > 0 && fresh[1] > 0 && (
        <g>
          <rect x={PATIO.x0} y={-PATIO.z1} width={fresh[0] * FT} height={fresh[1] * FT} fill="rgba(248,155,55,.12)" stroke="#f89b37" strokeWidth={0.04} strokeDasharray="0.14 0.1" />
          <text x={PATIO.x0 + 0.15} y={-PATIO.z1 + fresh[1] * FT - 0.15} fontSize={0.22} fill="#b45309">
            New slab {fresh[0]}′ × {fresh[1]}′
          </text>
        </g>
      )}
      {/* the room: drag it to slide along the house */}
      <g transform={`translate(${X} 0)`} opacity={siteEdit.on ? 0.45 : 1} pointerEvents={siteEdit.on ? "none" : undefined}>
      <polygon
        points={out.map(([x, z]) => pt(x, z)).join(" ")}
        fill="#e4eff0"
        stroke="#060712"
        strokeWidth={0.11}
        strokeLinejoin="round"
        className={fs.arrange ? "" : drag === "move" ? "cursor-grabbing" : "cursor-grab"}
        onPointerDown={(e) => {
          // arranging furniture: tapping the floor just lets go of the selected piece
          if (fs.arrange) return fs.setSel(null)
          ;(e.target as Element).setPointerCapture(e.pointerId)
          grab.current = toPlan(e).x - X
          setDrag("move")
        }}
      />
      {/* furniture: rugs underneath, then everything else */}
      <g pointerEvents={fs.arrange ? undefined : "none"}>
        {[...shown].sort((a, b) => Number(b.kind.startsWith("rug")) - Number(a.kind.startsWith("rug"))).map((f) => (
          <g
            key={f.id}
            className={fs.arrange ? "cursor-grab" : undefined}
            onPointerDown={(e) => {
              if (!fs.arrange) return
              e.stopPropagation()
              ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
              const q = toPlan(e)
              furnDrag.current = { id: f.id, dx: q.x - X - f.x, dz: q.z - f.z }
              fs.setSel(f.id)
            }}
          >
            <FurnSymbol f={f} selected={fs.arrange && fs.sel === f.id} faint={!fs.arrange} />
          </g>
        ))}
      </g>
      {/* doors, wherever they are on the walls (from the frames & doors layout) */}
      {(() => {
        const units = unitsFor(d)
        const walls = wallsFor(d)
        const keys = wallSegments(d.styleId, out.length - 1)
        return Object.entries(keys).flatMap(([k, key]) => {
          const a = out[+k], b = out[+k + 1]
          const L = Math.hypot(b[0] - a[0], b[1] - a[1])
          const us = units[key!]
          const scale = L / us.reduce((s2, u) => s2 + u.w, 0)
          let t = 0
          return us.map((u, i) => {
            const t0 = t
            t += u.w * scale
            if (u.kind !== "door") return null
            const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L
            const p0: [number, number] = [a[0] + ux * t0, -(a[1] + uz * t0)], p1: [number, number] = [a[0] + ux * t, -(a[1] + uz * t)]
            const swing = walls[key!].door?.swing ?? "out"
            const swings = u.door === "single" || u.door === "french" || u.door === "bifold"
            return <DoorSymbol key={`${key}${i}`} type={u.door} swing={swing} p0={p0} p1={p1} outward={[uz, ux]} label={`${DOORS[u.door].short} ${fmtFtIn(u.w).replace(" 0″", "")}${swings ? ` · opens ${swing}` : ""}`} />
          })
        })
      })()}
      <text x={0} y={P / 2 + 0.1} fontSize={0.3} fill="#5b636e" textAnchor="middle" pointerEvents="none" opacity={fs.arrange || items.length ? 0 : 1}>
        {d.width * d.projection} sq ft
      </text>
      {/* dimensions */}
      <line x1={-W / 2} y1={P + 1.35} x2={W / 2} y2={P + 1.35} stroke="#060712" strokeWidth={0.04} />
      {[-W / 2, W / 2].map((x) => (
        <line key={x} x1={x} y1={P + 0.3} x2={x} y2={P + 1.5} stroke="#9aa1ab" strokeWidth={0.025} strokeDasharray="0.06 0.06" />
      ))}
      {dimLabel(0, P + 1.35, `${d.width}′ 0″`)}
      {(() => {
        // projection dimension: on the right unless that would run off the plan, then on the left
        const right = X + W / 2 + 1.9 + 0.7 <= vb.x + vb.w
        const dx = right ? W / 2 + 1.9 : -W / 2 - 1.9
        return (
          <>
            <line x1={dx} y1={0} x2={dx} y2={P} stroke="#060712" strokeWidth={0.04} pointerEvents="none" />
            {dimLabel(dx, P * 0.22, `${d.projection}′ 0″`)}
          </>
        )
      })()}
      {!fs.arrange && !siteEdit.on && handle("w", W / 2, -P * 0.86)}
      {!fs.arrange && !siteEdit.on && handle("p", 0, -P)}
      </g>
      {/* notes: label + arrow; drag the label or the arrow tip to move them */}
      {notes.map((n) => {
        const text = n.text || "New note"
        const w = Math.max(1.1, text.length * 0.125 + 0.4), h = 0.46
        const [ax, ay] = n.at, [tx, ty] = n.tip
        // arrow starts at the label edge nearest the tip
        const sx = Math.max(ax - w / 2, Math.min(ax + w / 2, tx)), sy = Math.max(ay - h / 2, Math.min(ay + h / 2, ty))
        const ang = Math.atan2(ty - sy, tx - sx), hl = 0.18
        const on = sel === n.id
        const start = (part: "at" | "tip") => (e: React.PointerEvent) => {
          e.stopPropagation()
          ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
          const q = toPlan(e)
          const base = part === "at" ? n.at : n.tip
          noteDrag.current = { id: n.id, part, dx: q.x - base[0], dy: -q.z - base[1] }
          setSel(n.id)
        }
        return (
          <g key={n.id}>
            <line x1={sx} y1={sy} x2={tx - Math.cos(ang) * 0.05} y2={ty - Math.sin(ang) * 0.05} stroke="#c21e87" strokeWidth={0.04} />
            <path d={`M${tx} ${ty} L${tx - Math.cos(ang - 0.45) * hl} ${ty - Math.sin(ang - 0.45) * hl} L${tx - Math.cos(ang + 0.45) * hl} ${ty - Math.sin(ang + 0.45) * hl}Z`} fill="#c21e87" />
            <g onPointerDown={start("at")} className="cursor-grab">
              <rect x={ax - w / 2} y={ay - h / 2} width={w} height={h} rx={0.12} fill="#fff" stroke="#c21e87" strokeWidth={on ? 0.06 : 0.035} />
              <text x={ax} y={ay + 0.08} fontSize={0.22} fontWeight={600} fill={n.text ? "#060712" : "#9aa1ab"} textAnchor="middle">
                {text}
              </text>
            </g>
            {on && (
              <circle cx={tx} cy={ty} r={0.16} fill="#fff" stroke="#c21e87" strokeWidth={0.05} className="cursor-grab" onPointerDown={start("tip")} />
            )}
          </g>
        )
      })}
    </svg>
    {fs.arrange && (
      <FurnishToolbar
        layout={d.layout ?? "lounge"}
        custom={!!d.furniture}
        selected={selF}
        onLayout={(l) => {
          fs.setSel(null)
          onChange({ layout: l, furniture: undefined })
        }}
        onAdd={(k) => {
          const f = newPiece(k, W, P)
          setItems([...items, f])
          fs.setSel(f.id)
        }}
        onTurn={(deg) => selF && patchF(selF.id, { rot: (((selF.rot + deg) % 360) + 360) % 360 })}
        onCopy={() => {
          if (!selF) return
          const f = clampInto({ ...selF, id: newPiece(selF.kind, W, P).id, x: selF.x + 0.4, z: selF.z - 0.4 }, W, P)
          setItems([...items, f])
          fs.setSel(f.id)
        }}
        onDelete={() => {
          if (!selF) return
          setItems(items.filter((f) => f.id !== selF.id))
          fs.setSel(null)
        }}
        onDone={() => fs.setArrange(false)}
      />
    )}
    {siteEdit.on && <SiteToolbar />}
    {/* note tools */}
    {!fs.arrange && !siteEdit.on && (
    <div className="absolute bottom-4 left-4 flex items-center gap-2">
      <button data-help="site-setup" onClick={() => { fs.setArrange(false); siteEdit.setOn(true) }} className="flex h-10 items-center gap-2 rounded-xl bg-secondary px-3.5 text-sm font-semibold">
        <RulerIcon className="size-4" /> Slab and house
      </button>
      <button data-help="arrange-furniture" onClick={() => fs.setArrange(true)} className="flex h-10 items-center gap-2 rounded-xl bg-secondary px-3.5 text-sm font-semibold">
        <Sofa className="size-4" /> Arrange furniture
      </button>
      <button
        data-help="add-note"
        onClick={() => {
          setAdding(!adding)
          setSel(null)
        }}
        className={`flex h-10 items-center gap-2 rounded-xl px-3.5 text-sm font-semibold ${adding ? "bg-season-magenta text-white" : "bg-secondary"}`}
      >
        <MessageSquarePlus className="size-4" /> {adding ? "Tap what the note points at" : "Add note"}
      </button>
      {selNote && (
        <div className="flex items-center gap-1.5 rounded-xl border bg-white p-1 shadow-sm">
          <input
            autoFocus
            value={selNote.text}
            placeholder="Type the note…"
            onChange={(e) => patchNote(selNote.id, { text: e.target.value })}
            onKeyDown={(e) => e.key === "Enter" && setSel(null)}
            className="h-9 w-64 rounded-lg px-2.5 text-sm outline-none"
          />
          <button title="Delete note" className="grid size-9 place-items-center rounded-lg hover:bg-secondary" onClick={() => { setNotes(notes.filter((n) => n.id !== selNote.id)); setSel(null) }}>
            <Trash2 className="size-4" />
          </button>
          <button title="Done" className="grid size-9 place-items-center rounded-lg hover:bg-secondary" onClick={() => setSel(null)}>
            <Close className="size-4" />
          </button>
        </div>
      )}
    </div>
    )}
    </>
  )
}
