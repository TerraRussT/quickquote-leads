/**
 * WALL LAYOUTS: frames and doors
 * ------------------------------
 * Each of the three editable walls (left side, front, right side) is a row of
 * units along the wall: window frames and at most one door. Widths are in
 * inches, centre to centre of the mullions, in quarter-inch steps, and always
 * add up to the wall length.
 *
 * Design mode: the rep sets how many frames make up the wall and drops a door
 * on it; the window frames share what's left equally.
 * Survey mode: any frame can be nudged ¼″; the quarter comes from its
 * neighbouring window frame (the next one along, or the previous one at the end).
 *
 * RULES are industry-typical placeholders (Series 230 wall drawings and
 * standard North American door sizes). Replace them with Four Seasons' own.
 *
 * Walls run along the plan outline: left = house → front corner,
 * front = left corner → right corner, right = front corner → house.
 */

export type WallKey = "left" | "front" | "right"
export const WALL_KEYS: WallKey[] = ["left", "front", "right"]
export const WALL_NAMES: Record<WallKey, string> = { left: "Left wall", front: "Front wall", right: "Right wall" }
/** What each end of the strip is, in wall order. */
export const WALL_ENDS: Record<WallKey, [string, string]> = { left: ["House", "Front corner"], front: ["Left corner", "Right corner"], right: ["Front corner", "House"] }

export type DoorType = "single" | "french" | "patio" | "quad" | "bifold"

export const RULES = {
  frameMin: 30, // in: 2′6″ fixed panel is the narrowest Series 230 unit
  frameMax: 72, // in: 6′ slider is the widest
  framesMin: 1,
  framesMax: 10,
  step: 0.25, // in
  postWarn: 192, // in: walls over ~16 ft usually need a structural post or beam check
}

/** Door catalogue: sizes (overall width, in) and how many frame slots each size takes. */
export const DOORS: Record<DoorType, { name: string; short: string; sizes: { w: number; slots: number }[] }> = {
  single: { name: "Single swing door", short: "Single", sizes: [{ w: 32, slots: 1 }, { w: 36, slots: 1 }] },
  french: { name: "French doors", short: "French", sizes: [{ w: 60, slots: 2 }, { w: 72, slots: 2 }] },
  patio: { name: "Sliding patio door", short: "Patio slider", sizes: [{ w: 60, slots: 2 }, { w: 72, slots: 2 }] },
  quad: { name: "Quad sliding door", short: "Quad slider", sizes: [{ w: 96, slots: 2 }, { w: 120, slots: 3 }] },
  bifold: { name: "Bifold door", short: "Bifold", sizes: [{ w: 96, slots: 2 }, { w: 144, slots: 3 }] },
}
export const DOOR_TYPES = Object.keys(DOORS) as DoorType[]

export type WallDoor = { type: DoorType; w: number; at: number /* first slot */; swing?: "in" | "out" }
/** Door types that open into or out of the room (sliders stay in the wall). */
export const SWINGS: DoorType[] = ["single", "french", "bifold"]
/** What the rep chose for one wall. widths = survey overrides (one per unit), else equal shares. */
export type WallSpec = { frames: number; door: WallDoor | null; widths: number[] | null }
export type Walls = Record<WallKey, WallSpec>

export type Unit = { kind: "frame"; w: number } | { kind: "door"; w: number; door: DoorType }

export const slotsFor = (d: WallDoor) => DOORS[d.type].sizes.find((s) => s.w === d.w)?.slots ?? DOORS[d.type].sizes[0].slots
const q = (x: number) => Math.round(x / RULES.step) * RULES.step

/** Turn a wall spec into units of known width (inches), or explain why it can't be built. */
export function layout(spec: WallSpec, lengthIn: number): { units: Unit[]; error: string | null } {
  const L = q(lengthIn)
  const d = spec.door
  const slots = d ? slotsFor(d) : 0
  const nFrames = spec.frames - slots
  const units: Unit[] = []
  if (spec.frames < RULES.framesMin) return { units, error: "A wall needs at least one frame" }
  if (d && d.w > L) return { units, error: `The ${d.w}″ door is wider than the ${fmtIn(L)} wall` }
  if (d && (d.at < 0 || d.at + slots > spec.frames)) return { units, error: "The door doesn't fit at that position" }
  if (d && nFrames < 0) return { units, error: `A ${DOORS[d.type].short.toLowerCase()} takes ${slots} frames; add more frames first` }
  const rest = L - (d ? d.w : 0)
  if (nFrames === 0 && Math.abs(rest) > 1e-6) return { units, error: `The door leaves ${fmtIn(rest)} with no frames to fill it` }

  // equal shares in quarter inches, spare quarters go to the first frames
  const quarters = Math.round(rest / RULES.step)
  const base = nFrames ? Math.floor(quarters / nFrames) : 0
  let spare = nFrames ? quarters - base * nFrames : 0
  const equal = Array.from({ length: nFrames }, () => (base + (spare-- > 0 ? 1 : 0)) * RULES.step)

  let fi = 0
  for (let slot = 0; slot < spec.frames; ) {
    if (d && slot === d.at) {
      units.push({ kind: "door", w: d.w, door: d.type })
      slot += slots
    } else {
      units.push({ kind: "frame", w: equal[fi++] })
      slot += 1
    }
  }
  // survey overrides, if they still fit this wall exactly
  if (spec.widths && spec.widths.length === units.length && Math.abs(spec.widths.reduce((a, b) => a + b, 0) - L) < 1e-6) {
    spec.widths.forEach((w, i) => (units[i].w = w))
  }
  for (const [i, u] of units.entries()) {
    if (u.kind === "frame" && u.w < RULES.frameMin - 1e-6) return { units, error: `Frame ${i + 1} would be ${fmtIn(u.w)}; the minimum is ${RULES.frameMin}″. Use fewer frames` }
    if (u.kind === "frame" && u.w > RULES.frameMax + 1e-6) return { units, error: `Frame ${i + 1} would be ${fmtIn(u.w)}; the maximum is ${RULES.frameMax}″. Add a frame` }
  }
  return { units, error: null }
}

