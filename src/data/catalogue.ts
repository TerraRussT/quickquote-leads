/**
 * FOUR SEASONS CATALOGUE (placeholder data for the proof of concept)
 * ------------------------------------------------------------------
 * Every product, option and price the pricer uses lives in this one file.
 * Screens never hold prices. To change a price, change it here.
 * All prices are in USD and are NOT real Four Seasons prices.
 *
 * How each option is priced is set by its `rate` type:
 *   flat      → a fixed amount
 *   perSqFt   → amount × floor area (width × projection)
 *   perWallFt → amount × wall run (width + 2 × projection)
 *   perOpening→ amount × number of window openings
 */

export type Rate =
  | { kind: "flat"; amount: number }
  | { kind: "perSqFt"; amount: number }
  | { kind: "perWallFt"; amount: number }
  | { kind: "perOpening"; amount: number }

export type Option = {
  id: string
  name: string
  description: string
  rate: Rate
  /** Shown as a small "Most chosen" label. Use on one option per group at most. */
  recommended?: boolean
  /** Which elevation the option drawing uses (only for visual choices). */
  drawing?: DrawingKind
  /** Colour chip for colour options. */
  swatch?: string
}

export type DrawingKind = "studio" | "cathedral" | "victorian" | "kneewall" | "fullglass" | "solidsides"

/** Product series. Base room price = max(minimum, floor area × perSqFt) × style factor */
export const series = [
  {
    id: "230",
    name: "230 Series",
    description: "The classic aluminum sunroom. Quad doors, true French doors, insulated no-leak roof.",
    perSqFt: 128,
    minimum: 18900,
  },
  {
    id: "all-seasons",
    name: "All Seasons Room",
    description: "Thermally enhanced frame for year-round comfort.",
    perSqFt: 156,
    minimum: 23400,
    recommended: true,
  },
  {
    id: "addition-365",
    name: "Addition 365",
    description: "A full home addition with drywall finish and HVAC tie-in.",
    perSqFt: 214,
    minimum: 34800,
  },
] as const

/**
 * Room styles (roof form). Hick's law: three in the main path.
 * `render` is the style name used by the photo renders (render/fourseasons.py).
 */
export const roomStyles = [
  { id: "studio", name: "Studio", description: "Single-slope roof. Fits under most eaves.", factor: 1.0, drawing: "studio", render: "studio" },
  { id: "cathedral", name: "Cathedral", description: "Cathedral roof, glass to the ridge.", factor: 1.14, drawing: "cathedral", render: "cathedral", recommended: true },
  { id: "victorian", name: "Victorian", description: "Faceted conservatory front with ridge cresting.", factor: 1.27, drawing: "victorian", render: "victorian" },
] as const

/** Size limits, in feet. */
export const sizeLimits = {
  width: { min: 10, max: 24, step: 2, default: 16 },
  projection: { min: 8, max: 16, step: 2, default: 12 },
  wallHeight: 8,
  /** One window opening per this many feet of wall. */
  openingEvery: 4,
}

