/**
 * THE HOUSE in the Equinox photos (white painted-brick colonial), measured off them with the
 * patio doors (3.6 m wide) as the scale. Its back wall is z = 0 with the doors centred on x = 0,
 * as in the photo renders, so the roof sits where it does in the photos. The house runs further
 * to the left of the doors (9 m) than to the right (3.55 m).
 *
 * Pure geometry (no scene), so the same house can be written out for the lighting bake in
 * Blender (scripts/export-house.ts) and drawn live in the viewer.
 */
import { Vector3 } from "@babylonjs/core/Maths/math.vector"
import { Batch } from "@/design3d/scene/geometry"

export type Tree = readonly [number, number, number]
const v3 = (x: number, y: number, z: number) => new Vector3(x, y, z)
const SLAB = 0.12

export function houseBatch() {
  const shrubs: [number, number, number, number][] = []
    const b = new Batch()
  const XL = -9.0, XR = 3.55, D = 8.5
  const eave = 5.5, pitch = 7 / 12
  const ridge = eave + (D / 2) * pitch
  const R = (x0: number, y0: number, x1: number, y1: number, z: number) => [v3(x0, y0, z), v3(x1, y0, z), v3(x1, y1, z), v3(x0, y1, z)]

  // walls: back (facing the garden), the two gable ends, and the front (unseen but closes the box)
  b.prism("brick", R(XL, 0, XR, eave, 0), v3(0, 0, -1), 0.3, 1)
  b.prism("brick", R(XL, 0, XR, eave, D), v3(0, 0, 1), 0.3, 1)
  for (const [x, sx] of [[XL, -1], [XR, 1]] as const) {
    b.prism("brick", [v3(x, 0, 0), v3(x, 0, D), v3(x, eave, D), v3(x, ridge, D / 2), v3(x, eave, 0)], v3(sx, 0, 0), 0.3, 1)
  }
  // white frieze board under the eaves
  b.prism("trim", R(XL - 0.02, eave - 0.32, XR + 0.02, eave, -0.03), v3(0, 0, 1), 0.03)

  // roof: side gables, dark asphalt shingles, small overhangs, white rakes, gutter and downpipes
  const oE = 0.35, oG = 0.22
  const yE = eave - oE * pitch
  for (const [za, zb] of [[-oE, D / 2], [D + oE, D / 2]] as const) {
    const dz = za < zb ? -1 : 1
    const nrm = v3(0, 1, dz * pitch).normalize()
    b.prism("shingle", [v3(XL - oG, yE, za), v3(XR + oG, yE, za), v3(XR + oG, ridge + 0.04, zb), v3(XL - oG, ridge + 0.04, zb)], nrm, 0.12, 1)
  }
  b.bar("coping", v3(XL - oG, ridge + 0.08, D / 2), v3(XR + oG, ridge + 0.08, D / 2), 0.2, 0.05, Vector3.Up(), 0.02) // ridge cap
  b.bar("trim", v3(XL - oG, yE - 0.1, -oE + 0.03), v3(XR + oG, yE - 0.1, -oE + 0.03), 0.2, 0.04, v3(0, 0, -1), 0.01) // fascia
  b.bar("gutter", v3(XL - oG, yE - 0.07, -oE - 0.05), v3(XR + oG, yE - 0.07, -oE - 0.05), 0.12, 0.12, v3(0, 0, -1), 0.04)
  b.prism("trim", [v3(XL - oG, yE - 0.2, -oE + 0.03), v3(XR + oG, yE - 0.2, -oE + 0.03), v3(XR + oG, yE - 0.2, 0), v3(XL - oG, yE - 0.2, 0)], Vector3.Up(), 0.02) // soffit
  for (const [x, sx] of [[XL - oG, -1], [XR + oG, 1]] as const) {
    for (const [za, zb] of [[-oE, D / 2], [D + oE, D / 2]] as const) b.bar("trim", v3(x + sx * 0.02, yE - 0.04, za), v3(x + sx * 0.02, ridge + 0.02, zb), 0.2, 0.04, v3(sx, 0, 0), 0.01)
  }
  for (const x of [XL + 0.12, XR - 0.12]) b.bar("gutter", v3(x, 0.05, -0.08), v3(x, yE - 0.07, -0.08), 0.075, 0.075, v3(0, 0, -1), 0.03)

  // ---- windows and the patio doors (black frames, white sills) ------------------
  const win = (cx: number, y: number, w: number, h: number, o: { cols?: number; rows?: number; sill?: boolean; doors?: number; curtain?: boolean } = {}) => {
    const z = -0.005
    const x0 = cx - w / 2, x1 = cx + w / 2, y1 = y + h
    b.prism("interior", R(x0, y, x1, y1, z), v3(0, 0, 1), 0.002)
    if (o.curtain) for (const sx of [-1, 1]) {
      const c0 = sx < 0 ? x0 + 0.1 : x1 - 0.1 - w * 0.14
      b.prism("curtain", R(c0, y + 0.05, c0 + w * 0.14, y1 - 0.08, z - 0.006), v3(0, 0, 1), 0.004)
    }
    b.sheet("winglass", R(x0, y, x1, y1, z - 0.035).reverse())
    const f = o.doors ? 0.07 : 0.06, dz = v3(0, 0, -1), fz = -0.05
    b.bar("winframe", v3(x0, y, fz), v3(x1, y, fz), f, 0.09, dz, 0.006)
    b.bar("winframe", v3(x0, y1, fz), v3(x1, y1, fz), f, 0.09, dz, 0.006)
    b.bar("winframe", v3(x0, y, fz), v3(x0, y1, fz), f, 0.09, dz, 0.006)
    b.bar("winframe", v3(x1, y, fz), v3(x1, y1, fz), f, 0.09, dz, 0.006)
    if (o.doors) {
      for (let i = 1; i < o.doors; i++) b.bar("winframe", v3(x0 + (w * i) / o.doors, y, fz), v3(x0 + (w * i) / o.doors, y1, fz), 0.09, 0.09, dz, 0.006)
      for (const sx of [-1, 1]) b.bar("brushed", v3(cx + sx * 0.07, y + 0.95, fz - 0.05), v3(cx + sx * 0.07, y + 1.2, fz - 0.05), 0.02, 0.02, dz, 0.008)
      // brick soldier course over the doors
      b.prism("sill", R(x0 - 0.05, y1 + 0.02, x1 + 0.05, y1 + 0.2, -0.015), v3(0, 0, 1), 0.015)
      b.prism("sill", R(x0 - 0.05, y - 0.02, x1 + 0.05, y + 0.01, -0.06), v3(0, 0, 1), 0.06)
      return
    }
    // sash windows: a meeting rail across the middle, glazing bars in each sash
    const cols = o.cols ?? 3, rows = o.rows ?? 2
    const ym = y + h / 2
    b.bar("winframe", v3(x0, ym, fz), v3(x1, ym, fz), 0.05, 0.09, dz, 0.006)
    for (let i = 1; i < cols; i++) {
      const x = x0 + (w * i) / cols
      b.bar("winframe", v3(x, y, fz + 0.01), v3(x, y1, fz + 0.01), 0.022, 0.03, dz, 0.004)
    }
    for (const [ya, yb] of [[y, ym], [ym, y1]] as const) for (let r = 1; r < rows; r++) {
      const yy = ya + ((yb - ya) * r) / rows
      b.bar("winframe", v3(x0, yy, fz + 0.01), v3(x1, yy, fz + 0.01), 0.022, 0.03, dz, 0.004)
    }
    if (o.sill !== false) b.bar("sill", v3(x0 - 0.07, y - 0.04, -0.07), v3(x1 + 0.07, y - 0.04, -0.07), 0.07, 0.15, Vector3.Up(), 0.008)
  }
  // upstairs: four six-over-six sashes; downstairs: two to the left of the doors
  for (const x of [-6.8, -4.1, -1.0, 2.0]) win(x, 3.75, 0.95, 1.6, { cols: 3, rows: 2 })
  win(-6.75, 0.75, 0.95, 1.65, { cols: 3, rows: 2 })
  win(-4.1, 1.15, 0.95, 1.22, { cols: 3, rows: 2 })
  win(0, SLAB, 3.6, 2.44, { doors: 4 })
  // a lamp by the doors and a little wall vent, as in the photos
  b.prism("trim", R(-2.55, 1.6, -2.42, 1.75, -0.03), v3(0, 0, 1), 0.03)

  // ---- garden: beds of clipped box either side of the patio, a path, the fence -----
  let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const bed = (xa: number, xb: number, n: number) => {
    b.prism("mulch", [v3(xa, 0.03, -0.95), v3(xb, 0.03, -0.95), v3(xb, 0.03, -0.02), v3(xa, 0.03, -0.02)], Vector3.Up(), 0.05, 1)
    for (let k = 0; k < n; k++) {
      const x = xa + 0.45 + ((xb - xa - 0.9) * k) / Math.max(1, n - 1)
      const r = 0.36 + rnd() * 0.08
      b.blob("shrub", v3(x, r * 0.85, -0.5), v3(r * 0.85, r * 0.78, r * 0.85), 12)
      shrubs.push([x, r * 0.85, -0.5, r])
    }
  }
  bed(-8.95, -2.65, 8)
  bed(2.75, 4.6, 2)
  // paved path along the bed, from the patio round the left of the house
  b.prism("concrete", [v3(-10.5, 0.02, -1.85), v3(-2.65, 0.02, -1.85), v3(-2.65, 0.02, -0.95), v3(-10.5, 0.02, -0.95)], Vector3.Up(), 0.04, 1)
  // fence down the right-hand side of the garden, and across the back of the house
  const fence = (a: Vector3, c: Vector3, out: Vector3) => {
    b.prism("fence", [a, c, c.add(v3(0, 1.83, 0)), a.add(v3(0, 1.83, 0))], out, 0.03, 1)
    b.bar("fencecap", a.add(v3(0, 1.86, 0)), c.add(v3(0, 1.86, 0)), 0.06, 0.12, Vector3.Up(), 0.01)
    const len = Vector3.Distance(a, c), n = Math.ceil(len / 2.4)
    for (let i = 0; i <= n; i++) {
      const p = Vector3.Lerp(a, c, i / n)
      b.bar("fencecap", p.add(out.scale(0.05)), p.add(v3(0, 1.95, 0)).add(out.scale(0.05)), 0.1, 0.1, out, 0.01)
    }
  }
  fence(v3(8, 0, 0.6), v3(8, 0, -16), v3(-1, 0, 0))
  fence(v3(XR, 0, 0.6), v3(8, 0, 0.6), v3(0, 0, -1))

  // trees over the fence on the right, and one far off to the left: trunks here, leaves as cards
  const trees: Tree[] = [[9.6, -2.5, 11], [11.5, 4, 12.5], [10, -10, 9], [-16, -9, 8.5], [-14, 6, 10]]
  for (const [tx, tz, h] of trees) {
    b.lathe("bark", v3(tx, 0, tz), [[0, 0], [0.28, 0], [0.2, h * 0.4], [0.12, h * 0.7], [0, h * 0.72]], 12)
  }
  return { b, shrubs, trees }
}
