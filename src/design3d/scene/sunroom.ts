/**
 * SUNROOM BUILDER
 * ---------------
 * Turns a design (style, size, walls, roof, door) into frame members, glass,
 * panels and roof, all in metres. The house wall is the plane z = 0 and the
 * room projects towards -z. The patio slab top is y = 0.
 *
 * Every style uses the same wall builder over a plan outline, so a new style
 * is mostly a new outline plus a roof.
 */
import { Vector3 } from "@babylonjs/core/Maths/math.vector"
import { KINDS, type Furn } from "@/design3d/lib/furniture"
import { Batch, offset2D } from "./geometry"
import type { DoorType, Unit, WallKey } from "@/design3d/lib/walls"

export * from "./shape"
import { D, FT, IN, planOutline, wallSegments, type RoofKind, type RoomSpec, type WallSystem } from "./shape"

export type RoomInfo = {
  /** Outline of the room in plan, from house to house: [x, z][] */
  outline: [number, number][]
  /** Highest point, for camera framing */
  top: number
  W: number
  P: number
  /** The editable walls, for highlighting: ends in plan, unit widths (m), top heights */
  walls: { key: WallKey; a: [number, number]; b: [number, number]; units: number[]; top: [number, number] }[]
}

type Seg = { a: [number, number]; b: [number, number]; solid: boolean; units: Unit[] | null; key: WallKey | null }


export function buildRoom(spec: RoomSpec): { batch: Batch; info: RoomInfo } {
  const batch = new Batch()
  const W = spec.width * FT
  const P = spec.projection * FT
  const H = D.wallH

  const outline = planOutline(spec)

  // ---- heights ---------------------------------------------------------------
  const studioPitch = Math.atan(Math.min(Math.tan((11 * Math.PI) / 180), 0.75 / P))
  const studioTop = (z: number) => H + (z + P) * Math.tan(studioPitch) // z = -P → H, z = 0 → back height
  const wallTop = (x: number, z: number) => (spec.styleId === "studio" ? studioTop(z) : H) + 0 * x

  // ---- walls ------------------------------------------------------------------
  const segs: Seg[] = []
  const nSeg = outline.length - 1
  const keys = wallSegments(spec.styleId, nSeg)
  for (let k = 0; k < nSeg; k++) {
    const isSide = k === 0 || k === nSeg - 1
    const key = keys[k] ?? null
    segs.push({
      a: outline[k],
      b: outline[k + 1],
      solid: spec.wallSystem === "solidsides" && isSide && !spec.units?.[key!]?.some((u) => u.kind === "door"),
      units: key ? (spec.units?.[key] ?? null) : null,
      key,
    })
  }
  const knee = spec.wallSystem === "kneewall"

  for (const s of segs) wall(batch, s, wallTop, knee)
  // base rail: the aluminium angle that finishes each wall where it meets the floor slab
  for (const s of segs) {
    const n = segNormal(s.a, s.b).scale(D.depth / 2 + 0.008)
    batch.bar("pipe", new Vector3(s.a[0], 0.03, s.a[1]).add(n), new Vector3(s.b[0], 0.03, s.b[1]).add(n), 0.06, 0.016, n, 0.004)
  }
  const walls: RoomInfo["walls"] = segs
    .filter((s) => s.key)
    .map((s) => {
      const L = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1])
      const units = s.units ? s.units.map((u) => u.w * IN) : [L]
      const scale = L / units.reduce((a, b) => a + b, 0)
      return { key: s.key!, a: s.a, b: s.b, units: units.map((w) => w * scale), top: [wallTop(s.a[0], s.a[1]), wallTop(s.b[0], s.b[1])] }
    })

  // corner posts (where wall segments meet) and the wall jambs at the house
  for (let k = 0; k <= nSeg; k++) {
    const [x, z] = outline[k]
    const top = wallTop(x, z)
    const nPrev = k > 0 ? segNormal(outline[k - 1], outline[k]) : null
    const nNext = k < nSeg ? segNormal(outline[k], outline[k + 1]) : null
    const n = (nPrev && nNext ? nPrev.add(nNext) : (nPrev ?? nNext)!).normalize()
    const w = k === 0 || k === nSeg ? D.post * 0.9 : D.post * 1.15
    batch.bar("frame", new Vector3(x, 0, z), new Vector3(x, top, z), w, w, n, 0.012)
  }

  // ---- floor ------------------------------------------------------------------
  const inner = offset2D(outline.slice(), D.depth / 2).map(([x, z]) => new Vector3(x, D.floorT, z))
  batch.prism("floor", inner, Vector3.Up(), D.floorT, 1)

  // ---- roof -------------------------------------------------------------------
  let top = H
  if (spec.styleId === "studio") top = studioRoof(batch, W, P, H, studioPitch, spec.roof)
  if (spec.styleId === "cathedral") top = cathedralRoof(batch, W, P, H, spec.roof, spec.wallSystem)
  if (spec.styleId === "victorian") top = victorianRoof(batch, outline, W, P, H, spec.roof)

  furnish(batch, spec.furniture ?? [])

  return { batch, info: { outline, top, W, P, walls } }
}


// ============================================================================
// WALLS
// ============================================================================

function segNormal(a: [number, number], b: [number, number]) {
  // outward normal for an outline running house → front → house (clockwise in plan seen from above)
  const dx = b[0] - a[0], dz = b[1] - a[1]
  const l = Math.hypot(dx, dz)
  return new Vector3(dz / l, 0, -dx / l)
}

