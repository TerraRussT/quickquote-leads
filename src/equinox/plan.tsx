import { layoutOf, type EqDesign } from "@/equinox/catalogue"

/**
 * The plan from above: house wall, roof outline, posts, beams and louver
 * direction, with the buyer's dimensions. Drawn to scale.
 */
export function EqPlan({ design: d }: { design: EqDesign }) {
  const L = layoutOf(d)
  const W = d.width, P = d.projection
  const gap = d.mount === "attached" ? 0 : 5 // ft from the house when freestanding
  const pad = 7
  const vbW = Math.max(W, 24) + pad * 2
  const vbH = P + gap + pad * 2 + 3
  const ox = (vbW - W) / 2
  const oy = pad + 3 + gap // roof's house-side edge
  const post = 7 / 12
  const beam = 6 / 12
  const xs = Array.from({ length: L.baysX + 1 }, (_, i) => ox + (W * i) / L.baysX)
  const zs = Array.from({ length: L.baysZ + 1 }, (_, k) => oy + (P * k) / L.baysZ)
  const postZ = d.mount === "attached" ? zs.slice(1) : zs
  const blades: number[] = []
  for (let x = ox + 0.6; x < ox + W - 0.4; x += 0.62) blades.push(x)
  const ft = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)}′`

  return (
    <svg viewBox={`0 0 ${vbW} ${vbH}`} className="size-full" role="img" aria-label={`Plan: ${W} by ${P} feet`}>
      <defs>
        <pattern id="eq-hatch" width="1.2" height="1.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="1.2" stroke="currentColor" strokeWidth="0.12" opacity="0.35" />
        </pattern>
      </defs>
      {/* house */}
      <rect x={0} y={0} width={vbW} height={pad + 3} fill="url(#eq-hatch)" />
      <line x1={0} y1={pad + 3} x2={vbW} y2={pad + 3} stroke="currentColor" strokeWidth={0.3} />
      <text x={1} y={2.2} fontSize={1.3} fill="currentColor" opacity={0.7}>
        House
      </text>
      {/* patio */}
      <rect x={ox - 3} y={d.mount === "attached" ? pad + 3 : oy - 3} width={W + 6} height={P + (d.mount === "attached" ? gap + 3 : 6)} fill="currentColor" opacity={0.05} rx={0.4} />
      {/* louvers */}
      {zs.slice(0, -1).map((z, k) =>
        blades.map((x) => <line key={`${k}-${x}`} x1={x} x2={x} y1={z + beam} y2={zs[k + 1] - beam} stroke="currentColor" strokeWidth={0.07} opacity={0.4} />),
      )}
      {/* beams */}
      {zs.map((z) => (
        <rect key={`bz${z}`} x={ox} y={Math.min(oy + P - beam, Math.max(oy, z - beam / 2))} width={W} height={beam} fill="var(--eq-orange, currentColor)" />
      ))}
      {xs.map((x) => (
        <rect key={`bx${x}`} x={Math.min(ox + W - beam, Math.max(ox, x - beam / 2))} y={oy} width={beam} height={P} fill="var(--eq-orange, currentColor)" />
      ))}
      {/* posts */}
      {postZ.map((z) =>
        xs.map((x) => (
          <rect
            key={`p${x}-${z}`}
            x={Math.min(ox + W - post, Math.max(ox, x - post / 2))}
            y={Math.min(oy + P - post, Math.max(oy, z - post / 2))}
            width={post}
            height={post}
            fill="currentColor"
          />
        )),
      )}
      {/* screens */}
      {L.screenRuns.map((r) => {
        const s = { stroke: "currentColor", strokeWidth: 0.22, strokeDasharray: "0.6 0.4" }
        if (r.side === "front") return <line key={r.side} x1={ox} x2={ox + W} y1={oy + P + 0.5} y2={oy + P + 0.5} {...s} />
        if (r.side === "back") return <line key={r.side} x1={ox} x2={ox + W} y1={oy - 0.5} y2={oy - 0.5} {...s} />
        const x = r.side === "left" ? ox - 0.5 : ox + W + 0.5
        return <line key={r.side} x1={x} x2={x} y1={oy} y2={oy + P} {...s} />
      })}
      {/* dimensions */}
      <g fontSize={1.25} fill="currentColor" stroke="none" fontWeight={600}>
        <line x1={ox} x2={ox + W} y1={oy + P + 2.4} y2={oy + P + 2.4} stroke="currentColor" strokeWidth={0.1} />
        <line x1={ox} x2={ox} y1={oy + P + 1.8} y2={oy + P + 3} stroke="currentColor" strokeWidth={0.1} />
        <line x1={ox + W} x2={ox + W} y1={oy + P + 1.8} y2={oy + P + 3} stroke="currentColor" strokeWidth={0.1} />
        <text x={ox + W / 2} y={oy + P + 4.2} textAnchor="middle">
          {ft(W)} wide
        </text>
        <line x1={ox + W + 2.4} x2={ox + W + 2.4} y1={oy} y2={oy + P} stroke="currentColor" strokeWidth={0.1} />
        <line x1={ox + W + 1.8} x2={ox + W + 3} y1={oy} y2={oy} stroke="currentColor" strokeWidth={0.1} />
        <line x1={ox + W + 1.8} x2={ox + W + 3} y1={oy + P} y2={oy + P} stroke="currentColor" strokeWidth={0.1} />
        <text x={ox + W + 3.2} y={oy + P / 2 + 0.4}>
          {ft(P)}
        </text>
      </g>
      <g fontSize={1.05} fill="currentColor" opacity={0.75}>
        <text x={ox} y={vbH - 0.8}>
          {L.baysX * L.baysZ} bay{L.baysX * L.baysZ > 1 ? "s" : ""} · {L.posts} posts · louvers span {ft(Math.round(L.louverSpan * 10) / 10)} · {d.height} ft clear height
        </text>
      </g>
    </svg>
  )
}