/** Sensible frame count for a wall: frames near 48″. */
export function autoFrames(lengthIn: number, door: WallDoor | null) {
  const slots = door ? slotsFor(door) : 0
  const rest = lengthIn - (door?.w ?? 0)
  let n = Math.max(slots ? 0 : 1, Math.round(rest / 48))
  // with a door, prefer an even number of window frames so the door can sit in the middle
  if (door && n % 2) {
    const ok = (m: number) => m >= 0 && (m === 0 ? rest < 1e-6 : rest / m >= RULES.frameMin && rest / m <= RULES.frameMax)
    const cands = [n - 1, n + 1].filter(ok).sort((a, b) => Math.abs(rest / a - 48) - Math.abs(rest / b - 48))
    if (cands.length) n = cands[0]
  }
  return Math.max(RULES.framesMin, slots + n)
}

/** A valid spec for this wall length: keeps what the rep chose if it still works, otherwise the nearest that does. */
export function fit(spec: WallSpec, lengthIn: number): WallSpec {
  if (!layout(spec, lengthIn).error) return spec
  const s = { ...spec, widths: null }
  if (!layout(s, lengthIn).error) return s
  for (const tryDoor of [s.door, s.door ? { ...s.door, w: DOORS[s.door.type].sizes[0].w } : null, null]) {
    const base = autoFrames(lengthIn, tryDoor)
    for (const n of [base, base + 1, base - 1, base + 2, base - 2, base + 3]) {
      if (n < RULES.framesMin || n > RULES.framesMax) continue
      const at = tryDoor ? Math.max(0, Math.min(n - slotsFor(tryDoor), Math.round((n - slotsFor(tryDoor)) / 2))) : 0
      const cand: WallSpec = { frames: n, door: tryDoor ? { ...tryDoor, at } : null, widths: null }
      if (!layout(cand, lengthIn).error) return cand
    }
  }
  return { frames: Math.max(1, Math.round(lengthIn / 48)), door: null, widths: null }
}

/** Default walls: frames near 48″, a door centred in the front wall. */
export function defaultWalls(lengths: Record<WallKey, number>, frontDoor: WallDoor["type"] = "french"): Walls {
  const door: WallDoor = { type: frontDoor, w: DOORS[frontDoor].sizes[0].w, at: 0 }
  const front = fit({ frames: autoFrames(lengths.front, door), door: { ...door, at: Math.round((autoFrames(lengths.front, door) - slotsFor(door)) / 2) }, widths: null }, lengths.front)
  return {
    left: fit({ frames: autoFrames(lengths.left, null), door: null, widths: null }, lengths.left),
    front,
    right: fit({ frames: autoFrames(lengths.right, null), door: null, widths: null }, lengths.right),
  }
}

/**
 * Survey nudge: change unit i by delta inches, taking it from the neighbouring
 * window frame (next one along; the previous one if i is last). Doors don't flex.
 */
export function nudge(spec: WallSpec, lengthIn: number, i: number, delta: number): { spec: WallSpec; error: string | null; from: number | null } {
  const { units, error } = layout(spec, lengthIn)
  if (error) return { spec, error, from: null }
  if (units[i]?.kind !== "frame") return { spec, error: "Door widths are set by the door size", from: null }
  let j = -1
  for (let k = i + 1; k < units.length; k++) if (units[k].kind === "frame") { j = k; break }
  if (j < 0) for (let k = i - 1; k >= 0; k--) if (units[k].kind === "frame") { j = k; break }
  if (j < 0) return { spec, error: "There's no other frame on this wall to take it from", from: null }
  const widths = units.map((u) => u.w)
  widths[i] += delta
  widths[j] -= delta
  const bad = [i, j].find((k) => widths[k] < RULES.frameMin - 1e-6 || widths[k] > RULES.frameMax + 1e-6)
  if (bad !== undefined) {
    const lim = widths[bad] < RULES.frameMin ? `minimum ${RULES.frameMin}″` : `maximum ${RULES.frameMax}″`
    return { spec, error: `Frame ${bad + 1} would go past its ${lim}`, from: j }
  }
  return { spec: { ...spec, widths }, error: null, from: j }
}

/** 47¾″ */
export function fmtIn(x: number) {
  const whole = Math.floor(x + 1e-6)
  const fr = Math.round((x - whole) / 0.25)
  return `${whole}${["", "¼", "½", "¾"][fr % 4]}″`
}
/** 47¾″ (3′ 11¾″) */
export const fmtFtIn = (x: number) => `${Math.floor(x / 12)}′ ${fmtIn(x - Math.floor(x / 12) * 12)}`
