/**
 * Furniture on the plan: top-view symbols, and the toolbar for arranging them.
 * Symbols are drawn in the piece's own frame (metres, front = down the page)
 * and turned into place by the caller.
 */
import * as React from "react"
import { create } from "zustand"
import { Copy, Plus, RotateCcw, RotateCw, Trash2, Check } from "lucide-react"
import { ADDABLE, KINDS, LAYOUTS, type Furn, type FurnKind, type LayoutId } from "@/design3d/lib/furniture"
import { cn } from "@/lib/utils"

/** Arranging mode and the selected piece (shared by the plan and the design studio). */
export const useFurnish = create<{ arrange: boolean; sel: string | null; setArrange: (on: boolean) => void; setSel: (id: string | null) => void }>()((set) => ({
  arrange: false,
  sel: null,
  setArrange: (arrange) => set({ arrange, sel: null }),
  setSel: (sel) => set({ sel }),
}))

const INK = "#5b636e"
const FILL = "#ffffff"
const SOFT = "#efe9df"

export function FurnSymbol({ f, selected, faint }: { f: Furn; selected?: boolean; faint?: boolean }) {
  const k = KINDS[f.kind]
  const sw = 0.03
  const R = (x: number, y: number, w: number, h: number, rx = 0.06, fill = FILL, extra?: React.SVGProps<SVGRectElement>) => <rect x={x} y={y} width={w} height={h} rx={rx} fill={fill} stroke={INK} strokeWidth={sw} {...extra} />
  let body: React.ReactNode = null
  switch (f.kind) {
    case "sofa":
    case "loveseat": {
      const w = k.w
      body = (
        <>
          {R(-w / 2, -0.43, w, 0.86, 0.08, SOFT)}
          {R(-w / 2 + 0.2, -0.43, w - 0.4, 0.2, 0.04)}
          {R(-w / 2, -0.43, 0.2, 0.86, 0.06)}
          {R(w / 2 - 0.2, -0.43, 0.2, 0.86, 0.06)}
          <line x1={0} y1={-0.23} x2={0} y2={0.43} stroke={INK} strokeWidth={sw} />
        </>
      )
      break
    }
    case "armchair":
      body = (
        <>
          {R(-0.41, -0.4, 0.82, 0.8, 0.08, SOFT)}
          {R(-0.41, -0.4, 0.82, 0.16, 0.04)}
          {R(-0.41, -0.4, 0.16, 0.8, 0.05)}
          {R(0.25, -0.4, 0.16, 0.8, 0.05)}
        </>
      )
      break
    case "coffee":
      body = <circle r={0.45} fill="#e9dccb" stroke={INK} strokeWidth={sw} />
      break
    case "side":
      body = <circle r={0.23} fill="#e9dccb" stroke={INK} strokeWidth={sw} />
      break
    case "rug":
    case "rugL":
      body = R(-k.w / 2, -k.d / 2, k.w, k.d, 0.03, "rgba(238,235,227,.9)", { strokeDasharray: "0.08 0.06", stroke: "#b8b2a6" })
      break
    case "dining":
      body = (
        <>
          {[-0.5, 0, 0.5].flatMap((x) => [
            <g key={`a${x}`}>{R(x - 0.22, -0.92, 0.44, 0.44, 0.04)}</g>,
            <g key={`b${x}`}>{R(x - 0.22, 0.48, 0.44, 0.44, 0.04)}</g>,
          ])}
          {R(-0.8, -0.45, 1.6, 0.9, 0.04, "#e9dccb")}
        </>
      )
      break
    case "chair":
      body = (
        <>
          {R(-0.22, -0.25, 0.44, 0.5, 0.04)}
          <line x1={-0.22} y1={-0.2} x2={0.22} y2={-0.2} stroke={INK} strokeWidth={0.06} />
        </>
      )
      break
    case "tv":
      body = (
        <>
          {R(-0.8, -0.21, 1.6, 0.42, 0.03, "#e9dccb")}
          <rect x={-0.62} y={-0.05} width={1.24} height={0.07} rx={0.02} fill="#1d2025" />
        </>
      )
      break
    case "plant":
      body = (
        <>
          <circle r={0.24} fill="#cfe3c6" stroke={INK} strokeWidth={sw} />
          {Array.from({ length: 7 }, (_, i) => {
            const a = (i / 7) * Math.PI * 2
            return <ellipse key={i} cx={Math.cos(a) * 0.12} cy={Math.sin(a) * 0.12} rx={0.1} ry={0.05} transform={`rotate(${(a * 180) / Math.PI} ${Math.cos(a) * 0.12} ${Math.sin(a) * 0.12})`} fill="#5f8f4e" />
          })}
        </>
      )
      break
    case "lamp":
      body = (
        <>
          <circle r={0.21} fill="#f6f1e6" stroke={INK} strokeWidth={sw} />
          <circle r={0.05} fill={INK} />
        </>
      )
      break
    case "desk":
      body = (
        <>
          {R(-0.7, -0.05, 1.4, 0.7, 0.03, "#e9dccb")}
          <rect x={-0.2} y={0.42} width={0.6} height={0.05} fill="#1d2025" />
          <circle cx={0} cy={-0.35} r={0.25} fill={FILL} stroke={INK} strokeWidth={sw} />
          <line x1={-0.2} y1={-0.55} x2={0.2} y2={-0.55} stroke={INK} strokeWidth={0.06} />
        </>
      )
      break
    case "hottub":
      body = (
        <>
          {R(-1.05, -1.05, 2.1, 2.1, 0.2, "#d9d6d0")}
          {R(-0.9, -0.9, 1.8, 1.8, 0.28, "#9fd2de")}
        </>
      )
      break
  }
  return (
    <g transform={`translate(${f.x} ${-f.z}) rotate(${-f.rot})`} opacity={faint ? 0.55 : 1}>
      {body}
      {selected && <rect x={-k.w / 2 - 0.08} y={-k.d / 2 - 0.08} width={k.w + 0.16} height={k.d + 0.16} rx={0.08} fill="none" stroke="#f89b37" strokeWidth={0.06} strokeDasharray="0.14 0.08" />}
      {/* the whole footprint is the grab area */}
      <rect x={-k.w / 2} y={-k.d / 2} width={k.w} height={k.d} fill="transparent" />
    </g>
  )
}

