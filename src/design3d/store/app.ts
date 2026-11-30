/**
 * DESIGN VIEW STATE
 * One visit: up to two designs (A and B), the site, and where we are in the flow.
 * Loaded from the quote when Design view opens, and saved back into it as the
 * rep works (see DesignApp and bridge.ts), so it lives with the quote.
 */
import { create } from "zustand"
import { defaultDesign, type Design } from "@/design3d/lib/design"
import { applySite, type SiteSpec } from "@/design3d/lib/site"
import { usePhoto } from "@/design3d/store/photo"

/** Slab sizes in feet, typed by the rep from the tape. New slab 0 × 0 = none. */
export type Site = SiteSpec
/** The demo house: 36 × 16 ft slab starting 12 ft left of the house's centre; 6 ft patio door */
export const defaultSite: Site = { patioW: 36, patioD: 16, newW: 0, newD: 0, patioX: -12, doorX: 1.5, doorW: 6, doorType: "patio" }
applySite(defaultSite)

export type Screen = "visit" | "design" | "plan" | "compare" | "close"
export type Step = "style" | "size" | "walls" | "doors" | "roof" | "colour" | "furnish"
export const steps: { id: Step; label: string; key: "room" | "walls" | "roof" | "site" }[] = [
  { id: "style", label: "Style", key: "room" },
  { id: "size", label: "Size", key: "room" },
  { id: "walls", label: "Walls", key: "walls" },
  { id: "doors", label: "Frames & doors", key: "walls" },
  { id: "roof", label: "Roof", key: "roof" },
  { id: "colour", label: "Colour", key: "room" },
  { id: "furnish", label: "Furnish", key: "site" },
]

/** The quote's customer, as the Design view shows them (filled in when a quote opens). */
export const customer = {
  household: "The Rapid household",
  short: "Rapid",
  name: "Jordan Rapid",
  first: "Jordan",
  address: "14 Maple Court, Naperville IL",
  when: "Tue 2:00 pm",
  lead: "Lakeshore CRM lead #4182",
  rep: "Russell Thomas",
  dealer: "Lakeshore Sunrooms",
}

type State = {
  screen: Screen
  step: Step
  active: "A" | "B"
  designs: { A: Design; B: Design | null }
  visited: Step[]
  /** Slab sizes typed from the tape (feet) */
  site: Site
  setSite: (patch: Partial<Site>) => void
  finance: boolean
  signed: string | null
  demo: boolean
  toggleDemo: (on?: boolean) => void
  go: (s: Screen) => void
  setStep: (s: Step) => void
  update: (patch: Partial<Design>) => void
  useDesign: (k: "A" | "B") => void
  duplicate: () => void
  choose: (k: "A" | "B") => void
  setFinance: (on: boolean) => void
  sign: (dataUrl: string | null) => void
  reset: (preset?: "story" | "blank") => void
  /** Load a quote's saved design state */
  hydrate: (p: Partial<Pick<State, "screen" | "step" | "active" | "designs" | "visited" | "site">>) => void
}

const storyA: Design = { ...defaultDesign, styleId: "studio", wallSystem: "kneewall", frame: "white", width: 16, projection: 12 }
const storyB: Design = { ...defaultDesign, styleId: "cathedral", wallSystem: "fullglass", frame: "driftwood", roof: "panel", width: 16, projection: 14 }

export const useApp = create<State>()(
    (set, get) => ({
      screen: "visit",
      step: "style",
      active: "A",
      designs: { A: storyA, B: null },
      visited: [],
      site: defaultSite,
      setSite: (patch) =>
        set((s) => {
          const site = { ...s.site, ...patch }
          applySite(site)
          return { site }
        }),
      finance: false,
      signed: null,
      demo: false,
      toggleDemo: (on) => set((s) => ({ demo: on ?? !s.demo })),
      go: (screen) => set({ screen, demo: false }),
      setStep: (step) => set((s) => ({ step, visited: s.visited.includes(s.step) ? s.visited : [...s.visited, s.step] })),
      hydrate: (p) => {
        const site = { ...defaultSite, ...(p.site ?? {}) }
        applySite(site)
        set({ screen: "visit", step: "style", active: "A", visited: [], finance: false, signed: null, demo: false, ...p, site })
      },
      update: (patch) =>
        set((s) => {
          const k = s.active
          const cur = s.designs[k] ?? storyA
          return { designs: { ...s.designs, [k]: { ...cur, ...patch } }, signed: null }
        }),
      useDesign: (k) => set((s) => ({ active: k, designs: k === "B" && !s.designs.B ? { ...s.designs, B: { ...s.designs.A } } : s.designs })),
      duplicate: () => set((s) => ({ designs: { ...s.designs, B: { ...s.designs[s.active]! } }, active: "B" })),
      choose: (k) => {
        const d = get().designs[k]
        if (d) set({ active: k, screen: "close" })
      },
      setFinance: (finance) => set({ finance }),
      sign: (signed) => set({ signed }),
      reset: (preset = "story") => {
        applySite(defaultSite)
        usePhoto.getState().clear("existing")
        usePhoto.getState().clear("new")
        usePhoto.getState().setSnapshot(null)
        set({
          screen: preset === "story" ? "visit" : "design",
          step: "style",
          active: "A",
          designs: preset === "story" ? { A: storyA, B: storyB } : { A: storyA, B: null },
          visited: [],
          site: defaultSite,
          finance: false,
          signed: null,
        })
      },
    }),
)

export const activeDesign = (s: State) => s.designs[s.active] ?? s.designs.A
