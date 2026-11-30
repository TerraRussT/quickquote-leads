/**
 * DRAWINGS for the review screen, generated from the design:
 *   Plan     top-down: house, slabs, room in its position, doors (with swing), notes, overall sizes
 *   Front / Left / Right elevations: each wall drawn flat at true length, with every frame,
 *     knee wall, transom rail, doors (sliding arrows / dashed hinge marks), roof line and
 *     dimensions: overall width, each frame, wall height.
 * Elevations are drawn looking at the wall from outside.
 */
import * as React from "react"
import { unitsFor, wallsFor, type Design } from "@/design3d/lib/design"
import { D, IN, planOutline, wallSegments } from "@/design3d/scene/shape"
import { DOORS, WALL_NAMES, fmtFtIn, fmtIn, type Unit, type WallKey } from "@/design3d/lib/walls"
import { FT, HOUSE, PATIO, applySite, type SiteSpec } from "@/design3d/lib/site"
import { DoorSymbol } from "@/design3d/components/door-symbol"
import { cn } from "@/lib/utils"

const INK = "#060712"
const MUTE = "#5b636e"
const GLASS = "#e4eff0"
const ORANGE = "#f89b37"

/** Height of the top of each wall at its start and end (m), plus a gable apex for the Cathedral front. */
function wallHeights(d: Design, key: WallKey): { h0: number; h1: number; gable?: number } {
  const H = D.wallH
  const W = d.width * FT, P = d.projection * FT
  if (d.styleId === "studio") {
    const back = H + P * Math.tan(Math.atan(Math.min(Math.tan((11 * Math.PI) / 180), 0.75 / P)))
    if (key === "left") return { h0: back, h1: H }
    if (key === "right") return { h0: H, h1: back }
    return { h0: H, h1: H }
  }
  if (d.styleId === "cathedral" && key === "front") {
    const tan = Math.tan(Math.min((22 * Math.PI) / 180, Math.atan((3.5 - H) / (W / 2))))
    return { h0: H, h1: H, gable: H + (W / 2) * tan }
  }
  return { h0: H, h1: H }
}

const fmtM = (m: number) => fmtFtIn(Math.round(m / IN / 0.25) * 0.25).replace(/ 0″$/, "")

// ---------------------------------------------------------------------------
// ELEVATION
// ---------------------------------------------------------------------------

