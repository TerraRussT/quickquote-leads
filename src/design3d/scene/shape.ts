/**
 * ROOM SHAPE (pure, no 3D engine): the design's types, shared dimensions, plan
 * outline and wall lengths. Used by the 3D builder and by the plan and
 * elevation drawings, which also appear in the Price view and the proposal,
 * so those never have to load Babylon.js.
 */
import type { Furn } from "@/design3d/lib/furniture"
import type { DoorType, Unit, WallKey } from "@/design3d/lib/walls"

export type StyleId = "studio" | "cathedral" | "victorian"
export type WallSystem = "kneewall" | "fullglass" | "solidsides"
export type RoofKind = "panel" | "glass"
export type DoorKind = DoorType

export type RoomSpec = {
  styleId: StyleId
  /** feet */
  width: number
  /** feet */
  projection: number
  wallSystem: WallSystem
  roof: RoofKind
  door: DoorKind
  /** Frame-by-frame layout of the left, front and right walls (inches). Missing = automatic. */
  units?: Partial<Record<WallKey, Unit[]>>
  /** Furniture in the room (room coordinates, metres) */
  furniture?: Furn[]
}

export const FT = 0.3048

/** Shared dimensions (metres). */
export const D = {
  wallH: 2.44, // 8 ft to the top of the front header
  kneeH: 0.61, // 24 in knee wall
  doorH: 2.03, // 6 ft 8 in
  transomH: 2.03,
  post: 0.085,
  mull: 0.06,
  depth: 0.09,
  header: 0.15,
  sill: 0.07,
  sash: 0.034,
  roofT: 0.15, // 6 in insulated panel
  overhang: 0.22,
  floorT: 0.05,
}

export const IN = 0.0254
/** Which outline segment is which wall. */
export function wallSegments(styleId: StyleId, nSeg: number): Partial<Record<number, WallKey>> {
  return { 0: "left", [styleId === "victorian" ? 2 : 1]: "front", [nSeg - 1]: "right" }
}
/** Length of the left, front and right walls in inches. */
export function wallLengths(spec: Pick<RoomSpec, "styleId" | "width" | "projection">): Record<WallKey, number> {
  const o = planOutline(spec)
  const map = wallSegments(spec.styleId, o.length - 1)
  const out = {} as Record<WallKey, number>
  for (const [k, key] of Object.entries(map)) {
    const a = o[+k], b = o[+k + 1]
    out[key!] = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / IN / 0.25) * 0.25
  }
  return out
}

/** Plan outline in metres, from house to house: [x, z][] (z negative = out from the house). */
export function planOutline(spec: Pick<RoomSpec, "styleId" | "width" | "projection">): [number, number][] {
  const W = spec.width * FT
  const P = spec.projection * FT
  let outline: [number, number][]
  if (spec.styleId === "victorian") {
    const c = Math.min(W * 0.26, P * 0.45)
    outline = [
      [-W / 2, 0],
      [-W / 2, -(P - c)],
      [-(W / 2 - c), -P],
      [W / 2 - c, -P],
      [W / 2, -(P - c)],
      [W / 2, 0],
    ]
  } else {
    outline = [
      [-W / 2, 0],
      [-W / 2, -P],
      [W / 2, -P],
      [W / 2, 0],
    ]
  }

  return outline
}