/** Toolbar shown on the plan while arranging furniture. */
export function FurnishToolbar({ layout, custom, selected, onLayout, onAdd, onTurn, onCopy, onDelete, onDone }: {
  layout: LayoutId
  custom: boolean
  selected: Furn | null
  onLayout: (l: LayoutId) => void
  onAdd: (k: FurnKind) => void
  onTurn: (deg: number) => void
  onCopy: () => void
  onDelete: () => void
  onDone: () => void
}) {
  const [adding, setAdding] = React.useState(false)
  const btn = "grid size-9 place-items-center rounded-lg hover:bg-secondary"
  return (
    <div className="absolute bottom-4 left-4 flex flex-col items-start gap-2" onPointerDown={(e) => e.stopPropagation()}>
      {selected && (
        <div className="flex items-center gap-1 rounded-xl border bg-white p-1 shadow-sm">
          <span className="px-2.5 text-sm font-semibold">{KINDS[selected.kind].name}</span>
          <button className={btn} title="Turn left 45°" onClick={() => onTurn(45)}>
            <RotateCcw className="size-4" />
          </button>
          <button className={btn} title="Turn right 45°" onClick={() => onTurn(-45)}>
            <RotateCw className="size-4" />
          </button>
          <button className={btn} title="Duplicate" onClick={onCopy}>
            <Copy className="size-4" />
          </button>
          <button className={btn} title="Remove" onClick={onDelete}>
            <Trash2 className="size-4" />
          </button>
        </div>
      )}
      {adding && (
        <div className="grid w-[340px] grid-cols-2 gap-1 rounded-xl border bg-white p-1.5 shadow-lg">
          {ADDABLE.map((k) => (
            <button
              key={k}
              onClick={() => {
                onAdd(k)
                setAdding(false)
              }}
              className="flex h-10 items-center gap-2 rounded-lg px-2 text-left text-sm hover:bg-secondary"
            >
              <svg viewBox="-1.2 -1.2 2.4 2.4" className="size-7 flex-none">
                <FurnSymbol f={{ id: "", kind: k, x: 0, z: 0, rot: 0 }} />
              </svg>
              {KINDS[k].name}
            </button>
          ))}
        </div>
      )}
      <div data-help="furnish-tools" className="flex items-center gap-1.5 rounded-xl border bg-white p-1 shadow-sm">
        <div className="flex gap-0.5">
          {LAYOUTS.map((l) => (
            <button key={l.id} title={l.sub} onClick={() => onLayout(l.id)} className={cn("h-9 rounded-lg px-2.5 text-[13px] font-medium whitespace-nowrap", !custom && layout === l.id ? "bg-foreground text-background" : "hover:bg-secondary")}>
              {l.name.replace("Home office", "Office")}
            </button>
          ))}
        </div>
        <span className="h-6 w-px bg-border" />
        <button onClick={() => setAdding(!adding)} className={cn("flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-semibold", adding ? "bg-foreground text-background" : "bg-secondary")}>
          <Plus className="size-4" /> Add
        </button>
        <button onClick={onDone} className="flex h-9 items-center gap-1.5 rounded-lg bg-season-green/20 px-2.5 text-[13px] font-semibold">
          <Check className="size-4" /> Done
        </button>
      </div>
    </div>
  )
}
