/**
 * GEOMETRY BATCH
 * --------------
 * Sunroom parts are generated in code (so the room can be resized live) and
 * collected per material into one mesh each. Few meshes = fast on an iPad.
 *
 *   bar()   a frame member with rounded edges, from point a to point b
 *   prism() a flat polygon with thickness (panels, roof slabs, floors)
 *   pane()  a single glass sheet (double sided material)
 */
import { Mesh } from "@babylonjs/core/Meshes/mesh"
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData"
import { Vector3 } from "@babylonjs/core/Maths/math.vector"
import type { Scene } from "@babylonjs/core/scene"

type Geo = { p: number[]; n: number[]; uv: number[]; i: number[] }

export class Batch {
  geos = new Map<string, Geo>()

  private geo(key: string): Geo {
    let g = this.geos.get(key)
    if (!g) {
      g = { p: [], n: [], uv: [], i: [] }
      this.geos.set(key, g)
    }
    return g
  }

  /**
   * Frame member from a to b. `w` is the face width (across the wall),
   * `d` the depth (through the wall, along `nrm`). Edges are rounded so
   * they catch the light like a real extrusion.
   */
  bar(key: string, a: Vector3, b: Vector3, w: number, d: number, nrm: Vector3, r = Math.min(w, d) * 0.22) {
    // the main aluminium members get a real extrusion's section; small parts stay simple
    if (key === "frame" && Math.min(w, d) >= 0.05) return this.extrusion(key, a, b, w, d, nrm)
    const g = this.geo(key)
    const L = b.subtract(a)
    const len = L.length()
    if (len < 1e-4) return
    const z = L.scale(1 / len)
    let y = nrm.subtract(z.scale(Vector3.Dot(nrm, z)))
    if (y.lengthSquared() < 1e-6) y = Math.abs(z.y) < 0.9 ? Vector3.Up() : Vector3.Right()
    y.normalize()
    const x = Vector3.Cross(y, z).normalize()

    // rounded-rectangle profile (counter-clockwise), 4 segments per corner
    const prof: [number, number, number, number][] = [] // px, py, nx, ny
    const hw = w / 2, hd = d / 2
    const rr = Math.min(r, hw * 0.9, hd * 0.9)
    const corners = [
      [hw - rr, hd - rr, 0],
      [-hw + rr, hd - rr, Math.PI / 2],
      [-hw + rr, -hd + rr, Math.PI],
      [hw - rr, -hd + rr, (3 * Math.PI) / 2],
    ]
    const seg = 4
    for (const [cx, cy, a0] of corners) {
      for (let s = 0; s <= seg; s++) {
        const t = a0 + (s / seg) * (Math.PI / 2)
        const nx = Math.cos(t), ny = Math.sin(t)
        prof.push([cx + nx * rr, cy + ny * rr, nx, ny])
      }
    }
    const toW = (px: number, py: number, along: number) =>
      new Vector3(a.x + x.x * px + y.x * py + z.x * along, a.y + x.y * px + y.y * py + z.y * along, a.z + x.z * px + y.z * py + z.z * along)

    // sides
    const base = g.p.length / 3
    const n = prof.length
    let perim = 0
    for (let k = 0; k < n; k++) {
      const [px, py, nx, ny] = prof[k]
      if (k > 0) perim += Math.hypot(px - prof[k - 1][0], py - prof[k - 1][1])
      for (const along of [0, len]) {
        const P = toW(px, py, along)
        const N = x.scale(nx).add(y.scale(ny))
        g.p.push(P.x, P.y, P.z)
        g.n.push(N.x, N.y, N.z)
        g.uv.push(along, perim)
      }
    }
    for (let k = 0; k < n; k++) {
      const k2 = (k + 1) % n
      const a0 = base + k * 2, a1 = a0 + 1, b0 = base + k2 * 2, b1 = b0 + 1
      g.i.push(a0, b0, a1, a1, b0, b1)
    }
    // caps
    for (const [along, s] of [[0, -1], [len, 1]] as const) {
      const cb = g.p.length / 3
      const N = z.scale(s)
      const C = toW(0, 0, along)
      g.p.push(C.x, C.y, C.z); g.n.push(N.x, N.y, N.z); g.uv.push(0, 0)
      for (const [px, py] of prof) {
        const P = toW(px, py, along)
        g.p.push(P.x, P.y, P.z); g.n.push(N.x, N.y, N.z); g.uv.push(px, py)
      }
      for (let k = 0; k < n; k++) {
        const k2 = (k + 1) % n
        if (s > 0) g.i.push(cb, cb + 1 + k, cb + 1 + k2)
        else g.i.push(cb, cb + 1 + k2, cb + 1 + k)
      }
    }
  }