function wall(batch: Batch, s: Seg, top: (x: number, z: number) => number, knee: boolean) {
  const [ax, az] = s.a, [bx, bz] = s.b
  const L = Math.hypot(bx - ax, bz - az)
  const u = new Vector3((bx - ax) / L, 0, (bz - az) / L)
  const n = segNormal(s.a, s.b)
  const at = (t: number, y: number) => new Vector3(ax + u.x * t, y, az + u.z * t)
  const topAt = (t: number) => top(ax + u.x * t, az + u.z * t)

  // mullion positions along the wall: from the layout, or about 1 m bays
  const cuts: number[] = [0]
  const doors: { t0: number; t1: number; type: DoorType; w: number }[] = []
  if (s.units?.length) {
    const scale = L / s.units.reduce((a, b) => a + b.w, 0)
    let t = 0
    for (const un of s.units) {
      const t1 = t + un.w * scale
      if (un.kind === "door") doors.push({ t0: t, t1, type: un.door, w: un.w })
      cuts.push(t1)
      t = t1
    }
    cuts[cuts.length - 1] = L
  } else {
    const nb = Math.max(1, Math.round(L / 1.0))
    for (let k = 1; k < nb; k++) cuts.push((L * k) / nb)
    cuts.push(L)
  }
  const doorAt = (c0: number) => doors.find((d) => Math.abs(d.t0 - c0) < 1e-6)

  const inset = D.post * 0.55
  // base sill and header follow the wall
  batch.bar("frame", at(0, D.sill / 2), at(L, D.sill / 2), D.sill, D.depth, n)
  batch.bar("frame", at(0, topAt(0) - D.header / 2), at(L, topAt(L) - D.header / 2), D.header, D.depth, n)

  // mullions
  for (let k = 1; k < cuts.length - 1; k++) {
    const t = cuts[k]
    batch.bar("frame", at(t, D.sill), at(t, topAt(t) - D.header), D.mull, D.depth, n, 0.01)
  }

  if (s.solid) {
    // insulated solid wall: panel over the whole wall, a little proud of the frame
    const poly = [at(inset, D.sill), at(L - inset, D.sill), at(L - inset, topAt(L - inset) - D.header), at(inset, topAt(inset) - D.header)]
    batch.prism("panel", poly.map((p) => p.add(n.scale(0.02))), n, 0.05)
    // fine panel seams
    for (let t = 0.6; t < L - 0.3; t += 0.6) batch.bar("frame", at(t, D.sill), at(t, topAt(t) - D.header), 0.012, D.depth * 0.6, n, 0.003)
    return
  }

  // rails across the whole wall
  if (knee) {
    for (let k = 0; k < cuts.length - 1; k++) if (!doorAt(cuts[k])) batch.bar("frame", at(cuts[k], D.kneeH), at(cuts[k + 1], D.kneeH), D.mull, D.depth, n, 0.01)
  }
  batch.bar("frame", at(0, D.transomH), at(L, D.transomH), D.mull, D.depth, n, 0.01)

  for (let k = 0; k < cuts.length - 1; k++) {
    const t0 = cuts[k] + (k === 0 ? inset : D.mull / 2)
    const t1 = cuts[k + 1] - (k === cuts.length - 2 ? inset : D.mull / 2)
    const dr = doorAt(cuts[k])
    const mid = (t0 + t1) / 2
    if (dr) {
      doorUnit(batch, at, n, t0, t1, dr.type, dr.w)
    } else {
      const lo = knee ? D.kneeH + D.mull / 2 : D.sill
      if (knee) {
        const kp = [at(t0, D.sill), at(t1, D.sill), at(t1, D.kneeH - D.mull / 2), at(t0, D.kneeH - D.mull / 2)]
        batch.prism("panel", kp.map((p) => p.add(n.scale(0.012))), n, 0.04)
      }
      // window: glass with a sliding sash meeting rail
      batch.pane("glass", [at(t0, lo), at(t1, lo), at(t1, D.transomH - D.mull / 2), at(t0, D.transomH - D.mull / 2)])
      batch.bar("frame", at(mid, lo), at(mid, D.transomH - D.mull / 2), D.sash, D.depth * 0.7, n, 0.006)
      // sash frames, slightly lighter members around each sliding panel
      batch.bar("frame", at(t0 + 0.01, lo + 0.02), at(t1 - 0.01, lo + 0.02), D.sash, D.depth * 0.6, n, 0.006)
    }
    // transom glass above
    const hiA = topAt(t0) - D.header, hiB = topAt(t1) - D.header
    if (Math.min(hiA, hiB) > D.transomH + D.mull) {
      batch.pane("glass", [at(t0, D.transomH + D.mull / 2), at(t1, D.transomH + D.mull / 2), at(t1, hiB), at(t0, hiA)])
    }
  }
}

