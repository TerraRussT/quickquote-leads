/**
 * FURNITURE: what's in the room, where, and the ready-made layouts.
 * Positions are metres in room coordinates: x along the house (0 = room centre),
 * z out from the house (0 = house wall, negative = into the room). rot is degrees,
 * turning the piece; at 0 its front faces away from the house.
 * The furniture is to help the customer picture the room. It isn't priced.
 */
export type FurnKind = "sofa" | "loveseat" | "armchair" | "coffee" | "side" | "rug" | "rugL" | "dining" | "chair" | "tv" | "plant" | "lamp" | "desk" | "hottub"
export type Furn = { id: string; kind: FurnKind; x: number; z: number; rot: number }
export type LayoutId = "lounge" | "dining" | "office" | "hottub" | "empty"

/** Footprint w (across) × d (front to back), metres */
export const KINDS: Record<FurnKind, { name: string; w: number; d: number }> = {
  sofa: { name: "Sofa", w: 2.1, d: 0.9 },
  loveseat: { name: "Loveseat", w: 1.5, d: 0.88 },
  armchair: { name: "Armchair", w: 0.82, d: 0.8 },
  coffee: { name: "Coffee table", w: 0.9, d: 0.9 },
  side: { name: "Side table", w: 0.46, d: 0.46 },
  rug: { name: "Rug", w: 2.4, d: 1.7 },
  rugL: { name: "Large rug", w: 3.0, d: 2.2 },
  dining: { name: "Dining set", w: 2.2, d: 1.9 },
  chair: { name: "Dining chair", w: 0.46, d: 0.5 },
  tv: { name: "TV and unit", w: 1.6, d: 0.45 },
  plant: { name: "Plant", w: 0.5, d: 0.5 },
  lamp: { name: "Floor lamp", w: 0.42, d: 0.42 },
  desk: { name: "Desk and chair", w: 1.4, d: 1.3 },
  hottub: { name: "Hot tub", w: 2.1, d: 2.1 },
}
/** Order in the "Add" list */
export const ADDABLE: FurnKind[] = ["sofa", "loveseat", "armchair", "coffee", "side", "dining", "chair", "tv", "desk", "rug", "rugL", "plant", "lamp", "hottub"]

export const LAYOUTS: { id: LayoutId; name: string; sub: string }[] = [
  { id: "lounge", name: "Lounge", sub: "Sofa, armchair, coffee table" },
  { id: "dining", name: "Dining", sub: "Table for six" },
  { id: "office", name: "Home office", sub: "Desk facing the view" },
  { id: "hottub", name: "Hot tub", sub: "All-season spa room" },
  { id: "empty", name: "Empty", sub: "Just the room" },
]

let n = 0
const id = () => `f${Date.now().toString(36)}${(n++).toString(36)}`
const item = (kind: FurnKind, x: number, z: number, rot = 0): Furn => ({ id: id(), kind, x, z, rot })

/** A ready-made layout for a room W × P metres. */
export function layoutFor(l: LayoutId, W: number, P: number): Furn[] {
  // stable ids, so a piece can be picked out before the layout has been changed by hand
  return layoutRaw(l, W, P).map((f, i) => ({ ...f, id: `${l}${i}` }))
}
function layoutRaw(l: LayoutId, W: number, P: number): Furn[] {
  const hw = W / 2
  switch (l) {
    case "lounge":
      return [
        item("rug", -W * 0.03, -P * 0.52),
        item("sofa", -W * 0.04, -0.6),
        item("armchair", -hw + 0.75, -P * 0.6, 90),
        item("coffee", -W * 0.04, -P * 0.5),
        item("plant", hw - 0.45, -P * 0.5),
        item("lamp", hw - 0.45, -0.45),
      ]
    case "dining":
      return [item("rugL", 0, -P * 0.5), item("dining", 0, -P * 0.5), item("plant", -hw + 0.45, -0.45), item("plant", hw - 0.45, -0.45), item("lamp", hw - 0.45, -P + 0.5)]
    case "office":
      return [
        item("desk", W * 0.12, -P + 0.82),
        item("rug", -W * 0.22, -P * 0.42, 90),
        item("armchair", -hw + 0.75, -P * 0.42, 90),
        item("side", -hw + 0.75, -P * 0.42 + 0.7),
        item("lamp", -hw + 0.45, -0.45),
        item("plant", hw - 0.45, -0.45),
      ]
    case "hottub":
      return [item("hottub", 0, -P * 0.55), item("plant", -hw + 0.45, -0.45), item("plant", hw - 0.45, -0.45), item("side", hw - 0.55, -P + 0.55)]
    default:
      return []
  }
}

/** Half-size of the piece's footprint along x and z once turned. */
export function halfExtents(f: Pick<Furn, "kind" | "rot">) {
  const k = KINDS[f.kind]
  const a = (f.rot * Math.PI) / 180
  const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a))
  return { hx: (k.w * c + k.d * s) / 2, hz: (k.w * s + k.d * c) / 2 }
}

const INSET = 0.12
/** Keep a piece inside the room (rugs may tuck right to the walls). */
export function clampInto<T extends Furn>(f: T, W: number, P: number): T {
  const { hx, hz } = halfExtents(f)
  const lim = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)))
  return { ...f, x: lim(f.x, -W / 2 + INSET + hx, W / 2 - INSET - hx), z: lim(f.z, -P + INSET + hz, -INSET - hz) }
}

/** The furniture as it stands: the rep's arrangement, or the chosen layout fitted to the room. */
export function furnitureFor(d: { width: number; projection: number; layout?: LayoutId; furniture?: Furn[] }): Furn[] {
  const W = d.width * 0.3048, P = d.projection * 0.3048
  const list = d.furniture ?? layoutFor(d.layout ?? "lounge", W, P)
  return list.map((f) => clampInto(f, W, P))
}

export function newPiece(kind: FurnKind, W: number, P: number): Furn {
  return clampInto(item(kind, 0, -P / 2), W, P)
}