  /**
   * An aluminium extrusion from a to b, `w` across the wall and `d` through it.
   * The section is a guess at a typical sunroom profile, not any maker's: small
   * chamfers on the four arrises, and on each side a stepped glazing pocket where
   * the glass and its bead sit, so every member carries two crisp shadow lines.
   * Flat faces with hard edges, so the highlights stay clean as the camera moves.
   */
  extrusion(key: string, a: Vector3, b: Vector3, w: number, d: number, nrm: Vector3) {
    const frame = this.geo(key)
    // the floor of each glazing pocket is where the black gasket sits: it is drawn in its own
    // dark material as part of the section, so the line is exactly as straight as the member
    const pocket = this.geo("pocket")
    const L = b.subtract(a)
    const len = L.length()
    if (len < 1e-4) return
    const z = L.scale(1 / len)
    let y = nrm.subtract(z.scale(Vector3.Dot(nrm, z)))
    if (y.lengthSquared() < 1e-6) y = Math.abs(z.y) < 0.9 ? Vector3.Up() : Vector3.Right()
    y.normalize()
    const x = Vector3.Cross(y, z).normalize()
    const hw = w / 2, hd = d / 2
    const c = Math.min(0.007, hw * 0.2, hd * 0.2) // chamfer
    const st = Math.min(0.007, hw * 0.15) // glazing pocket step
    const pk = hd * 0.32 // the pocket runs this far either side of the centre line
    // section, counter-clockwise from the outer face (+y), star-shaped about the centre
    const sec: [number, number][] = [
      [hw - c, hd], [-hw + c, hd], [-hw, hd - c],
      [-hw, pk + st], [-hw + st, pk], [-hw + st, -pk], [-hw, -pk - st],
      [-hw, -hd + c], [-hw + c, -hd], [hw - c, -hd], [hw, -hd + c],
      [hw, -pk - st], [hw - st, -pk], [hw - st, pk], [hw, pk + st],
      [hw, hd - c],
    ]
    const W = (px: number, py: number, along: number) =>
      new Vector3(a.x + x.x * px + y.x * py + z.x * along, a.y + x.y * px + y.y * py + z.y * along, a.z + x.z * px + y.z * py + z.z * along)
    // sides: each edge of the section is its own flat strip
    let perim = 0
    for (let k = 0; k < sec.length; k++) {
      const [px, py] = sec[k], [qx, qy] = sec[(k + 1) % sec.length]
      const ex = qx - px, ey = qy - py, el = Math.hypot(ex, ey)
      // outward normal of this edge (counter-clockwise section: right-hand side)
      const N = x.scale(ey / el).add(y.scale(-ex / el))
      const g = k === 4 || k === 12 ? pocket : frame
      const base = g.p.length / 3
      for (const [sx, sy, pp] of [[px, py, perim], [qx, qy, perim + el]] as const)
        for (const along of [0, len]) {
          const P = W(sx, sy, along)
          g.p.push(P.x, P.y, P.z)
          g.n.push(N.x, N.y, N.z)
          g.uv.push(along, pp)
        }
      // verts: base+0 (p,0) base+1 (p,len) base+2 (q,0) base+3 (q,len)
      g.i.push(base, base + 2, base + 1, base + 1, base + 2, base + 3)
      perim += el
    }
    // end caps: fans from the centre (the section is star-shaped about it)
    const g = frame
    for (const [along, sgn] of [[0, -1], [len, 1]] as const) {
      const cb = g.p.length / 3
      const N = z.scale(sgn)
      const C = W(0, 0, along)
      g.p.push(C.x, C.y, C.z); g.n.push(N.x, N.y, N.z); g.uv.push(0, 0)
      for (const [px, py] of sec) {
        const P = W(px, py, along)
        g.p.push(P.x, P.y, P.z); g.n.push(N.x, N.y, N.z); g.uv.push(px, py)
      }
      for (let k = 0; k < sec.length; k++) {
        const k2 = (k + 1) % sec.length
        if (sgn > 0) g.i.push(cb, cb + 1 + k, cb + 1 + k2)
        else g.i.push(cb, cb + 1 + k2, cb + 1 + k)
      }
    }
  }

