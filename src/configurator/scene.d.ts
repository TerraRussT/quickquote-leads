/** Types for scene.js (the drawn configurator view, ported from WebWright). */
export type House = {
  label: string
  img: string
  W: number
  H: number
  /** Crop of the photo shown in the hero: x, y, width, height in photo pixels. */
  view: [number, number, number, number]
  cam: { cx: number; f: number; yh: number; ex: [number, number]; ez: [number, number]; r0: number; fw0: number; hc: number }
  xc: number
  sun: [number, number, number]
  amb: number
}

export type SceneOptions = {
  house: string
  style: "studio" | "cathedral" | "victorian"
  walls: "kneewall" | "fullglass" | "solidsides"
  roof: "glass" | "panel"
  /** Frame colour as a hex string. */
  frame: string
}

export const HOUSES: Record<string, House>
export function render(svg: SVGSVGElement, options: SceneOptions): void