export function Elevation({ d, wall }: { d: Design; wall: WallKey }) {
  const units = unitsFor(d)[wall]
  const swing = wallsFor(d)[wall].door?.swing ?? "out"
  const totalIn = units.reduce((a, u) => a + u.w, 0)
  const L = totalIn * IN
  const { h0, h1, gable } = wallHeights(d, wall)
  const top = (x: number) => h0 + ((h1 - h0) * x) / L
  const maxH = Math.max(h0, h1, gable ?? 0) + D.roofT
  const knee = d.wallSystem === "kneewall"
  const solid = d.wallSystem === "solidsides" && wall !== "front" && !units.some((u) => u.kind === "door")
  const pad = { l: 0.9, r: 0.9, t: 0.45, b: 1.25 }
  const vb = `${-pad.l} ${-maxH - pad.t} ${L + pad.l + pad.r} ${maxH + pad.t + pad.b}`
  const y = (h: number) => -h
  const sw = 0.025

  // positions
  const xs: number[] = [0]
  for (const u of units) xs.push(xs[xs.length - 1] + u.w * IN)

  const roofLine =
    gable !== undefined
      ? `M${-0.12} ${y(h0)} L${L / 2} ${y(gable + D.roofT)} L${L + 0.12} ${y(h1)}`
      : `M${wall === "left" ? 0 : -0.15} ${y(h0 + D.roofT)} L${wall === "right" ? L : L + 0.15} ${y(h1 + D.roofT)}`

  return (
    <svg viewBox={vb} className="size-full" style={{ fontFamily: "inherit" }}>
      {/* ground */}
      <line x1={-pad.l + 0.1} y1={0} x2={L + pad.r - 0.1} y2={0} stroke={MUTE} strokeWidth={0.02} />
      <pattern id={`gr-${wall}`} width={0.15} height={0.15} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <line x1={0} y1={0} x2={0} y2={0.15} stroke="#c9cbc6" strokeWidth={0.02} />
      </pattern>
      <rect x={-pad.l + 0.1} y={0} width={L + pad.l + pad.r - 0.2} height={0.12} fill={`url(#gr-${wall})`} />

      {/* the house, at the end of a side wall that meets it */}
      {wall !== "front" && (() => {
        const hx = wall === "left" ? -0.32 : L
        const hh = Math.max(h0, h1) + D.roofT + 0.12
        return (
          <g>
            <rect x={hx} y={-hh} width={0.32} height={hh} fill={`url(#gr-${wall})`} stroke={MUTE} strokeWidth={0.015} />
            <text x={hx + 0.16} y={-hh - 0.1} fontSize={0.13} fontWeight={600} fill={MUTE} textAnchor="middle">HOUSE</text>
          </g>
        )
      })()}
      {/* wall body: glass background */}
      <polygon points={`0,0 ${L},0 ${L},${y(h1)} ${gable !== undefined ? `${L / 2},${y(gable)} ` : ""}0,${y(h0)}`} fill={solid ? "#e9e8e3" : GLASS} stroke={INK} strokeWidth={0.04} strokeLinejoin="round" />

      {/* roof edge */}
      <path d={roofLine} fill="none" stroke={INK} strokeWidth={0.07} strokeLinejoin="round" />

      {!solid &&
        units.map((u, i) => {
          const x0 = xs[i], x1 = xs[i + 1]
          if (u.kind === "door") return <DoorElevation key={i} u={u} x0={x0} x1={x1} swing={swing} />
          return (
            <g key={i}>
              {knee && <rect x={x0} y={y(D.kneeH)} width={x1 - x0} height={D.kneeH} fill="#f2f2ee" stroke={INK} strokeWidth={sw} />}
              {/* window: sliding sashes */}
              <line x1={(x0 + x1) / 2} y1={y(knee ? D.kneeH : 0.07)} x2={(x0 + x1) / 2} y2={y(D.transomH)} stroke={INK} strokeWidth={sw * 0.8} />
              <line x1={x0} y1={y(D.transomH)} x2={x1} y2={y(D.transomH)} stroke={INK} strokeWidth={sw} />
            </g>
          )
        })}
      {solid && <text x={L / 2} y={y(D.wallH / 2)} fontSize={0.2} fill={MUTE} textAnchor="middle">Insulated solid wall</text>}
      {/* mullions */}
      {xs.slice(1, -1).map((x, i) => (
        <line key={i} x1={x} y1={0} x2={x} y2={y(top(x))} stroke={INK} strokeWidth={0.05} />
      ))}
      {gable !== undefined && <line x1={0} y1={y(h0)} x2={L} y2={y(h1)} stroke={INK} strokeWidth={sw} />}

      {/* frame widths */}
      {units.map((u, i) => (
        <g key={i}>
          <line x1={xs[i]} y1={0.35} x2={xs[i + 1]} y2={0.35} stroke={MUTE} strokeWidth={0.012} />
          <line x1={xs[i]} y1={0.28} x2={xs[i]} y2={0.42} stroke={MUTE} strokeWidth={0.012} />
          <text x={(xs[i] + xs[i + 1]) / 2} y={0.3} fontSize={0.14} fill={u.kind === "door" ? "#b45309" : MUTE} textAnchor="middle">
            {fmtIn(u.w)}
          </text>
        </g>
      ))}
      <line x1={L} y1={0.28} x2={L} y2={0.42} stroke={MUTE} strokeWidth={0.012} />
      {/* overall width */}
      <line x1={0} y1={0.8} x2={L} y2={0.8} stroke={INK} strokeWidth={0.02} />
      {[0, L].map((x) => (
        <line key={x} x1={x} y1={0.7} x2={x} y2={0.9} stroke={INK} strokeWidth={0.02} />
      ))}
      <rect x={L / 2 - 0.55} y={0.66} width={1.1} height={0.28} rx={0.14} fill={INK} />
      <text x={L / 2} y={0.86} fontSize={0.17} fontWeight={600} fill="#fff" textAnchor="middle">
        {fmtFtIn(totalIn).replace(/ 0″$/, "")}
      </text>
      {/* heights */}
      <HeightDim x={wall === "left" ? -0.62 : -0.45} h={h0} />
      {Math.abs(h1 - h0) > 0.01 && <HeightDim x={wall === "right" ? L + 0.62 : L + 0.45} h={h1} />}
      {gable !== undefined && (
        <text x={L / 2} y={y(gable) - 0.3} fontSize={0.15} fill={MUTE} textAnchor="middle">
          Ridge {fmtM(gable)}
        </text>
      )}
    </svg>
  )
}