  /** Flat convex polygon with thickness `t` along `dir` (outward face first). UVs in metres. */
  prism(key: string, poly: Vector3[], dir: Vector3, t: number, uvScale = 1) {
    const g = this.geo(key)
    const off = dir.normalizeToNew().scale(t)
    const back = poly.map((p) => p.subtract(off))
    // face basis for UVs
    const e1 = poly[1].subtract(poly[0]).normalize()
    let nrm = Vector3.Cross(e1, poly[2].subtract(poly[0])).normalize()
    if (Vector3.Dot(nrm, off) < 0) nrm = nrm.scale(-1)
    const e2 = Vector3.Cross(nrm, e1)
    const face = (pts: Vector3[], N: Vector3, flip: boolean) => {
      const b = g.p.length / 3
      for (const P of pts) {
        g.p.push(P.x, P.y, P.z)
        g.n.push(N.x, N.y, N.z)
        const v = P.subtract(poly[0])
        g.uv.push(Vector3.Dot(v, e1) / uvScale, Vector3.Dot(v, e2) / uvScale)
      }
      for (let k = 1; k < pts.length - 1; k++) {
        // Babylon is left-handed: front faces are clockwise seen from the normal
        if (flip) g.i.push(b, b + k, b + k + 1)
        else g.i.push(b, b + k + 1, b + k)
      }
    }
    const cw = isClockwise(poly, nrm)
    face(poly, nrm, cw)
    face(back, nrm.scale(-1), !cw)
    // sides
    for (let k = 0; k < poly.length; k++) {
      const k2 = (k + 1) % poly.length
      const q = [poly[k], poly[k2], back[k2], back[k]]
      let N = Vector3.Cross(q[1].subtract(q[0]), q[3].subtract(q[0])).normalize()
      // make the side normal point away from the polygon centre
      const c = centroid(poly)
      if (Vector3.Dot(N, q[0].subtract(c)) < 0) N = N.scale(-1)
      face(q, N, isClockwise(q, N))
    }
  }

  /** One glass sheet. */
  sheet(key: string, poly: Vector3[]) {
    const g = this.geo(key)
    const b = g.p.length / 3
    const N = Vector3.Cross(poly[1].subtract(poly[0]), poly[2].subtract(poly[0])).normalize()
    for (const P of poly) {
      g.p.push(P.x, P.y, P.z)
      g.n.push(N.x, N.y, N.z)
      g.uv.push(P.x, P.y)
    }
    for (let k = 1; k < poly.length - 1; k++) g.i.push(b, b + k, b + k + 1)
  }

  /** The glass in an opening. Its edge runs into the frame's glazing pocket, where the gasket shows. */
  pane(key: string, poly: Vector3[]) {
    this.sheet(key, poly)
  }

  /**
   * A round thing turned on a lathe about the vertical through `base`: the profile is
   * [radius, height] pairs from bottom to top (a radius of 0 closes it). Table tops with a
   * rounded edge, pots, lamp shades, turned legs.
   */
  lathe(key: string, base: Vector3, profile: [number, number][], seg = 28) {
    const g = this.geo(key)
    const b = g.p.length / 3
    const n = profile.length
    // smooth normals along the profile: from the neighbours on either side
    const pn = profile.map((_, k) => {
      const [r0, y0] = profile[Math.max(0, k - 1)], [r1, y1] = profile[Math.min(n - 1, k + 1)]
      const dr = r1 - r0, dy = y1 - y0, l = Math.hypot(dr, dy) || 1
      return [dy / l, -dr / l] // outward in (r, y)
    })
    for (let i = 0; i <= seg; i++) {
      const t = (i / seg) * Math.PI * 2, c = Math.cos(t), sn = Math.sin(t)
      for (let k = 0; k < n; k++) {
        const [r, y] = profile[k], [nr, ny] = pn[k]
        g.p.push(base.x + r * c, base.y + y, base.z + r * sn)
        g.n.push(nr * c, ny, nr * sn)
        g.uv.push(i / seg, y)
      }
    }
    for (let i = 0; i < seg; i++)
      for (let k = 0; k < n - 1; k++) {
        const a = b + i * n + k, d = a + n
        g.i.push(a, a + 1, d, d, a + 1, d + 1)
      }
  }

