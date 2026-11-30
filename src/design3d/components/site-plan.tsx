/**
 * Setting up the site on the plan: the existing slab (size from the tape, and
 * where it sits along the house), an optional new slab, and the house door.
 * The slab and the door are dragged on the plan; sizes are typed here.
 */
import { create } from "zustand"
import { Check } from "lucide-react"
import { useApp } from "@/design3d/store/app"
import type { HouseDoor } from "@/design3d/lib/site"
import { cn } from "@/lib/utils"

export const useSiteEdit = create<{ on: boolean; setOn: (on: boolean) => void }>()((set) => ({ on: false, setOn: (on) => set({ on }) }))

export const DOOR_NAMES: Record<HouseDoor, string> = { patio: "Patio slider", french: "French doors", single: "Single door" }

function Num({ label, value, onChange, min = 0, max = 99 }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number }) {
  return (
    <label className="flex items-center gap-1.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        step={0.5}
        value={value || ""}
        placeholder="0"
        onChange={(e) => onChange(Math.max(min, Math.min(max, Number(e.target.value) || 0)))}
        className="h-9 w-16 rounded-lg border bg-background px-2 text-right font-semibold tabular-nums"
      />
      <span className="text-muted-foreground">ft</span>
    </label>
  )
}

export function SiteToolbar() {
  const s = useApp()
  const site = s.site
  const set = s.setSite
  const group = "flex items-center gap-3 rounded-xl border bg-white px-3 py-1.5 shadow-sm"
  return (
    <div className="absolute bottom-4 left-4 flex flex-col items-start gap-2" onPointerDown={(e) => e.stopPropagation()}>
      <div data-help="site-slabs" className={group}>
        <span className="flex items-center gap-2 text-sm font-semibold">
          <i className="size-2.5 rounded-full bg-season-magenta" /> Existing slab
        </span>
        <Num label="W" value={site.patioW} onChange={(v) => set({ patioW: v })} min={1} />
        <Num label="D" value={site.patioD} onChange={(v) => set({ patioD: v })} min={1} />
        <span className="h-6 w-px bg-border" />
        <span className="flex items-center gap-2 text-sm font-semibold">
          <i className="size-2.5 rounded-full bg-season-orange" /> New slab
        </span>
        <Num label="W" value={site.newW} onChange={(v) => set({ newW: v })} />
        <Num label="D" value={site.newD} onChange={(v) => set({ newD: v })} />
      </div>
      <div className="flex items-center gap-2">
        <div data-help="site-door" className={cn(group, "gap-1 px-1 py-1")}>
          <span className="px-2 text-sm font-semibold">House door</span>
          {(Object.keys(DOOR_NAMES) as HouseDoor[]).map((t) => (
            <button key={t} onClick={() => set({ doorType: t, doorW: t === "single" ? 3 : t === "french" ? 5 : site.doorW < 5 ? 6 : site.doorW })} className={cn("h-9 rounded-lg px-2.5 text-[13px] font-medium whitespace-nowrap", site.doorType === t ? "bg-foreground text-background" : "hover:bg-secondary")}>
              {DOOR_NAMES[t]}
            </button>
          ))}
          <span className="mx-1 h-6 w-px bg-border" />
          <Num label="Width" value={site.doorW} onChange={(v) => set({ doorW: v })} min={2} max={16} />
        </div>
        <button onClick={() => useSiteEdit.getState().setOn(false)} className="flex h-11 items-center gap-1.5 rounded-xl bg-foreground px-3.5 text-sm font-semibold text-background">
          <Check className="size-4" /> Done
        </button>
      </div>
    </div>
  )
}
