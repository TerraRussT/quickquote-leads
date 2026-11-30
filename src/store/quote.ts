import { create } from "zustand"
import { persist } from "zustand/middleware"
import { financing, optionGroups, sizeLimits, type GroupKey } from "@/data/catalogue"

export type Customer = {
  name: string
  email: string
  phone: string
  street: string
  zip: string
  city: string
  state: string
}

export type Selections = {
  seriesId: string
  styleId: string
  width: number
  projection: number
  permit: boolean
} & Record<GroupKey, string>

export type QuoteStatus = "draft" | "quoted"

/** The quote passed to someone else in the business (head office → showroom, director → rep). */
export type Forward = { to: string; toName: string; role: string; location: string; place: string; by: string; at: string; note?: string }

export type ProposalImage = { id: string; label: string; image: string }
export const MAX_PROPOSAL_IMAGES = 3

/** A door beyond the main one, added on another wall in the 3D design (priced at the door's rate). */
export type ExtraDoor = { type: string; wall: string; w: number }

/**
 * The 3D design for a quote (Design view). Everything the price view doesn't
 * hold: designs A and B frame by frame, the site, plan notes, furniture, and
 * where the rep was. Typed loosely here so the price view never loads the 3D code.
 */
export type Design3DSaved = {
  designs: { A: Record<string, unknown>; B: Record<string, unknown> | null }
  active: "A" | "B"
  site: Record<string, unknown>
  screen?: string
  step?: string
  visited?: string[]
}

export type Quote = {
  id: string
  number: string
  createdAt: string
  updatedAt: string
  status: QuoteStatus
  customer: Customer
  selections: Selections
  financingId: string
  promotionApplied: boolean
  /** Index of the furthest step reached, so finished steps show as done. */
  furthestStep: number
  /** Set when the quote came from WebWright, the website configurator. */
  source?: "web"
  /** The 3D design (Design view), if the quote has been opened there */
  design3d?: Design3DSaved
  /** Doors on other walls, from the 3D design */
  extraDoors?: ExtraDoor[]
  /** The room placed on a photo of the customer's home (small JPEG), for the proposal */
  homePhoto?: string
  /** Visionary pictures chosen for the proposal (up to 3) */
  proposalImages?: ProposalImage[]
  /** Internal hand-offs, newest last; the last one is who has the quote now */
  forwards?: Forward[]
  enquiryId?: string
}

/** New quotes start on the recommended option in every group (Parkinson's law: sensible defaults). */
export function defaultSelections(): Selections {
  const pick = (k: GroupKey) => {
    const opts = optionGroups[k].options as readonly { id: string; recommended?: boolean }[]
    return (opts.find((o) => o.recommended) ?? opts[0]).id
  }
  const groups = Object.fromEntries((Object.keys(optionGroups) as GroupKey[]).map((k) => [k, pick(k)])) as Record<GroupKey, string>
  return {
    seriesId: "all-seasons",
    styleId: "cathedral",
    width: sizeLimits.width.default,
    projection: sizeLimits.projection.default,
    permit: true,
    ...groups,
    // a glass roof shows the room off best; panel roofs come in as the saving
    roof: "glassroof",
  }
}

const emptyCustomer: Customer = { name: "", email: "", phone: "", street: "", zip: "", city: "", state: "" }

export function makeQuote(n: number, customer: Customer = emptyCustomer): Quote {
  const now = new Date().toISOString()
  return {
    id: crypto.randomUUID(),
    number: `Q-${new Date().getFullYear().toString().slice(2)}${String(new Date().getMonth() + 1).padStart(2, "0")}-${String(n).padStart(3, "0")}`,
    createdAt: now,
    updatedAt: now,
    status: "draft",
    customer,
    selections: defaultSelections(),
    financingId: financing.find((f) => "recommended" in f)?.id ?? financing[0].id,
    promotionApplied: false,
    furthestStep: 0,
  }
}

/** One example quote so the home screen is never empty on a demo. */
const demo: Quote = {
  ...makeQuote(47, {
    name: "Dana Kowalczyk",
    email: "dana.kowalczyk@example.com",
    phone: "(630) 555-0148",
    street: "418 Orchard Ln",
    zip: "60540",
    city: "Naperville",
    state: "IL",
  }),
  status: "quoted",
  furthestStep: 5,
}

type QuoteState = {
  quotes: Record<string, Quote>
  counter: number
  createQuote: () => string
  /** Add a quote built elsewhere (a website enquiry). Returns its id. */
  addQuote: (build: (number: number) => Quote) => string
  removeQuote: (id: string) => void
  updateCustomer: (id: string, patch: Partial<Customer>) => void
  select: <K extends keyof Selections>(id: string, key: K, value: Selections[K]) => void
  update: (id: string, patch: Partial<Pick<Quote, "status" | "financingId" | "promotionApplied" | "furthestStep" | "design3d" | "extraDoors" | "homePhoto" | "proposalImages">>) => void
  /** Forward the quote to a colleague. */
  forward: (id: string, f: Forward) => void
  /** Several selections at once (from the 3D design). */
  selectMany: (id: string, patch: Partial<Selections>) => void
  resetDemo: () => void
  /** Demo tidy-up: every quote gone. */
  clearAll: () => void
}

export const useQuotes = create<QuoteState>()(
  persist(
    (set, get) => {
      const touch = (id: string, fn: (q: Quote) => Quote) =>
        set((s) => ({ quotes: { ...s.quotes, [id]: { ...fn(s.quotes[id]), updatedAt: new Date().toISOString() } } }))
      return {
        quotes: { [demo.id]: demo },
        counter: 48,
        createQuote: () => {
          const q = makeQuote(get().counter)
          set((s) => ({ quotes: { ...s.quotes, [q.id]: q }, counter: s.counter + 1 }))
          return q.id
        },
        addQuote: (build) => {
          const q = build(get().counter)
          set((s) => ({ quotes: { ...s.quotes, [q.id]: q }, counter: s.counter + 1 }))
          return q.id
        },
        removeQuote: (id) =>
          set((s) => {
            const { [id]: _removed, ...rest } = s.quotes
            return { quotes: rest }
          }),
        updateCustomer: (id, patch) => touch(id, (q) => ({ ...q, customer: { ...q.customer, ...patch } })),
        select: (id, key, value) => touch(id, (q) => ({ ...q, selections: { ...q.selections, [key]: value } })),
        update: (id, patch) => touch(id, (q) => ({ ...q, ...patch })),
        forward: (id, f) => touch(id, (q) => ({ ...q, forwards: [...(q.forwards ?? []), f] })),
        selectMany: (id, patch) => touch(id, (q) => ({ ...q, selections: { ...q.selections, ...patch } })),
        resetDemo: () => set({ quotes: { [demo.id]: demo }, counter: 48 }),
        clearAll: () => set({ quotes: {} }),
      }
    },
    { name: "fs-pricer-quotes", version: 1 },
  ),
)

export const useQuote = (id: string | undefined) => useQuotes((s) => (id ? s.quotes[id] : undefined))