function doorUnit(batch: Batch, at: (t: number, y: number) => Vector3, n: Vector3, t0: number, t1: number, kind: DoorType, widthIn: number) {
  const leaves = { single: 1, french: 2, patio: 2, quad: 4, bifold: widthIn >= 144 ? 4 : 3 }[kind]
  const w = (t1 - t0) / leaves
  const y0 = D.sill, y1 = D.doorH - D.mull / 2
  const swing = kind === "single" || kind === "french"
  for (let k = 0; k < leaves; k++) {
    const a = t0 + w * k, b = a + w
    const st = swing ? 0.11 : kind === "bifold" ? 0.06 : 0.07 // stile width
    const rail = swing ? 0.2 : 0.09
    // sliding leaves sit on two tracks: alternate leaves slightly in and out
    const off = kind === "patio" || kind === "quad" ? n.scale((k % 2 ? -1 : 1) * 0.012) : Vector3.Zero()
    const A = (t: number, y: number) => at(t, y).add(off)
    batch.bar("frame", A(a + st / 2, y0), A(a + st / 2, y1), st, D.depth * 0.8, n, 0.008)
    batch.bar("frame", A(b - st / 2, y0), A(b - st / 2, y1), st, D.depth * 0.8, n, 0.008)
    batch.bar("frame", A(a, y0 + rail / 2), A(b, y0 + rail / 2), rail, D.depth * 0.8, n, 0.008)
    batch.bar("frame", A(a, y1 - st / 2), A(b, y1 - st / 2), st, D.depth * 0.8, n, 0.008)
    batch.pane("glass", [A(a + st, y0 + rail), A(b - st, y0 + rail), A(b - st, y1 - st), A(a + st, y1 - st)])
  }
  // ---- door furniture -------------------------------------------------------
  // a brushed-aluminium threshold across the opening
  batch.bar("brushed", at(t0, 0.014), at(t1, 0.014), 0.028, D.depth * 1.25, Vector3.Up(), 0.004)
  const face = D.depth * 0.4 + 0.004 // just proud of the leaf, on each side
  if (swing) {
    // lever handles with a long backplate, inside and out; three hinges on each leaf's hinge edge
    const leafs = kind === "single" ? [{ lock: t1 - 0.075, hinge: t0 + 0.02, dir: -1 }] : [
      { lock: (t0 + t1) / 2 - 0.075, hinge: t0 + 0.02, dir: -1 },
      { lock: (t0 + t1) / 2 + 0.075, hinge: t1 - 0.02, dir: 1 },
    ]
    for (const L of leafs) {
      for (const side of [1, -1]) {
        const f = n.scale(side * face)
        batch.bar("brushed", at(L.lock, 0.94).add(f), at(L.lock, 1.18).add(f), 0.034, 0.012, n.scale(side), 0.006) // backplate
        const pivot = at(L.lock, 1.1).add(n.scale(side * (face + 0.006)))
        const out = pivot.add(n.scale(side * 0.05))
        batch.bar("brushed", pivot, out, 0.02, 0.02, Vector3.Up(), 0.009) // spindle boss
        batch.bar("brushed", out, at(L.lock + L.dir * 0.13, 1.1).add(n.scale(side * (face + 0.056))), 0.02, 0.016, Vector3.Up(), 0.007) // lever
      }
      for (const y of [0.25, 1.05, 1.8]) batch.bar("brushed", at(L.hinge, y).add(n.scale(face)), at(L.hinge, y + 0.1).add(n.scale(face)), 0.018, 0.018, n, 0.0085)
    }
  } else {
    // sliding and folding doors: a tall D-pull on the opening edge of the leaves that move
    const pulls = kind === "patio" ? [t0 + w - 0.06] : kind === "quad" ? [t0 + w * 2 - 0.06, t0 + w * 2 + 0.06] : [t1 - 0.09]
    for (const t of pulls)
      for (const side of [1, -1]) {
        const f = n.scale(side * face)
        const top = at(t, 1.22).add(f), bot = at(t, 0.86).add(f)
        const o = n.scale(side * 0.045)
        batch.bar("brushed", top, top.add(o), 0.016, 0.016, Vector3.Up(), 0.0075) // standoffs
        batch.bar("brushed", bot, bot.add(o), 0.016, 0.016, Vector3.Up(), 0.0075)
        batch.bar("brushed", bot.add(o), top.add(o), 0.022, 0.022, n, 0.0105) // the grip
      }
  }
}

// ============================================================================
// ROOFS
// ============================================================================

const v3 = (x: number, y: number, z: number) => new Vector3(x, y, z)

/** A round downpipe down a path of points (top to bottom), with a ball at each bend and wall brackets. */
function downpipe(batch: Batch, pts: Vector3[], wallN: Vector3) {
  const r = 0.032
  for (let k = 0; k < pts.length - 1; k++) batch.bar("pipe", pts[k], pts[k + 1], r * 2, r * 2, wallN, r * 0.98)
  for (let k = 1; k < pts.length - 1; k++) batch.blob("pipe", pts[k], v3(r, r, r), 8)
  // brackets clamping the straight drop to the wall
  const a = pts[pts.length - 3], b = pts[pts.length - 2]
  for (const f of [0.25, 0.75]) {
    const p = Vector3.Lerp(a, b, f)
    batch.bar("pipe", p.add(v3(0, -0.02, 0)), p.add(v3(0, 0.02, 0)), r * 2.5, r * 2.5, wallN, r * 1.2)
  }
}

/** A box gutter from a to b (`out` points away from the room), with end caps and a lip. */
function gutter(batch: Batch, a: Vector3, b: Vector3, y: number, out: Vector3) {
  const A = v3(a.x, y, a.z), B = v3(b.x, y, b.z)
  batch.bar("pipe", A, B, 0.1, 0.11, out, 0.012) // body
  batch.bar("pipe", A.add(out.scale(0.055)).add(v3(0, 0.05, 0)), B.add(out.scale(0.055)).add(v3(0, 0.05, 0)), 0.018, 0.022, out, 0.008) // rolled front lip
  const u = B.subtract(A).normalize()
  for (const [p, sgn] of [[A, -1], [B, 1]] as const) batch.bar("pipe", p, p.add(u.scale(sgn * 0.012)), 0.112, 0.122, out, 0.006) // end caps
}