function HeightDim({ x, h }: { x: number; h: number }) {
  return (
    <g>
      <line x1={x} y1={0} x2={x} y2={-h} stroke={INK} strokeWidth={0.02} />
      {[0, -h].map((yy) => (
        <line key={yy} x1={x - 0.1} y1={yy} x2={x + 0.1} y2={yy} stroke={INK} strokeWidth={0.02} />
      ))}
      <text x={x} y={-h / 2} fontSize={0.16} fontWeight={600} fill={INK} textAnchor="middle" transform={`rotate(-90 ${x} ${-h / 2})`} dy={-0.06} style={{ paintOrder: "stroke", stroke: "#fff", strokeWidth: 0.08 }}>
        {fmtM(h)}
      </text>
    </g>
  )
}

/** Door in elevation: leaves, sliding arrows or the dashed hinge "V" (points to the hinge side). */
function DoorElevation({ u, x0, x1, swing }: { u: Extract<Unit, { kind: "door" }>; x0: number; x1: number; swing: "in" | "out" }) {
  const t = u.door
  const leaves = { single: 1, french: 2, patio: 2, quad: 4, bifold: u.w >= 144 ? 4 : 3 }[t]
  const w = (x1 - x0) / leaves
  const H = D.doorH
  const y = (h: number) => -h
  const els: React.ReactNode[] = []
  for (let k = 0; k < leaves; k++) {
    const a = x0 + k * w, b = a + w
    els.push(<rect key={`l${k}`} x={a + 0.03} y={y(H)} width={w - 0.06} height={H - 0.05} fill="#fdf6ec" stroke={ORANGE} strokeWidth={0.03} />)
    if (t === "single" || t === "french") {
      // hinge V: lines from the opening edge to the hinge side
      const hingeRight = t === "single" ? false : k === 0 ? false : true
      const hx = hingeRight ? b - 0.03 : a + 0.03
      const ox = hingeRight ? a + 0.03 : b - 0.03
      els.push(<polyline key={`v${k}`} points={`${ox},${y(H - 0.05)} ${hx},${y(H / 2)} ${ox},${y(0.05)}`} fill="none" stroke={ORANGE} strokeWidth={0.015} strokeDasharray="0.06 0.05" />)
    }
    if (t === "bifold") {
      els.push(<polyline key={`b${k}`} points={`${a + 0.03},${y(H - 0.05)} ${(a + b) / 2},${y(H / 2)} ${b - 0.03},${y(H - 0.05)}`} fill="none" stroke={ORANGE} strokeWidth={0.015} strokeDasharray="0.06 0.05" />)
    }
  }
  // sliding arrows
  const arrow = (from: number, to: number, key: string) => {
    const dir = Math.sign(to - from)
    return (
      <g key={key}>
        <line x1={from} y1={y(1.0)} x2={to} y2={y(1.0)} stroke="#b45309" strokeWidth={0.025} />
        <path d={`M${to} ${y(1.0)} l${-dir * 0.12} -0.07 l0 0.14z`} fill="#b45309" />
      </g>
    )
  }
  if (t === "patio") els.push(arrow(x0 + w * 1.7, x0 + w * 0.6, "a"))
  if (t === "quad") {
    els.push(arrow(x0 + w * 1.8, x0 + w * 1.1, "a1"))
    els.push(arrow(x0 + w * 2.2, x0 + w * 2.9, "a2"))
  }
  return (
    <g>
      {els}
      {/* transom above the door */}
      <line x1={x0} y1={y(H)} x2={x1} y2={y(H)} stroke={"#060712"} strokeWidth={0.025} />
      <text x={(x0 + x1) / 2} y={y(H) - 0.12} fontSize={0.14} fontWeight={600} fill="#b45309" textAnchor="middle">
        {DOORS[t].short}
        {(t === "single" || t === "french" || t === "bifold") && ` · opens ${swing}`}
      </text>
    </g>
  )
}

