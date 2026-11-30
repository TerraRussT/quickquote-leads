/**
 * A sunroom design in the Design view, and how it prices.
 * Prices come from the same catalogue and engine as the Price view
 * (src/data/catalogue.ts, src/lib/pricing.ts), so both views always agree.
 */
import { financing, optionGroups, sizeLimits } from "@/data/catalogue"
import { defaultSelections } from "@/store/quote"
import { currentQuote, extraDoorsOf, selectionsWith } from "@/design3d/bridge"
import { financingPlan, findOption, monthly, priceQuote, type Breakdown } from "@/lib/pricing"
import { wallLengths, type RoomSpec } from "@/design3d/scene/shape"
import { WALL_KEYS, defaultWalls, fit, layout, type Unit, type WallKey, type Walls } from "@/design3d/lib/walls"
import { furnitureFor, type Furn, type LayoutId } from "@/design3d/lib/furniture"

export type Design = Omit<RoomSpec, "units"> & {
  /** Frame and door layout per wall; missing = automatic */
  walls?: Walls
  /** Where the room sits along the house: its centre, feet right of the house centre */
  offset?: number
  /** Notes on the plan: text in a label, with an arrow to what it points at (plan coordinates, metres) */
  notes?: PlanNote[]
  /** Ready-made furniture layout; missing = lounge */
  layout?: LayoutId
  /** Furniture as the rep arranged it; missing = the layout, fitted to the room */
  furniture?: Furn[]
  frame: "white" | "sandstone" | "driftwood" | "charcoal"
  window: "doublesliding" | "doublehung" | "casement"
  glass: "lowe" | "conservaglass" | "tinted"
}

export type PlanNote = { id: string; tip: [number, number]; at: [number, number]; text: string }

export const defaultDesign: Design = {
  styleId: "studio",
  width: sizeLimits.width.default,
  projection: sizeLimits.projection.default,
  wallSystem: "kneewall",
  roof: "glass", // glass overhead shows the room off best on first load
  door: "french",
  frame: "white",
  window: "doublesliding",
  glass: "conservaglass",
}

export const roofOption: Record<Design["roof"], string> = { panel: "panel6", glass: "glassroof" }

/** The walls as they are now: what the rep chose, refitted to the current room size. */
export function wallsFor(d: Design): Walls {
  const L = wallLengths(d)
  const base = d.walls ?? defaultWalls(L, d.door)
  return Object.fromEntries(WALL_KEYS.map((k) => [k, fit(base[k], L[k])])) as Walls
}
export function unitsFor(d: Design): Record<WallKey, Unit[]> {
  const L = wallLengths(d)
  const w = wallsFor(d)
  return Object.fromEntries(WALL_KEYS.map((k) => [k, layout(w[k], L[k]).units])) as Record<WallKey, Unit[]>
}
/** For the 3D builder. */
export const roomSpec = (d: Design): RoomSpec => ({ ...d, units: unitsFor(d), furniture: furnitureFor(d) })
/** Every door in the design, front wall first. */
export function doorsIn(d: Design) {
  const w = wallsFor(d)
  return (["front", "left", "right"] as WallKey[]).flatMap((k) => (w[k].door ? [{ wall: k, ...w[k].door! }] : []))
}

/**
 * The price of a design: the quote's own selections with the design laid over
 * them, priced by the same engine as the price view (so both always agree),
 * plus any doors on other walls.
 */
export function price(d: Design): Breakdown {
  const q = currentQuote()
  return priceQuote({
    selections: selectionsWith(q?.selections ?? defaultSelections(), d),
    customer: q?.customer ?? { name: "", email: "", phone: "", street: "", zip: "", city: "", state: "" },
    promotionApplied: q?.promotionApplied ?? false,
    extraDoors: extraDoorsOf(d),
  })
}

/** The quote's financing plan. */
export const currentPlan = () => financingPlan(currentQuote()?.financingId ?? (financing.find((f) => "recommended" in f) ?? financing[0]).id)
export const perMonth = (total: number) => {
  const p = currentPlan()
  return monthly(total, p.months, p.apr)
}

/** Price change if one field of the design changed. */
export function delta<K extends keyof Design>(d: Design, k: K, v: Design[K]) {
  return Math.round(price({ ...d, [k]: v }).total - price(d).total)
}

export const frameHex = (id: string) => findOption("frame", id).swatch ?? "#F2F2EE"
export const frames = optionGroups.frame.options
export const label = (group: keyof typeof optionGroups, id: string) => findOption(group, id).name

export const styleNames: Record<Design["styleId"], string> = { studio: "Studio", cathedral: "Cathedral", victorian: "Victorian" }

export function describe(d: Design) {
  return `${styleNames[d.styleId]} · ${d.width}′ × ${d.projection}′ · ${label("wallSystem", d.wallSystem)} · ${label("frame", d.frame)}`
}
