/**
 * SURFACES
 * --------
 * Small tiling normal maps made in code (no image files to download), giving the
 * room's materials the fine texture of the real thing:
 *
 *   stucco   embossed insulated wall and roof panels: a crisp, random pebble
 *
 * Each is a height field from smooth value noise, turned into a normal map.
 */
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture"
import { Texture } from "@babylonjs/core/Materials/Textures/texture"
import type { Scene } from "@babylonjs/core/scene"

function noise(size: number, cells: number, seed: number) {
  // value noise on a wrapping grid, so the tile repeats without a seam
  let s = seed >>> 0
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
  const grid = Array.from({ length: cells * cells }, rnd)
  const at = (x: number, y: number) => grid[((y + cells) % cells) * cells + ((x + cells) % cells)]
  const sm = (t: number) => t * t * (3 - 2 * t)
  const out = new Float32Array(size * size)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * cells, fy = (y / size) * cells
      const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = sm(fx - x0), ty = sm(fy - y0)
      const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * tx
      const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * tx
      out[y * size + x] = a + (b - a) * ty
    }
  return out
}

function normalMap(scene: Scene, name: string, size: number, octaves: [number, number][], strength: number, seed: number) {
  const h = new Float32Array(size * size)
  octaves.forEach(([cells, amp], i) => {
    const n = noise(size, cells, seed + i * 977)
    for (let k = 0; k < h.length; k++) h[k] += n[k] * amp
  })
  const tex = new DynamicTexture(name, { width: size, height: size }, scene, true)
  const ctx = tex.getContext() as CanvasRenderingContext2D
  const img = ctx.createImageData(size, size)
  const H = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)]
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength
      const l = Math.hypot(dx, dy, 1)
      const k = (y * size + x) * 4
      img.data[k] = ((-dx / l) * 0.5 + 0.5) * 255
      img.data[k + 1] = ((-dy / l) * 0.5 + 0.5) * 255
      img.data[k + 2] = ((1 / l) * 0.5 + 0.5) * 255
      img.data[k + 3] = 255
    }
  ctx.putImageData(img, 0, 0)
  tex.update(false)
  tex.wrapU = tex.wrapV = Texture.WRAP_ADDRESSMODE
  tex.anisotropicFilteringLevel = 8
  return tex
}

/** Embossed panel: a pebbled stucco finish. */
export const stuccoNormal = (scene: Scene) => normalMap(scene, "n-stucco", 256, [[32, 1], [64, 0.6], [128, 0.25]], 10, 23)
