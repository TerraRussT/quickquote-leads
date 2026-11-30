/**
 * EQUINOX CATALOGUE AND PRICE ENGINE
 * ----------------------------------
 * Every option, rule and price for the Equinox louvered roof designer lives here.
 * Screens never hold prices. ALL PRICES ARE PLACEHOLDERS for the demo, not Equinox
 * figures; swap in the real rates when Four Seasons sends the data.
 *
 * Structural rules are simplified from the public spec sheet (EQU-012): the
 * extruded louver spans up to 14 ft, less in high snow and wind. The designer
 * keeps every louver span at 13 ft or under and splits the roof into bays to do it.
 */

import { BRAND } from "@/equinox/brand"

export type Mount = "attached" | "freestanding"
export type ColourId = "white" | "black" | "bronze" | "clay" | "sandstone"
export type LightingId = "none" | "strip" | "recessed" | "both"
export type ScreenSides = "none" | "front" | "all"
export type ScreenFabric = "grey" | "black" | "beige" | "white"
export type HouseId = "traditional" | "modern"
export type FurnitureId = "dining" | "lounge" | "empty"

export type EqDesign = {
  house: HouseId
  mount: Mount
  /** feet: along the house */
  width: number
  /** feet: out from the house */
  projection: number
  /** feet: clear height under the beams */
  height: number
  frame: ColourId
  louver: ColourId
  lighting: LightingId
  screens: ScreenSides
  fabric: ScreenFabric
  heaters: boolean
  fan: boolean
  sensor: boolean
  smart: boolean
  furniture: FurnitureId
}

export const defaultDesign: EqDesign = {
  house: "traditional",
  mount: "attached",
  width: 14,
  projection: 13,
  height: 9,
  frame: "black",
  louver: "white",
  lighting: "none",
  screens: "none",
  fabric: "grey",
  heaters: false,
  fan: false,
  sensor: false,
  smart: false,
  furniture: "dining",
}

export const LIMITS = {
  width: { min: 8, max: 40, step: 1 },
  projection: { min: 8, max: 26, step: 1 },
  height: { min: 8, max: 11, step: 0.5 },
  /** longest louver blade in one bay (ft) */
  maxLouverSpan: 13,
  /** longest beam between posts (ft) */
  maxBeamSpan: 20,
} as const

export const COLOURS: { id: ColourId; name: string; hex: string; note: string }[] = [
  { id: "white", name: "White", hex: "#F1F1ED", note: "Bright and classic" },
  { id: "black", name: "Black", hex: "#25272A", note: "Crisp and modern" },
  { id: "bronze", name: "Bronze", hex: "#463B30", note: "Warm, dark brown" },
  { id: "clay", name: "Clay", hex: "#A9A390", note: "Soft grey-green" },
  { id: "sandstone", name: "Sandstone", hex: "#D3C4A3", note: "Light, warm beige" },
]
export const colour = (id: ColourId) => COLOURS.find((c) => c.id === id)!

export const MOUNTS: { id: Mount; name: string; description: string }[] = [
  { id: "attached", name: "Attached to the house", description: "Fixed to the wall: an outdoor room off the kitchen or living room." },
  { id: "freestanding", name: "Freestanding", description: "Posts on all four corners, anywhere in the yard or over a pool deck." },
]

export const LIGHTING: { id: LightingId; name: string; description: string }[] = [
  { id: "none", name: "No lighting", description: "Add it later if you change your mind." },
  { id: "strip", name: "LED perimeter strip", description: "A soft glow around the inside of the beams. Dimmable." },
  { id: "recessed", name: "Recessed micro lights", description: "Flush downlights in the beams, aimed at the table." },
  { id: "both", name: "Strip and recessed", description: "Mood lighting plus task light. Our most popular." },
]

export const SCREEN_SIDES: { id: ScreenSides; name: string; description: string }[] = [
  { id: "none", name: "No screens", description: "Fully open on every side." },
  { id: "front", name: "Front screen", description: "Cuts low sun and glare from the yard." },
  { id: "all", name: "All open sides", description: "Shade, privacy and bugs kept out, at the push of a button." },
]

export const FABRICS: { id: ScreenFabric; name: string; hex: string; note: string }[] = [
  { id: "grey", name: "Grey", hex: "#6B6E70", note: "Suntex 80" },
  { id: "black", name: "Black", hex: "#2A2B2D", note: "Suntex 80" },
  { id: "beige", name: "Beige", hex: "#B9AA8E", note: "Suntex 80" },
  { id: "white", name: "White", hex: "#E9E8E2", note: "Suntex 95" },
]

export const COMFORT = [
  { id: "heaters", name: "Infrared heaters", description: "Two beam-mounted heaters for cool evenings." },
  { id: "fan", name: "Ceiling fan", description: "Hung from the centre beam, wiring hidden." },
  { id: "sensor", name: "Rain and wind sensor", description: "Closes the louvers by itself when it rains or blows." },
  { id: "smart", name: "Phone and voice control", description: "App, Alexa and Google Home for roof, lights and screens." },
] as const satisfies readonly { id: keyof EqDesign; name: string; description: string }[]

/** One house for now: the traditional white-brick colonial in the photos. */
export const HOUSES: { id: HouseId; label: string }[] = [{ id: "traditional", label: "Traditional" }]

export const FURNITURE: { id: FurnitureId; label: string }[] = [
  { id: "dining", label: "Dining" },
  { id: "lounge", label: "Lounge" },
  { id: "empty", label: "Empty" },
]

// ---------------------------------------------------------------------------
// LAYOUT: bays, posts and beams follow from the size
// ---------------------------------------------------------------------------