export const optionGroups = {
  frame: {
    label: "Frame colour",
    section: "room",
    options: [
      { id: "white", name: "White", description: "Bright white aluminum.", rate: { kind: "flat", amount: 0 }, recommended: true, swatch: "#F2F2EE" },
      { id: "sandstone", name: "Sandstone", description: "Warm beige, hides dust.", rate: { kind: "flat", amount: 640 }, swatch: "#D6C7A6" },
      { id: "driftwood", name: "Driftwood Grey", description: "Soft mid grey, a modern neutral.", rate: { kind: "flat", amount: 640 }, swatch: "#8E9196" },
      { id: "charcoal", name: "Charcoal", description: "Near-black frames, the classic sunroom look.", rate: { kind: "flat", amount: 1180 }, swatch: "#2B2F33" },
    ],
  },
  wallSystem: {
    label: "Wall system",
    section: "walls",
    options: [
      { id: "kneewall", name: "Knee wall", description: "Insulated panel to 24″, windows above.", rate: { kind: "perWallFt", amount: 0 }, drawing: "kneewall" },
      { id: "fullglass", name: "Floor-to-ceiling glass", description: "The most light. Best on south-facing walls.", rate: { kind: "perWallFt", amount: 54 }, drawing: "fullglass", recommended: true },
      { id: "solidsides", name: "Solid side walls", description: "Privacy where the neighbors are close.", rate: { kind: "perWallFt", amount: -34 }, drawing: "solidsides" },
    ],
  },
  window: {
    label: "Window style",
    section: "walls",
    options: [
      { id: "doublesliding", name: "Double sliding", description: "Two sliding sashes, lift out to clean.", rate: { kind: "perOpening", amount: 0 }, recommended: true },
      { id: "doublehung", name: "Double hung", description: "Tilt-in sashes, fully welded.", rate: { kind: "perOpening", amount: 62 } },
      { id: "casement", name: "Casement", description: "Opens 90°, multi-point lock.", rate: { kind: "perOpening", amount: 96 } },
    ],
  },
  door: {
    label: "Main door",
    section: "walls",
    options: [
      { id: "french", name: "French door", description: "True French door, swings in or out.", rate: { kind: "flat", amount: 2465 }, recommended: true },
      { id: "quad", name: "Aluminum quad door", description: "Four panels, two slide.", rate: { kind: "flat", amount: 3180 } },
      { id: "patio", name: "Sliding patio door", description: "Two panels, one slides.", rate: { kind: "flat", amount: 1790 } },
      { id: "single", name: "Single swing door", description: "One hinged door, 32″ or 36″.", rate: { kind: "flat", amount: 1290 } },
      { id: "bifold", name: "Bifold door", description: "Panels fold back to open the wall.", rate: { kind: "flat", amount: 4850 } },
    ],
  },
  glass: {
    label: "Glass",
    section: "walls",
    options: [
      { id: "lowe", name: "Low-E standard", description: "Double glazed, argon filled.", rate: { kind: "perWallFt", amount: 0 } },
      { id: "conservaglass", name: "Conservaglass Ultra", description: "Blocks more summer heat, keeps more winter heat.", rate: { kind: "perWallFt", amount: 41 }, recommended: true },
      { id: "tinted", name: "Tinted", description: "Bronze tint for strong afternoon sun.", rate: { kind: "perWallFt", amount: 22 } },
    ],
  },
  roof: {
    label: "Roof",
    section: "roof",
    options: [
      { id: "panel3", name: "Insulated panel, 3″", description: "No-leak aluminum panel roof.", rate: { kind: "perSqFt", amount: 0 } },
      { id: "panel6", name: "Insulated panel, 6″", description: "Twice the insulation for cold winters.", rate: { kind: "perSqFt", amount: 9.4 }, recommended: true },
      { id: "glassroof", name: "Full glass roof", description: "Conservaglass overhead. The sky becomes the ceiling.", rate: { kind: "perSqFt", amount: 31 } },
    ],
  },
  ceiling: {
    label: "Ceiling finish",
    section: "roof",
    options: [
      { id: "white", name: "White panel", description: "Smooth, clean finish.", rate: { kind: "perSqFt", amount: 0 } },
      { id: "planks", name: "Wood-look planks", description: "Warm ceiling planks, prefinished.", rate: { kind: "perSqFt", amount: 7.25 }, recommended: true },
      { id: "beams", name: "Planks with beams", description: "Planks plus exposed beams at each rafter.", rate: { kind: "perSqFt", amount: 12.8 } },
    ],
  },
  foundation: {
    label: "Foundation",
    section: "site",
    options: [
      { id: "existing", name: "Existing patio or deck", description: "Inspected and reused if sound.", rate: { kind: "flat", amount: 650 } },
      { id: "slab", name: "New concrete slab", description: "Footings and slab, finished to grade.", rate: { kind: "perSqFt", amount: 31.15 }, recommended: true },
      { id: "raised", name: "Raised deck", description: "For rooms off an upper floor.", rate: { kind: "perSqFt", amount: 44.6 } },
    ],
  },
  electrical: {
    label: "Electrical",
    section: "site",
    options: [
      { id: "none", name: "None", description: "Add later.", rate: { kind: "flat", amount: 0 } },
      { id: "outlets", name: "Outlets", description: "Flush outlets in the utility H.", rate: { kind: "flat", amount: 1240 }, recommended: true },
      { id: "full", name: "Outlets and lighting", description: "Outlets, recessed lights and a fan prewire.", rate: { kind: "flat", amount: 2875 } },
    ],
  },
  climate: {
    label: "Heating and cooling",
    section: "site",
    options: [
      { id: "none", name: "None", description: "Use the home's system.", rate: { kind: "flat", amount: 0 } },
      { id: "minisplit", name: "Ductless mini-split", description: "Heats and cools, one zone.", rate: { kind: "flat", amount: 3640 }, recommended: true },
      { id: "heater", name: "Electric heater", description: "Wall heater for cold mornings.", rate: { kind: "flat", amount: 980 } },
    ],
  },
} as const satisfies Record<string, { label: string; section: Section; options: readonly Option[] }>

export type Section = "room" | "walls" | "roof" | "site"
export type GroupKey = keyof typeof optionGroups

/** Permit and drawings: added unless the homeowner pulls their own permit. */
export const permit = { name: "Permit and drawings", amount: 1760 }

/** Site work varies by region. Found from the ZIP code (Parkinson's law: we fill it, they don't type it). */
export const regions: Record<string, { city: string; state: string; factor: number }> = {
  "60540": { city: "Naperville", state: "IL", factor: 1.0 },
  "60601": { city: "Chicago", state: "IL", factor: 1.12 },
  "10001": { city: "New York", state: "NY", factor: 1.28 },
  "75201": { city: "Dallas", state: "TX", factor: 0.94 },
  "98101": { city: "Seattle", state: "WA", factor: 1.19 },
  "33101": { city: "Miami", state: "FL", factor: 1.07 },
  "80202": { city: "Denver", state: "CO", factor: 1.04 },
}

export const financing = [
  { id: "60", months: 60, apr: 7.99 },
  { id: "120", months: 120, apr: 8.99, recommended: true },
  { id: "180", months: 180, apr: 9.99 },
] as const

/** One active promotion. Set `active: false` to hide it. */
export const promotion = { active: true, name: "Show-day offer", percent: 7 }

export const priceListDate = "2026-07-01"
