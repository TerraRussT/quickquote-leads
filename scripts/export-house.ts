/**
 * Writes the Equinox house geometry (the same code the 3D viewer draws) as JSON, for the
 * lighting bake in Blender:  npx tsx scripts/export-house.ts out/house-geo.json
 */
import { writeFileSync } from "node:fs"
import { houseBatch } from "../src/equinox/scene/house"

const { b, shrubs, trees } = houseBatch()
const out: Record<string, unknown> = { units: "metres; x along the house, y up, z out from the back wall (garden is -z)", shrubs, trees, parts: {} }
for (const [key, g] of b.geos) (out.parts as Record<string, unknown>)[key] = g
writeFileSync(process.argv[2] ?? "house-geo.json", JSON.stringify(out))
let v = 0, t = 0
for (const g of b.geos.values()) ((v += g.p.length / 3), (t += g.i.length / 3))
console.log(`${b.geos.size} materials, ${v} vertices, ${t} triangles`)