function studioRoof(batch: Batch, W: number, P: number, H: number, pitch: number, kind: RoofKind) {
  const glass = kind === "glass"
  const o = glass ? 0.07 : D.overhang
  const tan = Math.tan(pitch)
  const yAt = (z: number) => H + (z + P) * tan
  // slab corners (top surface), overhanging the front and sides
  const z0 = 0, z1 = -P - o
  const xl = -W / 2 - o * 0.6, xr = W / 2 + o * 0.6
  const lift = glass ? 0.07 : D.roofT
  const up = new Vector3(0, 1, tan).normalize() // roof normal points up and slightly towards the house
  const corners = [v3(xl, yAt(z0) + lift, z0), v3(xr, yAt(z0) + lift, z0), v3(xr, yAt(z1) + lift, z1), v3(xl, yAt(z1) + lift, z1)]
  if (kind === "panel") {
    batch.prism("roof", corners, up, D.roofT, 1)
    // standing seams every 0.6 m
    for (let x = xl + 0.3; x < xr - 0.15; x += 0.61) batch.bar("roof", v3(x, yAt(z0) + lift + 0.012, z0 - 0.02), v3(x, yAt(z1) + lift + 0.012, z1 + 0.02), 0.025, 0.025, up, 0.008)
    // ceiling underside
  } else {
    // glass roof: rafters, glazing, ridge plate
    const nR = Math.max(3, Math.round(W / 0.8))
    for (let k = 0; k <= nR; k++) {
      const x = -W / 2 + (W * k) / nR
      batch.bar("frame", v3(x, yAt(z0) + 0.08, z0), v3(x, yAt(z1) + 0.08, z1 + 0.05), 0.06, 0.13, up, 0.012)
    }
    const reach = 0.06
    batch.pane("roofglass", [v3(-W / 2, yAt(z0) + 0.11, z0), v3(W / 2, yAt(z0) + 0.11, z0), v3(W / 2, yAt(-P - reach) + 0.11, -P - reach), v3(-W / 2, yAt(-P - reach) + 0.11, -P - reach)])
    // front eave beam on the wall head: carries the rafters and the glass edge, so there is no gap
    batch.bar("frame", v3(xl, H + 0.05, -P - 0.02), v3(xr, H + 0.05, -P - 0.02), 0.13, 0.13, v3(0, 0, -1), 0.015)
    // and along the two sides
    for (const sx of [-1, 1]) batch.bar("frame", v3(sx * (W / 2 + 0.02), yAt(0) + 0.06, 0.02), v3(sx * (W / 2 + 0.02), yAt(-P) + 0.06, -P - 0.02), 0.12, 0.1, v3(sx, 0, 0), 0.015)
    // glazing-bar caps over each rafter
    for (let k = 0; k <= nR; k++) {
      const x = -W / 2 + (W * k) / nR
      batch.bar("pipe", v3(x, yAt(z0) + 0.135, z0), v3(x, yAt(-P - reach) + 0.135, -P - reach), 0.05, 0.022, up, 0.009)
    }
    batch.bar("frame", v3(xl, yAt(0) + 0.12, -0.05), v3(xr, yAt(0) + 0.12, -0.05), 0.1, 0.12, Vector3.Forward().scale(-1), 0.015)
  }
  // gutter along the front, with a downpipe at each end
  const gy = yAt(z1) + lift / 2 - 0.03, gz = z1 - 0.06
  gutter(batch, v3(xl, 0, gz), v3(xr, 0, gz), gy, v3(0, 0, -1))
  for (const sx of [-1, 1]) {
    const x = sx * (W / 2 - 0.16), pz = -P - 0.06
    downpipe(batch, [v3(x, gy - 0.04, gz), v3(x, gy - 0.2, gz), v3(x, gy - 0.34, pz), v3(x, 0.14, pz), v3(x, 0.05, pz - 0.09)], v3(0, 0, -1))
  }
  // flashing at the house
  batch.bar("frame", v3(xl, yAt(0) + lift + 0.05, -0.04), v3(xr, yAt(0) + lift + 0.05, -0.04), 0.1, 0.06, v3(0, 0, -1), 0.01)
  return yAt(0) + lift + 0.1
}