// ---------------------------------------------------------------------------
// PLAN (static)
// ---------------------------------------------------------------------------

export function PlanStatic({ d, patio, fresh }: { d: Design; patio: [number, number]; fresh: [number, number] }) {
  const out = planOutline(d)
  const X = (d.offset ?? 0) * FT
  const W = d.width * FT, P = d.projection * FT
  const units = unitsFor(d)
  const walls = wallsFor(d)
  const keys = wallSegments(d.styleId, out.length - 1)
  // crop to the drawing: house width across, house to the furthest of room, slab and dimensions down
  const bottom = Math.max(P + 1.4, -PATIO.z1 + (fresh[1] > 0 ? fresh[1] * FT : 0) + 0.4)
  const vb = { x: -7.6, y: -1.6, w: 16.2, h: bottom + 1.8 }
  const right = X + W / 2 + 1.9 + 0.7 <= vb.x + vb.w
  const dx = right ? W / 2 + 1.9 : -W / 2 - 1.9
  return (
    <svg viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} className="size-full" style={{ fontFamily: "inherit" }}>
      <pattern id="ph" width={0.18} height={0.18} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <line x1={0} y1={0} x2={0} y2={0.18} stroke="#c9cbc6" strokeWidth={0.05} />
      </pattern>
      <rect x={-HOUSE.halfWidth} y={-1.1} width={HOUSE.halfWidth * 2} height={1.1} fill="url(#ph)" stroke={INK} strokeWidth={0.05} />
      <text x={-HOUSE.halfWidth + 0.15} y={-1.25} fontSize={0.24} fill={MUTE} fontWeight={600}>
        HOUSE
      </text>
      <DoorSymbol type={HOUSE.door.type} p0={[HOUSE.door.x - HOUSE.door.w / 2, -0.03]} p1={[HOUSE.door.x + HOUSE.door.w / 2, -0.03]} outward={[0, -1]} label={`House · ${{ patio: "Patio slider", french: "French doors", single: "Single door" }[HOUSE.door.type]}`} />
      <rect x={PATIO.x0} y={0} width={PATIO.x1 - PATIO.x0} height={-PATIO.z1} fill="#f3f2ee" stroke="#d5d7d3" strokeWidth={0.04} strokeDasharray="0.14 0.1" />
      <text x={PATIO.x1 - 0.15} y={-PATIO.z1 - 0.15} fontSize={0.22} fill="#9aa1ab" textAnchor="end">
        Existing slab {patio[0]}′ × {patio[1]}′
      </text>
      {fresh[0] > 0 && fresh[1] > 0 && <rect x={PATIO.x0} y={-PATIO.z1} width={fresh[0] * FT} height={fresh[1] * FT} fill="rgba(248,155,55,.12)" stroke={ORANGE} strokeWidth={0.04} strokeDasharray="0.14 0.1" />}
      <g transform={`translate(${X} 0)`}>
        <polygon points={out.map(([x, z]) => `${x},${-z}`).join(" ")} fill={GLASS} stroke={INK} strokeWidth={0.11} strokeLinejoin="round" />
        {Object.entries(keys).flatMap(([k, key]) => {
          const a = out[+k], b = out[+k + 1]
          const L = Math.hypot(b[0] - a[0], b[1] - a[1])
          const us = units[key!]
          const scale = L / us.reduce((s, u) => s + u.w, 0)
          const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L
          let t = 0
          return us.map((u, i) => {
            const t0 = t
            t += u.w * scale
            const p0: [number, number] = [a[0] + ux * t0, -(a[1] + uz * t0)], p1: [number, number] = [a[0] + ux * t, -(a[1] + uz * t)]
            if (u.kind !== "door") {
              return i > 0 ? <circle key={`${key}m${i}`} cx={p0[0]} cy={p0[1]} r={0.045} fill={INK} /> : null
            }
            const swing = walls[key!].door?.swing ?? "out"
            const sws = u.door === "single" || u.door === "french" || u.door === "bifold"
            return <DoorSymbol key={`${key}${i}`} type={u.door} swing={swing} p0={p0} p1={p1} outward={[uz, ux]} label={`${DOORS[u.door].short}${sws ? ` · ${swing}` : ""}`} />
          })
        })}
        <text x={0} y={P / 2 + 0.1} fontSize={0.3} fill={MUTE} textAnchor="middle">
          {d.width * d.projection} sq ft
        </text>
        <line x1={-W / 2} y1={P + 1.0} x2={W / 2} y2={P + 1.0} stroke={INK} strokeWidth={0.04} />
        <rect x={-0.62} y={P + 0.76} width={1.24} height={0.48} rx={0.24} fill={INK} />
        <text x={0} y={P + 1.1} fill="#fff" fontSize={0.28} fontWeight={600} textAnchor="middle">
          {d.width}′ 0″
        </text>
        <line x1={dx} y1={0} x2={dx} y2={P} stroke={INK} strokeWidth={0.04} />
        <rect x={dx - 0.62} y={P * 0.22 - 0.24} width={1.24} height={0.48} rx={0.24} fill={INK} />
        <text x={dx} y={P * 0.22 + 0.1} fill="#fff" fontSize={0.28} fontWeight={600} textAnchor="middle">
          {d.projection}′ 0″
        </text>
      </g>
      {(d.notes ?? []).map((n) => {
        const text = n.text || "Note"
        const w = Math.max(1.1, text.length * 0.125 + 0.4), h = 0.46
        const [ax, ay] = n.at, [tx, ty] = n.tip
        const sx = Math.max(ax - w / 2, Math.min(ax + w / 2, tx)), sy = Math.max(ay - h / 2, Math.min(ay + h / 2, ty))
        const ang = Math.atan2(ty - sy, tx - sx), hl = 0.18
        return (
          <g key={n.id}>
            <line x1={sx} y1={sy} x2={tx} y2={ty} stroke="#c21e87" strokeWidth={0.04} />
            <path d={`M${tx} ${ty} L${tx - Math.cos(ang - 0.45) * hl} ${ty - Math.sin(ang - 0.45) * hl} L${tx - Math.cos(ang + 0.45) * hl} ${ty - Math.sin(ang + 0.45) * hl}Z`} fill="#c21e87" />
            <rect x={ax - w / 2} y={ay - h / 2} width={w} height={h} rx={0.12} fill="#fff" stroke="#c21e87" strokeWidth={0.035} />
            <text x={ax} y={ay + 0.08} fontSize={0.22} fontWeight={600} fill={INK} textAnchor="middle">
              {text}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

// ---------------------------------------------------------------------------
// TABBED VIEWER
// ---------------------------------------------------------------------------

type View = "plan" | WallKey
export function Drawings({ d, patio, fresh, site, className }: { d: Design; patio?: [number, number]; fresh?: [number, number]; site?: SiteSpec; className?: string }) {
  // drawn for a given site (a proposal, the Price view): put that site in place first
  if (site) applySite(site)
  patio = patio ?? (site ? [site.patioW, site.patioD] : [36, 16])
  fresh = fresh ?? (site ? [site.newW, site.newD] : [0, 0])
  const [view, setView] = React.useState<View>("plan")
  const tabs: { id: View; label: string }[] = [
    { id: "plan", label: "Plan" },
    { id: "front", label: "Front elevation" },
    { id: "left", label: "Left elevation" },
    { id: "right", label: "Right elevation" },
  ]
  return (
    <div className={cn("flex flex-col rounded-2xl border bg-card", className)}>
      <div className="flex flex-wrap items-center gap-1 border-b p-2">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setView(t.id)} className={cn("h-9 rounded-lg px-3 text-sm font-medium", view === t.id ? "bg-foreground text-background" : "text-muted-foreground hover:bg-secondary")}>
            {t.label}
          </button>
        ))}
        <span className="ml-auto pr-2 text-xs text-muted-foreground">{view === "plan" ? "From above · house at the top" : `${WALL_NAMES[view as WallKey]}, seen from outside · not to be scaled`}</span>
      </div>
      <div className="relative min-h-0 flex-1 p-3">{view === "plan" ? <PlanStatic d={d} patio={patio} fresh={fresh} /> : <Elevation d={d} wall={view} />}</div>
    </div>
  )
}
