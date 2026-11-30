/**
 * THE BRIDGE BETWEEN THE TWO VIEWS OF ONE QUOTE
 * ---------------------------------------------
 * Price view (the pricer steps) and Design view (the 3D) edit the same quote.
 *  - The quote's selections are the source of truth for what both understand:
 *    style, size, walls, roof, door, frame, window, glass, foundation.
 *  - The 3D keeps the rest in quote.design3d (designs A and B frame by frame,
 *    the site, notes, furniture) and the extra doors in quote.extraDoors.
 *  - Each view writes only what it changed, so a 3″ panel roof chosen in the
 *    office stays 3″ when the rep opens the 3D, and the rep's ¼″ frame
 *    adjustments survive a trip through the price view.
 */
import { defaultSelections, useQuotes, type Customer, type ExtraDoor, type Quote, type Selections } from "@/store/quote"
import { DOORS, WALL_KEYS, layout, type DoorType } from "@/design3d/lib/walls"
import { defaultDesign, doorsIn, wallsFor, type Design } from "@/design3d/lib/design"
import { wallLengths } from "@/design3d/scene/shape"
import { fitsPatioOn, type SiteSpec } from "@/design3d/lib/site"

let quoteId: string | null = null
export const setBridgeQuote = (id: string | null) => (quoteId = id)
export const bridgeQuoteId = () => quoteId
export function currentQuote(): Quote | null {
  return quoteId ? (useQuotes.getState().quotes[quoteId] ?? null) : null
}

const pick = <T extends string>(v: string, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback)

/** The selections the 3D understands, as the design shows them (foundation from the site). */
export function mapped(d: Design, site: SiteSpec | null, base: Selections): Partial<Selections> {
  const door = doorsIn(d)[0]?.type
  const out: Partial<Selections> = {
    styleId: d.styleId,
    width: d.width,
    projection: d.projection,
    wallSystem: d.wallSystem,
    // a panel roof keeps whichever panel the office chose
    roof: d.roof === "glass" ? "glassroof" : base.roof.startsWith("panel") ? base.roof : "panel6",
    frame: d.frame,
    window: d.window,
    glass: d.glass,
  }
  if (door) out.door = door
  if (site && base.foundation !== "raised") out.foundation = fitsPatioOn(site, d.width, d.projection, d.offset ?? 0) ? "existing" : "slab"
  return out
}

/** The quote's selections with the design laid over them (for pricing the 3D live). */
export function selectionsWith(base: Selections, d: Design): Selections {
  const { foundation: _f, ...m } = mapped(d, null, base)
  return { ...base, ...m }
}

export function extraDoorsOf(d: Design): ExtraDoor[] {
  return doorsIn(d)
    .slice(1)
    .map((x) => ({ type: x.type, wall: x.wall, w: x.w }))
}

/** A design brought up to date with the quote's selections (what the price view may have changed). */
export function withSelections(d: Design, sel: Selections): Design {
  const next: Design = {
    ...d,
    styleId: pick(sel.styleId, ["studio", "cathedral", "victorian"] as const, d.styleId),
    width: sel.width,
    projection: sel.projection,
    wallSystem: pick(sel.wallSystem, ["kneewall", "fullglass", "solidsides"] as const, d.wallSystem),
    roof: sel.roof === "glassroof" ? "glass" : "panel",
    frame: pick(sel.frame, ["white", "sandstone", "driftwood", "charcoal"] as const, d.frame),
    window: pick(sel.window, ["doublesliding", "doublehung", "casement"] as const, d.window),
    glass: pick(sel.glass, ["lowe", "conservaglass", "tinted"] as const, d.glass),
  }
  const door = pick(sel.door, Object.keys(DOORS) as DoorType[], "french")
  if (!next.walls) return { ...next, door }
  // walls laid out frame by frame: change the main door's type in place if it fits, otherwise re-lay that wall
  const first = doorsIn(next)[0]
  if (!first || first.type === door) return next
  const walls = wallsFor(next)
  const L = wallLengths(next)
  const spec = { ...walls[first.wall], door: { ...walls[first.wall].door!, type: door, w: DOORS[door].sizes[0].w }, widths: null }
  if (!layout(spec, L[first.wall]).error) return { ...next, walls: { ...walls, [first.wall]: spec } }
  return { ...next, walls: undefined, door }
}

/** A first 3D design for a quote that has never been opened in Design view. */
export function designForQuote(sel: Selections): Design {
  return withSelections({ ...defaultDesign, walls: undefined }, sel)
}

/** Write what the 3D changed back into the quote: only the fields that changed. */
export function writeBack(prev: { d: Design; site: SiteSpec } | null, next: { d: Design; site: SiteSpec }) {
  const q = currentQuote()
  if (!q) return
  const base = q.selections ?? defaultSelections()
  const now = mapped(next.d, next.site, base)
  const was = prev ? mapped(prev.d, prev.site, base) : null
  const patch: Partial<Selections> = {}
  for (const k of Object.keys(now) as (keyof Selections)[]) {
    if (!was || was[k] !== now[k]) (patch as Record<string, unknown>)[k] = now[k]
  }
  // nothing the rep changed: don't touch the office's foundation choice
  if (!prev) delete patch.foundation
  const changed = Object.entries(patch).some(([k, v]) => base[k as keyof Selections] !== v)
  if (changed) useQuotes.getState().selectMany(q.id, patch)
}

/** Who the 3D shows on its screens: the quote's customer. */
export function customerLines(c: Customer, number: string) {
  const surname = c.name.trim().split(" ").slice(-1)[0] ?? ""
  return {
    household: surname ? `The ${surname} household` : "New customer",
    short: surname || "New",
    name: c.name || "the customer",
    first: c.name.trim().split(" ")[0] ?? "",
    address: [c.street, [c.city, c.state].filter(Boolean).join(" ")].filter(Boolean).join(", ") || "No address yet",
    lead: number,
  }
}

export const WALLS = WALL_KEYS