function cathedralRoof(batch: Batch, W: number, P: number, H: number, kind: RoofKind, walls: WallSystem) {
  const pitch = Math.min((22 * Math.PI) / 180, Math.atan((3.5 - H) / (W / 2)))
  const tan = Math.tan(pitch)
  const R = H + (W / 2) * tan // ridge height at the wall plane
  const glass = kind === "glass"
  const o = glass ? 0.07 : D.overhang
  const lift = glass ? 0.07 : D.roofT
  const zf = -P - o * 0.9 // gable overhang
  const ex = W / 2 + o // eave overhang
  const eaveY = H - o * tan
  for (const s of [-1, 1]) {
    const up = new Vector3(-s * Math.sin(pitch), Math.cos(pitch), 0)
    const quad = [v3(0, R + lift, 0), v3(0, R + lift, zf), v3(s * ex, eaveY + lift, zf), v3(s * ex, eaveY + lift, 0)]
    if (kind === "panel") {
      batch.prism("roof", quad, up, D.roofT, 1)
      for (let z = -0.3; z > zf + 0.15; z -= 0.61) batch.bar("roof", v3(0, R + lift + 0.012, z), v3(s * ex, eaveY + lift + 0.012, z), 0.025, 0.025, up, 0.008)
    } else {
      const nR = Math.max(3, Math.round(P / 0.75))
      for (let k = 0; k <= nR; k++) {
        const z = -(P * k) / nR
        batch.bar("frame", v3(0, R + 0.08, z), v3(s * (W / 2 + 0.05), H + 0.06, z), 0.06, 0.12, up, 0.012)
      }
      // the glass runs down past the wall line and lands on the eave beam, so there is no gap
      const reach = 0.06
      batch.pane("roofglass", [v3(0, R + 0.1, 0), v3(0, R + 0.1, -P), v3(s * (W / 2 + reach), H + 0.1 - reach * tan, -P), v3(s * (W / 2 + reach), H + 0.1 - reach * tan, 0)])
      // eave beam: sits on the wall head along the side, carries the rafters and the glass edge
      batch.bar("frame", v3(s * (W / 2 + 0.02), H + 0.045, 0.02), v3(s * (W / 2 + 0.02), H + 0.045, -P - 0.06), 0.13, 0.13, v3(s, 0, 0), 0.015)
      // glazing-bar caps: the slim cover strip that clamps the glass along each rafter
      for (let k = 0; k <= nR; k++) {
        const z = -(P * k) / nR
        batch.bar("pipe", v3(0, R + 0.122, z), v3(s * (W / 2 + reach), H + 0.122 - reach * tan, z), 0.05, 0.022, up, 0.009)
      }
    }
    // eave gutter (outside the beam on a glass roof), and a downpipe at its front end
    const gx = glass ? W / 2 + 0.14 : ex + 0.03
    const gy = eaveY + lift / 2 - 0.02
    gutter(batch, v3(s * gx, 0, 0.02), v3(s * gx, 0, zf), gy, v3(s, 0, 0))
    const px = s * (W / 2 + 0.06), pz = -P + 0.16
    downpipe(batch, [v3(s * gx, gy - 0.04, pz), v3(s * gx, gy - 0.2, pz), v3(px, gy - 0.36, pz), v3(px, 0.14, pz), v3(px + s * 0.09, 0.05, pz)], v3(s, 0, 0))
    // flashing where the roof meets the house wall
    batch.bar("pipe", v3(0, R + lift + 0.07, 0.03), v3(s * (ex + 0.02), eaveY + lift + 0.05, 0.03), 0.16, 0.03, v3(0, 0, -1), 0.006)
    // gable fascia (barge board)
    batch.bar("frame", v3(0, R + lift + 0.02, zf - 0.03), v3(s * (ex + 0.02), eaveY + lift + 0.02, zf - 0.03), 0.2, 0.05, v3(0, 0, -1), 0.012)
  }
  // ridge cap, finished with an end cap at the gable
  batch.bar("frame", v3(0, R + lift + 0.04, 0), v3(0, R + lift + 0.04, zf - 0.02), 0.12, 0.08, Vector3.Up(), 0.03)
  batch.bar("pipe", v3(0, R + lift + 0.04, zf - 0.02), v3(0, R + lift + 0.04, zf - 0.034), 0.14, 0.1, Vector3.Up(), 0.035)

  // gable end: glass triangle in the front wall, mullions run up to the rafters
  const nG = Math.max(2, Math.round(W / 1.0))
  const gy = (x: number) => R - Math.abs(x) * tan - 0.1
  batch.bar("frame", v3(-W / 2, H - 0.05, -P), v3(0, R - 0.08, -P), 0.12, D.depth, v3(0, 0, -1), 0.015)
  batch.bar("frame", v3(W / 2, H - 0.05, -P), v3(0, R - 0.08, -P), 0.12, D.depth, v3(0, 0, -1), 0.015)
  for (let k = 1; k < nG; k++) {
    const x = -W / 2 + (W * k) / nG
    if (gy(x) > H + 0.05) batch.bar("frame", v3(x, H, -P), v3(x, gy(x), -P), D.mull, D.depth, v3(0, 0, -1), 0.01)
  }
  void walls
  batch.pane("glass", [v3(-W / 2 + 0.1, H + 0.01, -P), v3(W / 2 - 0.1, H + 0.01, -P), v3(0, R - 0.14, -P)])
  return R + lift + 0.1
}

function victorianRoof(batch: Batch, outline: [number, number][], W: number, P: number, H: number, kind: RoofKind) {
  const pitch = Math.min((24 * Math.PI) / 180, Math.atan((3.5 - H) / (W / 2)))
  const tan = Math.tan(pitch)
  const R = H + (W / 2) * tan
  const zE = Math.min(-0.35, -(P - W / 2)) // ridge end, hips run from here
  const E = v3(0, R, zE), R0 = v3(0, R, 0)
  const o = kind === "glass" ? 0.07 : D.overhang
  const pts = outline
  const n = pts.length
  const lift = kind === "glass" ? 0.07 : D.roofT
  const faces: Vector3[][] = []
  // left side face (house → first corner) and right side face
  const yE = H
  faces.push([v3(pts[0][0], yE, 0), v3(pts[1][0], yE, pts[1][1]), E, R0])
  for (let k = 1; k < n - 2; k++) faces.push([v3(pts[k][0], yE, pts[k][1]), v3(pts[k + 1][0], yE, pts[k + 1][1]), E])
  faces.push([v3(pts[n - 2][0], yE, pts[n - 2][1]), v3(pts[n - 1][0], yE, 0), R0, E])

  for (const f of faces) {
    // push the eave edge out and down to make the overhang
    const c = f.slice(2).reduce((a, b) => a.add(b), Vector3.Zero()).scale(1 / (f.length - 2))
    const eA = f[0], eB = f[1]
    const mid = eA.add(eB).scale(0.5)
    const outDir = mid.subtract(new Vector3(c.x, mid.y, c.z))
    outDir.y = 0
    outDir.normalize()
    const drop = o * tan
    const grow = (p: Vector3) => p.add(outDir.scale(o)).add(new Vector3(0, -drop, 0))
    const poly = [grow(eA), grow(eB), ...f.slice(2)].map((p) => p.add(new Vector3(0, lift, 0)))
    // keep the house edge on the wall plane
    for (const p of poly) if (p.z > 0) p.z = 0
    let up = Vector3.Cross(poly[1].subtract(poly[0]), poly[2].subtract(poly[0])).normalize()
    if (up.y < 0) up = up.scale(-1)
    if (kind === "panel") batch.prism("roof", poly, up, D.roofT, 1)
    else {
      batch.pane("roofglass", poly.map((p) => p.add(new Vector3(0, -lift + 0.1, 0))))
      // glazing bars from the eave to the apex
      const apex = f[2]
      const nb = Math.max(1, Math.round(eA.subtract(eB).length() / 0.7))
      for (let k = 0; k <= nb; k++) {
        const p = Vector3.Lerp(eA, eB, k / nb)
        batch.bar("frame", p.add(new Vector3(0, 0.06, 0)), (f.length === 4 ? Vector3.Lerp(f[3], f[2], k / nb) : apex).add(new Vector3(0, 0.08, 0)), 0.05, 0.1, up, 0.01)
      }
    }
    // gutter along the eave
    batch.bar("frame", poly[0].add(outDir.scale(0.03)).add(new Vector3(0, -lift / 2, 0)), poly[1].add(outDir.scale(0.03)).add(new Vector3(0, -lift / 2, 0)), lift + 0.06, 0.1, outDir, 0.02)
  }
  // ridge and hips
  batch.bar("frame", R0.add(new Vector3(0, lift + 0.04, 0)), E.add(new Vector3(0, lift + 0.04, 0)), 0.12, 0.08, Vector3.Up(), 0.03)
  for (let k = 1; k < n - 1; k++) {
    const c = v3(pts[k][0], H + lift, pts[k][1])
    batch.bar("frame", c, E.add(new Vector3(0, lift + 0.03, 0)), 0.1, 0.07, Vector3.Up(), 0.025)
  }
  // finial
  batch.bar("frame", E.add(new Vector3(0, lift, 0)), E.add(new Vector3(0, lift + 0.35, 0)), 0.035, 0.035, Vector3.Forward(), 0.016)
  batch.bar("frame", E.add(new Vector3(0, lift + 0.24, 0)), E.add(new Vector3(0, lift + 0.3, 0)), 0.08, 0.08, Vector3.Forward(), 0.035)
  return R + lift + 0.4
}

