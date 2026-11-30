/**
 * THE CUSTOMER'S PHOTO (kept in memory only: photos are large)
 * The photo the rep imported (or the sample house), and the slab areas drawn on it.
 */
import { create } from "zustand"

export type Pt = [number, number]
export type SlabKind = "existing" | "new"
export const SAMPLE = { url: "/photo/sample-house.jpg", w: 2400, h: 1340 }

type PhotoState = {
  url: string
  w: number
  h: number
  sample: boolean
  name: string
  tool: SlabKind
  slabs: Record<SlabKind, Pt[]>
  /** Photo with the room placed on it, for the close screen */
  snapshot: string | null
  /** New slab as a true rectangle on the ground (feet, from the existing slab's first corner) */
  newRect: { x0: number; z0: number; x1: number; z1: number } | null
  /** First corner tapped for the new slab (feet), waiting for the opposite corner */
  newAnchor: [number, number] | null
  setNewRect: (r: { x0: number; z0: number; x1: number; z1: number } | null) => void
  setNewAnchor: (a: [number, number] | null) => void
  /** Level correction for the room on the photo, degrees */
  roll: number
  setPhoto: (url: string, w: number, h: number, name: string) => void
  useSample: () => void
  setTool: (t: SlabKind) => void
  addPoint: (p: Pt) => void
  movePoint: (k: SlabKind, i: number, p: Pt) => void
  clear: (k: SlabKind) => void
  setSnapshot: (s: string | null) => void
  setRoll: (r: number) => void
}

export const usePhoto = create<PhotoState>()((set) => ({
  ...SAMPLE,
  sample: true,
  name: "Sample house",
  tool: "existing",
  slabs: { existing: [], new: [] },
  snapshot: null,
  roll: 0,
  newRect: null,
  newAnchor: null,
  setNewRect: (newRect) => set({ newRect }),
  setNewAnchor: (newAnchor) => set({ newAnchor }),
  setPhoto: (url, w, h, name) => set({ url, w, h, name, sample: false, slabs: { existing: [], new: [] }, snapshot: null, roll: 0, newRect: null, newAnchor: null }),
  useSample: () => set({ ...SAMPLE, sample: true, name: "Sample house", slabs: { existing: [], new: [] }, snapshot: null, roll: 0, newRect: null, newAnchor: null }),
  setTool: (tool) => set({ tool }),
  addPoint: (p) =>
    set((s) => {
      const cur = s.slabs[s.tool]
      if (cur.length >= 4) return s
      const next = { ...s.slabs, [s.tool]: [...cur, p] }
      // finished the existing slab → move on to a new slab
      return { slabs: next }
    }),
  movePoint: (k, i, p) => set((s) => ({ slabs: { ...s.slabs, [k]: s.slabs[k].map((q, j) => (j === i ? p : q)) } })),
  clear: (k) => set((s) => ({ slabs: { ...s.slabs, [k]: [] }, ...(k === "new" ? { newRect: null, newAnchor: null } : {}) })),
  setSnapshot: (snapshot) => set({ snapshot }),
  setRoll: (roll) => set({ roll }),
}))

/** Read an image file into a data URL with its size. */
export function readPhoto(file: File): Promise<{ url: string; w: number; h: number }> {
  return new Promise((res, rej) => {
    const r = new FileReader()
    r.onload = () => {
      const url = r.result as string
      const img = new Image()
      img.onload = () => res({ url, w: img.naturalWidth, h: img.naturalHeight })
      img.onerror = rej
      img.src = url
    }
    r.onerror = rej
    r.readAsDataURL(file)
  })
}
