/**
 * FRAMES & DOORS (design studio step)
 * Pick a wall, set how many frames make it up, drop a door on it and place it.
 * Survey mode adds ¼″ adjustment of each frame, taken from its neighbour.
 * Every change is checked against the rules in lib/walls.ts; a change that
 * would break them is refused with the reason.
 */
import * as React from "react"
import { ChevronLeft, ChevronRight, Minus, Plus, Ruler, TriangleAlert } from "lucide-react"
import { useApp, activeDesign } from "@/design3d/store/app"
import { wallsFor, type Design } from "@/design3d/lib/design"
import { wallLengths } from "@/design3d/scene/shape"
import { SWINGS, DOORS, DOOR_TYPES, RULES, WALL_ENDS, WALL_KEYS, WALL_NAMES, fmtFtIn, fmtIn, layout, nudge, slotsFor, type DoorType, type WallKey, type WallSpec } from "@/design3d/lib/walls"
import { Segmented } from "@/design3d/components/ui"
import { getViewer } from "@/design3d/components/viewer/viewer"
import { cn } from "@/lib/utils"

export function FramesTray() {
  const s = useApp()
  const d = activeDesign(s)
  const walls = wallsFor(d)
  const lengths = wallLengths(d)
  const [wall, setWall] = React.useState<WallKey>("front")
  const [sel, setSel] = React.useState<number | null>(null)
  const [survey, setSurvey] = React.useState(false)
  const [msg, setMsg] = React.useState<{ text: string; tone: "error" | "info" } | null>(null)

  const spec = walls[wall]
  const L = lengths[wall]
  const { units } = layout(spec, L)
  const door = spec.door

  // keep the 3D highlight and camera in step with what's being edited
  React.useEffect(() => {
    getViewer()?.setHighlight({ wall, unit: sel })
  }, [wall, sel, JSON.stringify(units)])
  React.useEffect(() => {
    return () => {
      getViewer()?.setHighlight(null)
    }
  }, [])
  React.useEffect(() => {
    const t = setTimeout(() => getViewer()?.faceWall(wall), 50)
    return () => clearTimeout(t)
  }, [wall])

  /** Apply a change to this wall if it obeys the rules; otherwise say why not. */
  const apply = (next: WallSpec, ok?: string) => {
    const r = layout(next, L)
    if (r.error) return setMsg({ text: r.error, tone: "error" })
    s.update({ walls: { ...walls, [wall]: next } } as Partial<Design>)
    setMsg(ok ? { text: ok, tone: "info" } : null)
  }
  const setFrames = (n: number) => {
    if (n < RULES.framesMin || n > RULES.framesMax) return setMsg({ text: `Between ${RULES.framesMin} and ${RULES.framesMax} frames per wall`, tone: "error" })
    const nd = door ? { ...door, at: Math.min(door.at, n - slotsFor(door)) } : null
    setSel(null)
    apply({ frames: n, door: nd, widths: null })
  }
  const setDoor = (type: DoorType | null) => {
    setSel(null)
    if (!type) return apply({ ...spec, door: null, frames: spec.frames, widths: null })
    // a door takes frame slots: keep the wall's frame count if it can, otherwise add slots for it
    const size = DOORS[type].sizes.find((z) => z.w === door?.w) ?? DOORS[type].sizes[0]
    const slots = size.slots
    for (const n of [spec.frames, spec.frames + slots - (door ? slotsFor(door) : 0), spec.frames + 1, spec.frames - 1]) {
      if (n < slots) continue
      const at = Math.round((n - slots) / 2)
      const cand: WallSpec = { frames: n, door: { type, w: size.w, at, swing: door?.swing ?? "out" }, widths: null }
      if (!layout(cand, L).error) return apply(cand)
    }
    apply({ frames: spec.frames, door: { type, w: size.w, at: 0 }, widths: null }) // shows the reason
  }
  const setDoorSize = (w: number) => door && apply({ ...spec, door: { ...door, w }, widths: null })
  const moveDoor = (at: number) => door && apply({ ...spec, door: { ...door, at }, widths: null })
  const step = (dv: number) => {
    if (sel === null) return
    const r = nudge(spec, L, sel, dv)
    if (r.error) return setMsg({ text: r.error, tone: "error" })
    s.update({ walls: { ...walls, [wall]: r.spec } } as Partial<Design>)
    setMsg({ text: `${dv > 0 ? "Taken from" : "Given to"} frame ${(r.from ?? 0) + 1}`, tone: "info" })
  }

  const slotOf = (i: number) => units.slice(0, i).reduce((a, u) => a + (u.kind === "door" ? slotsFor(door!) : 1), 0)
  const selU = sel !== null ? units[sel] : null
  const doorIdx = units.findIndex((u) => u.kind === "door")
  const maxAt = door ? spec.frames - slotsFor(door) : 0

  return (
    <div className="relative grid gap-3 max-[1280px]:gap-2.5">
      {/* sits on the same line as the step's question */}
      <div className="absolute -top-[42px] right-0">
        <button data-help="survey" onClick={() => { setSurvey(!survey); setMsg(null) }} className={cn("flex h-9 items-center gap-2 rounded-xl px-3.5 text-sm font-semibold", survey ? "bg-season-orange text-foreground" : "bg-secondary")}>
          <Ruler className="size-4" /> Survey<span className="max-[1280px]:hidden"> {survey ? "mode on" : "mode off"}</span>
        </button>
      </div>
      {/* row 1: which wall · how many frames · door · survey */}
      <div className="flex flex-wrap items-center gap-3">
        <Segmented value={wall} onChange={(w) => { setWall(w); setSel(null); setMsg(null) }} options={WALL_KEYS.map((k) => ({ id: k, label: WALL_NAMES[k].replace(" wall", "") }))} className="w-[260px] max-[1280px]:w-[200px]" />
        <div data-help="frame-count" className="flex items-center gap-1.5 rounded-xl bg-white px-2 py-1 ring-1 ring-border">
          <span className="pl-1.5 text-sm text-muted-foreground">Frames</span>
          <button className="grid size-9 place-items-center rounded-lg bg-secondary disabled:opacity-30" disabled={spec.frames <= RULES.framesMin} onClick={() => setFrames(spec.frames - 1)}>
            <Minus className="size-4" />
          </button>
          <span className="w-7 text-center text-lg font-bold tabular-nums">{spec.frames}</span>
          <button className="grid size-9 place-items-center rounded-lg bg-secondary disabled:opacity-30" disabled={spec.frames >= RULES.framesMax} onClick={() => setFrames(spec.frames + 1)}>
            <Plus className="size-4" />
          </button>
        </div>
        <div data-help="door-types" className="flex items-center gap-1 rounded-xl bg-white p-1 ring-1 ring-border">
          <span className="px-2 text-sm text-muted-foreground max-[1280px]:hidden">Door</span>
          {[null, ...DOOR_TYPES].map((t) => (
            <button key={t ?? "none"} onClick={() => setDoor(t)} className={cn("h-9 rounded-lg px-2.5 text-[13px] font-medium whitespace-nowrap", (door?.type ?? null) === t ? "bg-foreground text-background" : "hover:bg-secondary")}>
              {t ? DOORS[t].short.replace(" slider", "") : "None"}
            </button>
          ))}
        </div>
        {door && (
          <div className="flex items-center gap-1.5 rounded-xl bg-white p-1 ring-1 ring-border">
            <span className="px-2 text-sm text-muted-foreground max-[1280px]:hidden">Door size</span>
            {DOORS[door.type].sizes.map((z) => (
              <button key={z.w} onClick={() => setDoorSize(z.w)} className={cn("h-9 rounded-lg px-2.5 text-[13px] font-medium", door.w === z.w ? "bg-foreground text-background" : "hover:bg-secondary")}>
                {fmtFtIn(z.w).replace(" 0″", "")}<span className="max-[1280px]:hidden"> · {z.slots} frame{z.slots > 1 ? "s" : ""}</span>
              </button>
            ))}
            <span className="mx-1 h-6 w-px bg-border" />
            <span data-help="door-position" className="flex items-center gap-1.5"><span className="px-1 text-sm text-muted-foreground max-[1280px]:hidden">Position</span>
            <button className="grid size-9 place-items-center rounded-lg bg-secondary disabled:opacity-30" disabled={door.at <= 0} onClick={() => moveDoor(door.at - 1)}>
              <ChevronLeft className="size-4" />
            </button>
            <button className="h-9 rounded-lg px-2.5 text-[13px] font-medium hover:bg-secondary" onClick={() => moveDoor(Math.round(maxAt / 2))}>
              Centre
            </button>
            <button className="grid size-9 place-items-center rounded-lg bg-secondary disabled:opacity-30" disabled={door.at >= maxAt} onClick={() => moveDoor(door.at + 1)}>
              <ChevronRight className="size-4" />
            </button></span>
            {SWINGS.includes(door.type) && (
              <>
                <span className="mx-1 h-6 w-px bg-border" />
                <span data-help="door-swing" className="flex items-center gap-1">
                <span className="px-1 text-sm text-muted-foreground max-[1280px]:hidden">Opens</span>
                {(["out", "in"] as const).map((sw) => (
                  <button key={sw} onClick={() => apply({ ...spec, door: { ...door, swing: sw } })} className={cn("h-9 rounded-lg px-2.5 text-[13px] font-medium", (door.swing ?? "out") === sw ? "bg-foreground text-background" : "hover:bg-secondary")}>
                    {sw === "out" ? "Out" : "In"}
                  </button>
                ))}
                </span>
              </>
            )}
          </div>
        )}
      </div>

      {/* row 2: the wall as a strip of frames, drawn to scale */}
      <div>
        <div className="mb-1 flex justify-between text-[11px] max-[1280px]:text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
          <span>← {WALL_ENDS[wall][0]}</span>
          <span>
            {WALL_NAMES[wall]} · {fmtFtIn(L)} {L > RULES.postWarn && <span className="text-warning normal-case">· over 16 ft: check post/beam</span>}
          </span>
          <span>{WALL_ENDS[wall][1]} →</span>
        </div>
        <div data-help="frame-strip" className="flex h-[74px] gap-[3px] rounded-xl bg-foreground/80 p-[3px] max-[1280px]:h-[54px]">
          {units.map((u, i) => (
            <button
              key={i}
              onClick={() => { setSel(sel === i ? null : i); setMsg(null) }}
              style={{ flex: `${u.w} 0 0` }}
              className={cn(
                "relative flex min-w-0 flex-col items-center justify-center rounded-lg text-center transition",
                u.kind === "door" ? "bg-[#fdf0e1]" : "bg-[#e4eff0]",
                sel === i ? "ring-[3px] ring-season-orange ring-inset" : "hover:brightness-95",
              )}
            >
              <span className="text-[11px] font-semibold text-muted-foreground">{u.kind === "door" ? DOORS[u.door].short : `Frame ${i + 1}`}</span>
              <span className="text-[15px] font-bold tabular-nums">{fmtIn(u.w)}</span>
            </button>
          ))}
        </div>
      </div>

      {/* row 3: context for the selection, door controls, messages */}
      <div className="flex flex-wrap items-center gap-3 empty:hidden">
        {survey && selU && selU.kind === "frame" && (
          <div className="flex items-center gap-1.5 rounded-xl bg-white p-1 ring-1 ring-season-orange">
            <span className="px-2 text-sm font-semibold">Frame {sel! + 1}</span>
            <button className="h-9 rounded-lg bg-secondary px-3 text-sm font-semibold" onClick={() => step(-RULES.step)}>− ¼″</button>
            <span className="w-16 text-center font-bold tabular-nums">{fmtIn(selU.w)}</span>
            <button className="h-9 rounded-lg bg-secondary px-3 text-sm font-semibold" onClick={() => step(RULES.step)}>+ ¼″</button>
            <span className="px-2 text-xs text-muted-foreground">
              {RULES.frameMin}″–{RULES.frameMax}″ · from the neighbour
            </span>
          </div>
        )}
        {!survey && sel !== null && selU?.kind === "frame" && door && (
          <button className="h-10 rounded-xl bg-secondary px-3 text-sm font-medium" onClick={() => moveDoor(Math.max(0, Math.min(maxAt, slotOf(sel!) - (sel! > doorIdx ? slotsFor(door) - 1 : 0))))}>
            Move the door here
          </button>
        )}
        {survey && sel === null && <span className="text-sm text-muted-foreground">Tap a frame to adjust it ¼″ at a time</span>}
        {msg && (
          <span className={cn("flex items-center gap-1.5 text-sm font-medium", msg.tone === "error" ? "text-destructive" : "text-muted-foreground")}>
            {msg.tone === "error" && <TriangleAlert className="size-4" />}
            {msg.text}
          </span>
        )}
      </div>
    </div>
  )
}