// ============================================================================
// FURNITURE (so the room reads as a room, not a cage)
// ============================================================================

export function furnish(batch: Batch, items: Furn[]) {
  const fy = D.floorT
  for (const f of items) {
    const a = (f.rot * Math.PI) / 180
    const c = Math.cos(a), sn = Math.sin(a)
    // local (x across, z front-to-back, front = -z) → room
    const at = (lx: number, ly: number, lz: number) => v3(f.x + lx * c - lz * sn, fy + ly, f.z + lx * sn + lz * c)
    const front = v3(sn, 0, -c)
    const across = v3(c, 0, sn)
    /** an upright block centred at (lx, ly, lz); a large r makes it soft, like upholstery */
    const box = (key: string, lx: number, ly: number, lz: number, sx: number, sy: number, sz: number, r = 0.04) => batch.bar(key, at(lx, ly - sy / 2, lz), at(lx, ly + sy / 2, lz), sx, sz, front, r)
    /** a cushion that leans: from (y0, z0) at its foot to (y1, z1) at its head */
    const lean = (key: string, lx: number, y0: number, z0: number, y1: number, z1: number, sx: number, sz: number, r: number) => batch.bar(key, at(lx, y0, z0), at(lx, y1, z1), sx, sz, front, r)
    /** a turned (round) piece standing at (lx, lz) */
    const turn = (key: string, lx: number, lz: number, y: number, prof: [number, number][], seg = 28) => batch.lathe(key, at(lx, y, lz), prof, seg)
    /** a tapered round leg */
    const leg = (lx: number, lz: number, h: number, top = 0.022, bot = 0.013, y = 0, key = "wood") => turn(key, lx, lz, y, [[0, 0], [bot, 0], [top, h], [0, h]], 12)
    const flat = (key: string, w: number, d: number, h = 0.012) => batch.prism(key, [at(-w / 2, h, -d / 2), at(w / 2, h, -d / 2), at(w / 2, h, d / 2), at(-w / 2, h, d / 2)], Vector3.Up(), h)
    const corners = (w: number, d: number, inset: number, fn: (x: number, z: number) => void, oz = 0) => {
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) fn(x * (w / 2 - inset), oz + z * (d / 2 - inset))
    }

    /** Upholstered seating: a plinth on short tapered legs, plump seat and back cushions, rounded arms. */
    const seating = (sw: number, sd: number, seats: number, pillows: string[]) => {
      const arm = 0.17, inner = sw - arm * 2, cw = inner / seats
      box("fabric", 0, 0.28, 0, sw - 0.02, 0.2, sd - 0.04, 0.05) // plinth
      corners(sw, sd, 0.1, (x, z) => leg(x, z, 0.18, 0.02, 0.014))
      box("fabric", 0, 0.6, sd / 2 - 0.1, inner + 0.02, 0.46, 0.18, 0.07) // back frame
      for (const sx of [-1, 1]) box("fabric", sx * (sw / 2 - arm / 2), 0.52, 0, arm, 0.3, sd - 0.02, 0.075) // arms, rounded on top
      for (let k = 0; k < seats; k++) {
        const x = -inner / 2 + cw * (k + 0.5)
        box("cushion", x, 0.46, -0.07, cw - 0.012, 0.17, sd - 0.26, 0.075) // seat cushion
        lean("cushion", x, 0.5, sd / 2 - 0.22, 0.88, sd / 2 - 0.15, cw - 0.02, 0.2, 0.09) // back cushion, leaning back
      }
      pillows.forEach((key, i) => {
        const sx = i === 0 ? -1 : 1
        lean(key, sx * (inner / 2 - 0.2), 0.56, sd / 2 - 0.34, 0.9, sd / 2 - 0.26, 0.4, 0.13, 0.06)
      })
    }

    switch (f.kind) {
      case "sofa":
        seating(KINDS.sofa.w, 0.9, 3, ["accent", "accent2"])
        break
      case "loveseat":
        seating(KINDS.loveseat.w, 0.88, 2, ["accent"])
        break
      case "armchair":
        seating(0.82, 0.8, 1, [])
        break
      case "coffee":
        // round top with a softened edge, on a tapered drum
        turn("wood", 0, 0, 0, [[0, 0], [0.19, 0], [0.2, 0.015], [0.16, 0.06], [0.14, 0.4], [0, 0.4]])
        turn("wood", 0, 0, 0.4, [[0, 0], [0.43, 0], [0.447, 0.008], [0.452, 0.02], [0.447, 0.032], [0.43, 0.04], [0, 0.04]], 40)
        // a vase and two books on top
        turn("ceramic", 0.16, -0.06, 0.44, [[0, 0], [0.05, 0], [0.065, 0.06], [0.05, 0.15], [0.03, 0.2], [0.035, 0.22], [0, 0.22]])
        box("accent", -0.14, 0.457, 0.06, 0.26, 0.035, 0.19, 0.006)
        box("rug", -0.13, 0.49, 0.05, 0.22, 0.03, 0.16, 0.006)
        break
      case "side":
        turn("wood", 0, 0, 0, [[0, 0], [0.16, 0], [0.165, 0.012], [0.15, 0.025], [0.03, 0.04], [0.025, 0.52], [0, 0.52]])
        turn("wood", 0, 0, 0.52, [[0, 0], [0.215, 0], [0.23, 0.012], [0.215, 0.03], [0, 0.03]], 36)
        turn("ceramic", 0.06, 0, 0.55, [[0, 0], [0.04, 0], [0.045, 0.1], [0.025, 0.14], [0, 0.14]])
        break
      case "rug":
      case "rugL": {
        const { w, d } = KINDS[f.kind]
        flat("rugEdge", w, d, 0.012) // woven border
        flat("rug", w - 0.18, d - 0.18, 0.017)
        break
      }
      case "dining": {
        box("wood", 0, 0.74, 0, 1.6, 0.036, 0.9, 0.012) // top
        box("wood", 0, 0.7, 0, 1.4, 0.05, 0.72, 0.006) // apron
        corners(1.5, 0.82, 0.04, (x, z) => leg(x, z, 0.72, 0.03, 0.02))
        turn("ceramic", 0, 0, 0.758, [[0, 0], [0.08, 0], [0.12, 0.05], [0.13, 0.06], [0, 0.06]]) // bowl
        for (const x of [-0.5, 0, 0.5]) {
          diningChair(x, -0.7, 1)
          diningChair(x, 0.7, -1)
        }
        break
      }
      case "chair":
        diningChair(0, 0, 1)
        break
      case "tv":
        box("wood", 0, 0.34, 0, 1.6, 0.44, 0.42, 0.012) // unit
        for (const x of [-0.39, 0.39]) box("wood", x, 0.34, -0.213, 0.76, 0.38, 0.006, 0.002) // two door fronts
        box("lamp", 0, 0.34, -0.212, 0.012, 0.38, 0.004, 0.001) // the gap between them
        corners(1.6, 0.42, 0.08, (x, z) => leg(x, z, 0.12, 0.016, 0.012))
        box("lamp", 0, 0.58, 0.02, 0.32, 0.03, 0.22, 0.01) // stand
        box("lamp", 0, 0.66, 0.05, 0.05, 0.14, 0.04, 0.01)
        box("lamp", 0, 1.04, 0.03, 1.27, 0.74, 0.045, 0.01) // bezel
        box("screen", 0, 1.04, 0.005, 1.24, 0.71, 0.01, 0.004)
        break
      case "plant": {
        // a glazed pot with a rolled rim, and a fan of real leaves on fine stems
        turn("pot", 0, 0, 0, [[0, 0], [0.12, 0], [0.135, 0.02], [0.165, 0.3], [0.18, 0.31], [0.18, 0.35], [0.16, 0.35], [0.15, 0.33], [0, 0.33]], 32)
        let seed = 11
        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
        for (let k = 0; k < 22; k++) {
          const ang = (k / 22) * Math.PI * 2 + rnd() * 0.5
          const tilt = 0.25 + rnd() * 0.7 // away from upright
          const h0 = 0.36 + rnd() * 0.5
          const dir = v3(Math.cos(ang) * Math.sin(tilt), Math.cos(tilt), Math.sin(ang) * Math.sin(tilt)).normalize()
          const side = Vector3.Cross(dir, Vector3.Up()).normalize()
          const base = at(Math.cos(ang) * 0.04, h0, Math.sin(ang) * 0.04)
          batch.bar("stem", at(0, 0.33, 0), base, 0.008, 0.008, v3(0, 0, -1), 0.004)
          batch.leaf("leaf", base, dir, side, 0.3 + rnd() * 0.25, 0.1 + rnd() * 0.06, 0.5 + rnd() * 0.4)
        }
        break
      }
      case "lamp":
        turn("lamp", 0, 0, 0, [[0, 0], [0.15, 0], [0.155, 0.012], [0.14, 0.025], [0, 0.03]], 32)
        turn("lamp", 0, 0, 0.03, [[0, 0], [0.012, 0], [0.012, 1.42], [0, 1.42]], 12)
        turn("shade", 0, 0, 1.38, [[0.2, 0], [0.205, 0.004], [0.16, 0.3], [0.155, 0.304]], 36) // drum shade, open top and bottom
        break
      case "desk":
        box("wood", 0, 0.74, -0.3, 1.4, 0.035, 0.7, 0.01)
        corners(1.4, 0.7, 0.04, (x, z) => leg(x, z, 0.72, 0.024, 0.018), -0.3)
        box("lamp", 0.1, 1.0, -0.52, 0.62, 0.38, 0.025, 0.006) // monitor
        box("screen", 0.1, 1.0, -0.506, 0.59, 0.35, 0.006, 0.002)
        box("lamp", 0.1, 0.81, -0.54, 0.05, 0.12, 0.04, 0.01)
        turn("lamp", 0.1, -0.54, 0.758, [[0, 0], [0.09, 0], [0.09, 0.008], [0, 0.01]])
        // office chair: five-star base on castors, gas column, padded seat and back
        for (let k = 0; k < 5; k++) {
          const t = (k / 5) * Math.PI * 2
          const tip = at(Math.cos(t) * 0.3, 0.06, 0.35 + Math.sin(t) * 0.3)
          batch.bar("lamp", at(0, 0.08, 0.35), tip, 0.035, 0.025, Vector3.Up(), 0.01)
          batch.blob("lamp", tip.add(v3(0, -0.03, 0)), v3(0.025, 0.025, 0.025), 6)
        }
        turn("lamp", 0, 0.35, 0.06, [[0, 0], [0.025, 0], [0.025, 0.36], [0, 0.36]], 12)
        box("fabric", 0, 0.47, 0.35, 0.5, 0.08, 0.48, 0.035)
        lean("fabric", 0, 0.55, 0.58, 1.0, 0.62, 0.46, 0.06, 0.03)
        break
      case "hottub": {
        // A square acrylic spa: a slatted cabinet, a white shell with a wide rounded rim, and
        // water sitting well below the rim so you see into it, over lighter moulded seats.
        const S = 2.1, rimW = 0.2, top = 0.92, waterY = 0.74
        // the cabinet: four walls (it is hollow: the shell and water sit inside it)
        const cab = 0.78, inn = S / 2 - rimW
        for (const sgn of [-1, 1]) {
          box("tubskirt", 0, cab / 2, sgn * (S / 2 - rimW / 2), S, cab, rimW, 0.04)
          box("tubskirt", sgn * (S / 2 - rimW / 2), cab / 2, 0, rimW, cab, S - rimW * 2 + 0.02, 0.04)
        }
        // vertical cladding boards on the outside of the cabinet
        const nB = 15, bw = (S - 0.16) / nB
        for (let k = 0; k < nB; k++) {
          const t = -S / 2 + 0.08 + bw * (k + 0.5)
          box("tubboard", t, 0.4, -S / 2 - 0.004, bw - 0.014, 0.68, 0.014, 0.003)
          box("tubboard", t, 0.4, S / 2 + 0.004, bw - 0.014, 0.68, 0.014, 0.003)
          box("tubboard", -S / 2 - 0.004, 0.4, t, 0.014, 0.68, bw - 0.014, 0.003)
          box("tubboard", S / 2 + 0.004, 0.4, t, 0.014, 0.68, bw - 0.014, 0.003)
        }
        // the acrylic shell: a wide rounded lip over the cabinet, and its white lining running
        // down inside into the water
        for (const sgn of [-1, 1]) {
          box("acrylic", 0, (cab + top) / 2, sgn * (S / 2 - rimW / 2 + 0.02), S + 0.04, top - cab, rimW + 0.04, 0.045)
          box("acrylic", sgn * (S / 2 - rimW / 2 + 0.02), (cab + top) / 2, 0, rimW + 0.04, top - cab, S - rimW * 2 + 0.02, 0.045)
          box("acrylic", 0, 0.53, sgn * (inn - 0.006), inn * 2, 0.5, 0.012, 0.004)
          box("acrylic", sgn * (inn - 0.006), 0.53, 0, 0.012, 0.5, inn * 2, 0.004)
        }
        // moulded seats and the footwell floor under the water
        box("acrylic", 0, 0.3, 0, S - rimW * 2, 0.08, S - rimW * 2, 0.06)
        for (const [x, z] of [[-0.55, 0.55], [0.55, 0.55], [-0.55, -0.55]]) box("acrylic", x, 0.5, z, 0.5, 0.36, 0.5, 0.12)
        box("acrylic", 0.42, 0.45, -0.42, 0.75, 0.3, 0.75, 0.15) // lounger end
        const ww = (S - rimW * 2 + 0.02) / 2
        batch.prism("water", [at(-ww, waterY, -ww), at(ww, waterY, -ww), at(ww, waterY, ww), at(-ww, waterY, ww)], Vector3.Up(), 0.008)
        for (const x of [-0.35, 0.35]) box("spalight", x, waterY - 0.12, S / 2 - rimW - 0.002, 0.07, 0.07, 0.006, 0.03)
        // headrest pillows on two corners, and the control panel on the rim
        for (const [x, z] of [[-0.68, 0.84], [0.68, 0.84]]) box("pillow", x, top + 0.035, z, 0.32, 0.07, 0.15, 0.03)
        box("pillow", 0.8, top + 0.008, -0.86, 0.14, 0.016, 0.08, 0.006) // control panel
        // a two-step unit at the front
        box("tubskirt", 0, 0.12, -S / 2 - 0.27, 0.9, 0.24, 0.5, 0.03)
        box("tubskirt", 0, 0.34, -S / 2 - 0.14, 0.9, 0.2, 0.24, 0.03)
        break
      }
    }

    /** a dining chair at (x, z); faceZ is the way it faces */
    function diningChair(x: number, z: number, faceZ: number) {
      const bz = faceZ > 0 ? -0.19 : 0.19 // the back is on the side away from the way it faces (away from the table)
      for (const [lx, lz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) leg(x + lx, z + lz, 0.44, 0.017, 0.012)
      box("wood", x, 0.45, z, 0.44, 0.03, 0.44, 0.012) // seat frame
      box("fabric", x, 0.485, z - bz * 0.05, 0.4, 0.045, 0.38, 0.02) // seat pad
      for (const sx of [-1, 1]) lean("wood", x + sx * 0.18, 0.45, z + bz, 0.9, z + bz * 1.12, 0.03, 0.03, 0.012) // back posts
      lean("wood", x, 0.74, z + bz * 1.06, 0.88, z + bz * 1.1, 0.4, 0.022, 0.01) // back rail
    }
    void across
  }
}