export type Layout = {
  /** bays across the width (beam spans) and out from the house (louver spans) */
  baysX: number
  baysZ: number
  posts: number
  /** span of each louver, ft */
  louverSpan: number
  /** louver blades (8 in each) */
  blades: number
  /** open sides that can take a screen, and their total length in ft */
  screenRuns: { side: "front" | "left" | "right" | "back"; length: number }[]
  /** perimeter of the roof, ft */
  perimeter: number
  /** recessed lights fitted */
  recessed: number
  /** recessed lights in each bay of the front (and back) beam, and of each side beam */
  recessedPerBayW: number
  recessedPerBayP: number
}

export function layoutOf(d: Pick<EqDesign, "width" | "projection" | "mount" | "screens" | "lighting">): Layout {
  const baysX = Math.max(1, Math.ceil(d.width / LIMITS.maxBeamSpan))
  const baysZ = Math.max(1, Math.ceil(d.projection / LIMITS.maxLouverSpan))
  // attached: the house carries the back edge, so posts only along the front and any inner beam lines
  const posts = d.mount === "attached" ? (baysX + 1) * baysZ : (baysX + 1) * (baysZ + 1)
  const blades = Math.floor((d.width * 12) / 7.5) * baysZ
  const sides: Layout["screenRuns"] = []
  if (d.screens !== "none") {
    sides.push({ side: "front", length: d.width })
    if (d.screens === "all") {
      sides.push({ side: "left", length: d.projection }, { side: "right", length: d.projection })
      if (d.mount === "freestanding") sides.push({ side: "back", length: d.width })
    }
  }
  const perimeter = 2 * (d.width + d.projection)
  // recessed lights: about one per 6 ft of perimeter, laid out evenly within each bay of each beam
  // (all four perimeter beams, including the one along the house wall when attached)
  const hasRecessed = d.lighting === "recessed" || d.lighting === "both"
  const aim = Math.max(4, Math.round(perimeter / 6))
  const recessedPerBayW = hasRecessed ? Math.max(1, Math.round((aim * d.width) / perimeter / baysX)) : 0
  const recessedPerBayP = hasRecessed ? Math.max(1, Math.round((aim * d.projection) / perimeter / baysZ)) : 0
  const recessed = 2 * (recessedPerBayW * baysX + recessedPerBayP * baysZ)
  return { baysX, baysZ, posts, louverSpan: d.projection / baysZ, blades, screenRuns: sides, perimeter, recessed, recessedPerBayW, recessedPerBayP }
}

// ---------------------------------------------------------------------------
// PRICES (placeholders)
// ---------------------------------------------------------------------------

const RATE = {
  attachedPerSqFt: 92,
  freestandingPerSqFt: 104,
  minimum: 14500,
  perPost: 680,
  tallPerFt: 0.04, // +4% for each foot over 9 ft
  premiumColour: 850, // clay and sandstone: made to order
  twoTone: 450,
  stripPerFt: 26,
  recessedEach: 340,
  lightingDriver: 650,
  screenPerFt: 210,
  screenMotor: 520,
  heaters: 2900,
  fan: 1250,
  sensor: 690,
  smart: 480,
}
export const FINANCE = { months: 120, apr: 8.99 }

export type PriceLine = { label: string; amount: number }
export type Price = { lines: PriceLine[]; total: number; monthly: number; months: number; apr: number }

export function priceOf(d: EqDesign): Price {
  const L = layoutOf(d)
  const area = d.width * d.projection
  const lines: PriceLine[] = []
  const add = (label: string, amount: number) => amount && lines.push({ label, amount: Math.round(amount) })

  let roof = Math.max(RATE.minimum, area * (d.mount === "attached" ? RATE.attachedPerSqFt : RATE.freestandingPerSqFt)) + L.posts * RATE.perPost
  if (d.height > 9) roof *= 1 + (d.height - 9) * RATE.tallPerFt
  add(`${BRAND.product}, ${d.width} × ${d.projection} ft`, roof)
  const premium = [d.frame, d.louver].filter((c) => c === "clay" || c === "sandstone").length
  add("Made-to-order colour", premium ? RATE.premiumColour : 0)
  add("Two-tone finish", d.frame !== d.louver ? RATE.twoTone : 0)
  if (d.lighting === "strip" || d.lighting === "both") add("LED perimeter strip", L.perimeter * RATE.stripPerFt + RATE.lightingDriver)
  if (L.recessed) add(`Recessed micro lights (${L.recessed})`, L.recessed * RATE.recessedEach + (d.lighting === "both" ? 0 : RATE.lightingDriver))
  for (const r of L.screenRuns) add(`Motorized screen, ${r.side}`, r.length * RATE.screenPerFt + RATE.screenMotor)
  add("Infrared heaters (2)", d.heaters ? RATE.heaters : 0)
  add("Ceiling fan", d.fan ? RATE.fan : 0)
  add("Rain and wind sensor", d.sensor ? RATE.sensor : 0)
  add("Phone and voice control", d.smart ? RATE.smart : 0)

  const total = lines.reduce((s, l) => s + l.amount, 0)
  const r = FINANCE.apr / 100 / 12
  const monthly = (total * r) / (1 - Math.pow(1 + r, -FINANCE.months))
  return { lines, total, monthly, months: FINANCE.months, apr: FINANCE.apr }
}

/** One-line description of a design, for the picture caption and the enquiry. */
export function describe(d: EqDesign) {
  const L = layoutOf(d)
  const tone = d.frame === d.louver ? colour(d.frame).name : `${colour(d.louver).name} louvers on ${colour(d.frame).name}`
  return `${d.mount === "attached" ? "Attached" : "Freestanding"} · ${d.width} × ${d.projection} ft · ${L.baysX * L.baysZ} bay${L.baysX * L.baysZ > 1 ? "s" : ""} · ${tone}`
}