  /**
   * One leaf: a curved, pointed blade from `base` along `dir`, `len` long and `wid` wide at its
   * widest, arching up then drooping. `side` is across the blade.
   */
  leaf(key: string, base: Vector3, dir: Vector3, side: Vector3, len: number, wid: number, droop = 0.35) {
    const g = this.geo(key)
    const b = g.p.length / 3
    const up = Vector3.Cross(side, dir).normalize()
    const U = 7, V = 2
    for (let i = 0; i <= U; i++) {
      const u = i / U
      const half = wid * 0.5 * Math.sin(Math.PI * Math.pow(u, 0.8))
      const lift = len * (0.25 * u - droop * u * u)
      for (let j = 0; j <= V; j++) {
        const v = (j / V) * 2 - 1
        const P = base.add(dir.scale(u * len)).add(side.scale(v * half)).add(up.scale(lift - Math.abs(v) * half * 0.25))
        g.p.push(P.x, P.y, P.z)
        const N = up.add(side.scale(v * 0.4)).normalize()
        g.n.push(N.x, N.y, N.z)
        g.uv.push(u, v)
      }
    }
    for (let i = 0; i < U; i++)
      for (let j = 0; j < V; j++) {
        const a = b + i * (V + 1) + j, d = a + V + 1
        g.i.push(a, a + 1, d, d, a + 1, d + 1)
      }
  }

  /** Ellipsoid (leaves, cushions' softness). */
  blob(key: string, c: Vector3, r: Vector3, seg = 10) {
    const g = this.geo(key)
    const b = g.p.length / 3
    for (let i = 0; i <= seg; i++) {
      const th = (i / seg) * Math.PI
      for (let j = 0; j <= seg * 2; j++) {
        const ph = (j / (seg * 2)) * Math.PI * 2
        const nx = Math.sin(th) * Math.cos(ph), ny = Math.cos(th), nz = Math.sin(th) * Math.sin(ph)
        g.p.push(c.x + nx * r.x, c.y + ny * r.y, c.z + nz * r.z)
        const n = new Vector3(nx / r.x, ny / r.y, nz / r.z).normalize()
        g.n.push(n.x, n.y, n.z)
        g.uv.push(j / (seg * 2), i / seg)
      }
    }
    const row = seg * 2 + 1
    for (let i = 0; i < seg; i++)
      for (let j = 0; j < seg * 2; j++) {
        const a = b + i * row + j, d = a + row
        g.i.push(a, a + 1, d, d, a + 1, d + 1)
      }
  }

  build(scene: Scene, name: string) {
    const out = new Map<string, Mesh>()
    for (const [key, g] of this.geos) {
      if (!g.i.length) continue
      const m = new Mesh(`${name}-${key}`, scene)
      const vd = new VertexData()
      vd.positions = g.p
      vd.normals = g.n
      vd.uvs = g.uv
      vd.indices = g.i
      vd.applyToMesh(m)
      out.set(key, m)
    }
    return out
  }
}

export function centroid(pts: Vector3[]) {
  const c = Vector3.Zero()
  for (const p of pts) c.addInPlace(p)
  return c.scale(1 / pts.length)
}

function isClockwise(poly: Vector3[], nrm: Vector3) {
  // signed area around the normal; positive = counter-clockwise seen from the normal
  let s = 0
  const c = centroid(poly)
  for (let k = 0; k < poly.length; k++) {
    const a = poly[k].subtract(c), b = poly[(k + 1) % poly.length].subtract(c)
    s += Vector3.Dot(Vector3.Cross(a, b), nrm)
  }
  return s < 0
}

/** Outward offset of a convex 2D polygon (x, z), counter-clockwise or not. */
export function offset2D(pts: [number, number][], d: number): [number, number][] {
  const n = pts.length
  let area = 0
  for (let k = 0; k < n; k++) {
    const [x1, z1] = pts[k], [x2, z2] = pts[(k + 1) % n]
    area += x1 * z2 - x2 * z1
  }
  const sgn = area > 0 ? -1 : 1
  const lines = pts.map((p, k) => {
    const q = pts[(k + 1) % n]
    const dx = q[0] - p[0], dz = q[1] - p[1]
    const l = Math.hypot(dx, dz)
    const nx = (sgn * dz) / l, nz = (-sgn * dx) / l
    return { p: [p[0] + nx * d, p[1] + nz * d], v: [dx, dz] }
  })
  return lines.map((L, k) => {
    const M = lines[(k - 1 + n) % n]
    // intersect M (previous edge) with L
    const [x1, z1] = M.p, [dx1, dz1] = M.v, [x2, z2] = L.p, [dx2, dz2] = L.v
    const den = dx1 * dz2 - dz1 * dx2
    if (Math.abs(den) < 1e-9) return [x2, z2] as [number, number]
    const t = ((x2 - x1) * dz2 - (z2 - z1) * dx2) / den
    return [x1 + dx1 * t, z1 + dz1 * t] as [number, number]
  })
}
