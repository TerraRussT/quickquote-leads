/**
 * Architectural plan symbols for doors (drawn in plan metres, svg y = out from the house).
 *   single   one leaf and its swing arc
 *   french   two leaves meeting in the middle, two arcs
 *   patio    two panels on parallel tracks, one slides (arrow)
 *   quad     four panels on two tracks, centre pair slides outwards
 *   bifold   folding panels drawn as a zig-zag, folding to one side
 * "In"/"out" puts the swing or fold inside or outside the room.
 */
import type { DoorType } from "@/design3d/lib/walls"

type P = [number, number]
const add = (a: P, b: P): P => [a[0] + b[0], a[1] + b[1]]
const mul = (a: P, k: number): P => [a[0] * k, a[1] * k]
const ORANGE = "#f89b37"
const INK = "#b45309"

export function DoorSymbol({ type, swing = "out", p0, p1, outward, label }: { type: DoorType; swing?: "in" | "out"; p0: P; p1: P; outward: P; label?: string }) {
  const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1])
  const u: P = [(p1[0] - p0[0]) / L, (p1[1] - p0[1]) / L]
  const n: P = swing === "out" ? outward : mul(outward, -1)
  const at = (t: number, k = 0): P => add(add(p0, mul(u, t)), mul(n, k))
  const line = (a: P, b: P, w = 0.05, c = ORANGE, dash?: string) => <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={c} strokeWidth={w} strokeDasharray={dash} strokeLinecap="round" />
  const arc = (hinge: P, from: P, to: P) => {
    const r = Math.hypot(from[0] - hinge[0], from[1] - hinge[1])
    // sweep direction: cross product sign of (from-h) × (to-h)
    const cr = (from[0] - hinge[0]) * (to[1] - hinge[1]) - (from[1] - hinge[1]) * (to[0] - hinge[0])
    return <path d={`M${from[0]} ${from[1]} A ${r} ${r} 0 0 ${cr > 0 ? 1 : 0} ${to[0]} ${to[1]}`} fill="none" stroke={ORANGE} strokeWidth={0.025} strokeDasharray="0.07 0.06" />
  }
  const arrow = (a: P, b: P) => {
    const d: P = [b[0] - a[0], b[1] - a[1]]
    const l = Math.hypot(...d)
    const v: P = [d[0] / l, d[1] / l]
    const side: P = [-v[1], v[0]]
    const h = 0.09
    return (
      <g>
        {line(a, b, 0.025, INK)}
        <path d={`M${b[0]} ${b[1]} L${b[0] - v[0] * h + side[0] * h * 0.6} ${b[1] - v[1] * h + side[1] * h * 0.6} L${b[0] - v[0] * h - side[0] * h * 0.6} ${b[1] - v[1] * h - side[1] * h * 0.6}Z`} fill={INK} />
      </g>
    )
  }

  let body: React.ReactNode = null
  if (type === "single") {
    const tip = at(0, L)
    body = (
      <>
        {line(p0, tip)}
        {arc(p0, tip, p1)}
      </>
    )
  } else if (type === "french") {
    const h = L / 2
    const t0 = at(0, h), t1 = at(L, h)
    body = (
      <>
        {line(p0, t0)}
        {line(p1, t1)}
        {arc(p0, t0, at(h))}
        {arc(p1, t1, at(h))}
      </>
    )
  } else if (type === "patio" || type === "quad") {
    const k = type === "quad" ? 4 : 2
    const pw = L / k
    const tr = 0.06 // track offset
    const panels = Array.from({ length: k }, (_, i) => {
      const inner = type === "quad" ? i === 1 || i === 2 : i === 1
      const off = inner ? tr : -tr
      const a = at(i * pw - (i ? 0.05 : 0), off), b = at((i + 1) * pw + (i < k - 1 ? 0.05 : 0), off)
      return <g key={i}>{line(a, b, 0.045)}</g>
    })
    const arrows =
      type === "patio"
        ? arrow(at(L * 0.72, -0.28), at(L * 0.38, -0.28))
        : (
          <>
            {arrow(at(L * 0.45, -0.28), at(L * 0.2, -0.28))}
            {arrow(at(L * 0.55, -0.28), at(L * 0.8, -0.28))}
          </>
        )
    body = (
      <>
        {panels}
        {arrows}
      </>
    )
  } else if (type === "bifold") {
    const k = L >= 3.5 ? 4 : 3
    const pw = L / k
    const depth = Math.min(0.32, pw * 0.45)
    const pts: P[] = [p0]
    for (let i = 1; i <= k; i++) pts.push(at(i * pw, i % 2 ? depth : 0))
    body = (
      <>
        <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke={ORANGE} strokeWidth={0.045} strokeLinejoin="round" />
        {arrow(at(L * 0.75, depth + 0.22), at(L * 0.2, depth + 0.22))}
      </>
    )
  }

  // label: clear of whatever sticks out on the outside, and turned to run along side walls
  const outwardSwing = swing === "out"
  const reach = type === "single" && outwardSwing ? L : type === "french" && outwardSwing ? L / 2 : type === "bifold" && outwardSwing ? Math.min(0.32, (L / (L >= 3.5 ? 4 : 3)) * 0.45) + 0.3 : 0
  const mid = add(p0, mul(u, L / 2))
  const lp = add(mid, mul(outward, reach + 0.32))
  const vertical = Math.abs(u[1]) > Math.abs(u[0])
  return (
    <g pointerEvents="none">
      {/* gap in the wall */}
      {line(p0, p1, 0.14, "#ffffff")}
      {line(p0, p1, 0.02, ORANGE)}
      {body}
      {label && (
        <text x={lp[0]} y={lp[1] + 0.07} transform={vertical ? `rotate(-90 ${lp[0]} ${lp[1]})` : undefined} fontSize={0.2} fontWeight={600} fill={INK} textAnchor="middle" style={{ paintOrder: "stroke", stroke: "#fff", strokeWidth: 0.08 }}>
          {label}
        </text>
      )}
    </g>
  )
}
