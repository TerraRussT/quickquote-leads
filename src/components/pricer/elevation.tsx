import type { DrawingKind } from "@/data/catalogue"
import { cn } from "@/lib/utils"

type Roof = "studio" | "cathedral" | "victorian"
type Walls = "kneewall" | "fullglass" | "solidsides"

/**
 * Simple front elevation of a sunroom, drawn as SVG from the current choices.
 * Original line drawing; not a Four Seasons asset.
 */
export function Elevation({
  roof = "studio",
  walls = "fullglass",
  bays = 4,
  dims,
  className,
  strokeWidth = 1.6,
  accent = false,
}: {
  roof?: Roof
  walls?: Walls
  bays?: number
  dims?: [string, string]
  className?: string
  strokeWidth?: number
  accent?: boolean
}) {
  const W = 520
  const H = dims ? 320 : 290
  const pad = 20
  const base = H - (dims ? 44 : pad)
  const wallTop = H * 0.42
  const knee = base - 38
  const x0 = pad
  const x1 = W - pad
  const bw = (x1 - x0) / bays
  const door = Math.floor(bays / 2)
  const sw = strokeWidth
  const stroke = accent ? "var(--foreground)" : "currentColor"
  const mid = (x0 + x1) / 2

  const bayEls = Array.from({ length: bays }, (_, i) => {
    const bx = x0 + i * bw + 7
    const by = wallTop + 7
    const bwi = bw - 14
    const isDoor = i === door
    const solid = walls === "solidsides" && (i === 0 || i === bays - 1)
    const hasKnee = walls === "kneewall" && !isDoor
    const bot = isDoor ? base - 4 : hasKnee ? knee - 6 : base - 7
    return (
      <g key={i}>
        <rect x={bx} y={by} width={bwi} height={bot - by} fill={solid ? "var(--frame)" : "var(--glass)"} stroke={stroke} strokeWidth={sw * 0.8} />
        {isDoor ? (
          <line x1={bx + 8} y1={(by + bot) / 2 - 10} x2={bx + 8} y2={(by + bot) / 2 + 10} stroke={stroke} strokeWidth={sw * 1.6} />
        ) : !solid ? (
          <line x1={bx + bwi / 2} y1={by} x2={bx + bwi / 2} y2={bot} stroke={stroke} strokeWidth={sw * 0.6} opacity={0.6} />
        ) : null}
        {hasKnee && <rect x={bx} y={knee} width={bwi} height={base - knee - 7} fill="var(--frame)" stroke={stroke} strokeWidth={sw * 0.8} />}
      </g>
    )
  })

  return (
    <svg viewBox={`${dims ? -10 : 0} 0 ${dims ? W + 70 : W} ${H}`} className={cn("block h-full w-full", className)} role="img" aria-label={`${roof} sunroom, ${walls}`}>
      {roof === "studio" && (
        <g>
          <polygon points={`${x0 - 8},${wallTop - 14} ${x1 + 8},${wallTop - 14} ${x1 - 30},${pad} ${x0 + 30},${pad}`} fill="var(--glass)" opacity={0.6} stroke={stroke} strokeWidth={sw} />
          <rect x={x0 - 8} y={wallTop - 14} width={x1 - x0 + 16} height={14} fill="var(--frame)" stroke={stroke} strokeWidth={sw} />
          <rect x={x0 + 30} y={pad - 6} width={x1 - x0 - 60} height={6} fill={stroke} />
        </g>
      )}
      {roof === "cathedral" && (
        <g>
          <polygon points={`${x0 - 10},${wallTop} ${mid},${pad} ${x1 + 10},${wallTop}`} fill="var(--glass)" opacity={0.75} stroke={stroke} strokeWidth={sw} />
          {Array.from({ length: bays - 1 }, (_, i) => {
            const x = x0 + (i + 1) * bw
            const y = wallTop - (wallTop - pad) * (1 - Math.abs(x - mid) / (mid - x0 + 10))
            return <line key={i} x1={x} y1={wallTop} x2={x} y2={y} stroke={stroke} strokeWidth={sw * 0.8} />
          })}
          <polyline points={`${x0 - 14},${wallTop + 2} ${mid},${pad - 6} ${x1 + 14},${wallTop + 2}`} fill="none" stroke={stroke} strokeWidth={sw * 2.2} />
        </g>
      )}
      {roof === "victorian" && (
        <g>
          <polygon points={`${x0 - 8},${wallTop} ${x0 + 60},${pad + 10} ${x1 - 60},${pad + 10} ${x1 + 8},${wallTop}`} fill="var(--glass)" opacity={0.75} stroke={stroke} strokeWidth={sw} />
          {Array.from({ length: bays - 1 }, (_, i) => {
            const x = x0 + (i + 1) * bw
            return <line key={i} x1={x} y1={wallTop} x2={x0 + 60 + ((x1 - x0 - 120) * (i + 1)) / bays} y2={pad + 10} stroke={stroke} strokeWidth={sw * 0.8} />
          })}
          <line x1={x0 + 60} y1={pad + 10} x2={x1 - 60} y2={pad + 10} stroke={stroke} strokeWidth={sw * 2.4} />
          <circle cx={x0 + 60} cy={pad + 4} r={3} fill={stroke} />
          <circle cx={x1 - 60} cy={pad + 4} r={3} fill={stroke} />
        </g>
      )}
      <rect x={x0} y={wallTop} width={x1 - x0} height={base - wallTop} fill="var(--frame)" stroke={stroke} strokeWidth={sw} />
      {bayEls}
      <line x1={x0 - 30} y1={base} x2={x1 + 30} y2={base} stroke={stroke} strokeWidth={sw * 1.4} />
      {dims && (
        <g fontFamily="var(--font-sans)" fontSize={12} fill="var(--muted-foreground)" stroke="var(--muted-foreground)">
          <line x1={x0} y1={base + 12} x2={x1} y2={base + 12} strokeWidth={1} />
          <line x1={x0} y1={base + 7} x2={x0} y2={base + 17} />
          <line x1={x1} y1={base + 7} x2={x1} y2={base + 17} />
          <text x={mid} y={base + 30} textAnchor="middle" stroke="none">
            {dims[0]}
          </text>
          <line x1={x1 + 16} y1={wallTop} x2={x1 + 16} y2={base} strokeWidth={1} />
          <text x={x1 + 22} y={(wallTop + base) / 2} stroke="none">
            {dims[1]}
          </text>
        </g>
      )}
    </svg>
  )
}

/** Small drawing for an option tile. */
export function OptionDrawing({ kind, roof, walls }: { kind?: DrawingKind; roof: Roof; walls: Walls }) {
  if (!kind) return null
  const isRoof = kind === "studio" || kind === "cathedral" || kind === "victorian"
  return <Elevation roof={isRoof ? (kind as Roof) : roof} walls={isRoof ? walls : (kind as Walls)} bays={kind === "solidsides" ? 4 : 4} strokeWidth={2} />
}
