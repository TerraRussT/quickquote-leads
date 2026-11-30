/**
 * The demo customer's back garden (metres; house wall is z = 0, patio top is y = 0).
 * The existing slab size is what the rep typed from the tape on the photo screen;
 * it starts at x0 and runs along the house.
 */
export const PATIO = { x0: -3.7, x1: 7.48, z1: -4.95 }
/** True when the rep has drawn a new slab area. */
export const SITE = { newSlab: false }
export function setPatioFeet(widthFt: number, depthFt: number, newSlab = SITE.newSlab) {
  PATIO.x1 = PATIO.x0 + Math.max(1, widthFt) * 0.3048
  PATIO.z1 = -Math.max(1, depthFt) * 0.3048
  SITE.newSlab = newSlab
}
export type HouseDoor = "patio" | "french" | "single"
export const HOUSE = { halfWidth: 7.2, door: { x: 0.5, w: 1.8, type: "patio" as HouseDoor } }

/** The site as the rep set it on the plan (feet; x along the house from its centre). */
export type SiteSpec = { patioW: number; patioD: number; newW: number; newD: number; patioX: number; doorX: number; doorW: number; doorType: HouseDoor }
export function applySite(s: SiteSpec) {
  PATIO.x0 = s.patioX * 0.3048
  setPatioFeet(s.patioW, s.patioD, s.newW * s.newD > 0)
  HOUSE.door.x = s.doorX * 0.3048
  HOUSE.door.w = s.doorW * 0.3048
  HOUSE.door.type = s.doorType
}

/** Furthest the room's centre can slide along the house (feet) for a room this wide. */
export const maxOffset = (widthFt: number) => Math.max(0, HOUSE.halfWidth / FT - widthFt / 2)
export const FT = 0.3048

/** Does a room of this size, slid offsetFt along the house, sit on the existing slab? */
export function fitsPatio(widthFt: number, projectionFt: number, offsetFt = 0) {
  const hw = (widthFt * FT) / 2
  const c = offsetFt * FT
  return c - hw >= PATIO.x0 - 1e-6 && c + hw <= PATIO.x1 + 1e-6 && projectionFt * FT <= -PATIO.z1 + 1e-6
}


/** Pure version of fitsPatio for a given site (feet): fits the existing slab, and no new slab drawn. */
export function fitsPatioOn(site: SiteSpec, widthFt: number, projectionFt: number, offsetFt = 0) {
  if (site.newW * site.newD > 0) return false
  const x0 = site.patioX, x1 = site.patioX + site.patioW
  return offsetFt - widthFt / 2 >= x0 - 1e-6 && offsetFt + widthFt / 2 <= x1 + 1e-6 && projectionFt <= site.patioD + 1e-6
}
