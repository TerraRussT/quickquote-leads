/** Where the walk-through goes in: the middle of the first door (front wall first), with its wall's outward normal. */
import { doorsIn, unitsFor, type Design } from "@/design3d/lib/design"
import { planOutline, wallSegments } from "@/design3d/scene/shape"
import type { WallKey } from "@/design3d/lib/walls"

export function tourDoor(d: Design): { at: [number, number]; normal: [number, number] } | null {
  const first = doorsIn(d)[0]
  if (!first) return null
  const out = planOutline(d)
  const segs = wallSegments(d.styleId, out.length - 1)
  const k = Number(Object.entries(segs).find(([, key]) => key === (first.wall as WallKey))?.[0])
  if (Number.isNaN(k)) return null
  const a = out[k], b = out[k + 1]
  const L = Math.hypot(b[0] - a[0], b[1] - a[1])
  const units = unitsFor(d)[first.wall as WallKey]
  const total = units.reduce((s, u) => s + u.w, 0)
  let t = 0
  for (const u of units) {
    if (u.kind === "door") {
      const f = (t + u.w / 2) / total
      const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L
      // the outline runs house → round → house, so the outward normal is to the left of travel: (uz, -ux)
      return { at: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], normal: [uz, -ux] }
    }
    t += u.w
  }
  return null
}
