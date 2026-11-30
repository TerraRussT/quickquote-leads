/**
 * PROPOSALS (demo: kept in this browser)
 * --------------------------------------
 * Sending a quote freezes it into a proposal version: the priced design plus
 * the dealer's template at that moment, so later edits to the quote or the
 * template never change what the customer was sent. The customer link also
 * carries the whole proposal (compressed, after the #) so it opens on any
 * device; status and signatures flow back only on this browser.
 */
import { create } from "zustand"
import { persist } from "zustand/middleware"
import { financing, promotion } from "@/data/catalogue"
import type { Design } from "@/configurator/design"
import { financingPlan, monthly, priceQuote, sectionLabels } from "@/lib/pricing"
import type { Customer, Quote, Selections } from "@/store/quote"
import type { ProposalTemplate } from "@/proposal/template"
import { drawingFor, type DrawingData } from "@/design3d/drawing-data"

export type ProposalStatus = "sent" | "viewed" | "signed" | "declined"

export type Snapshot = {
  quoteNumber: string
  customer: Customer
  design: Design
  spec: { section: string; items: { label: string; detail?: string }[] }[]
  msrp: number
  discount: number
  promotionName?: string
  total: number
  deposit: number
  balance: number
  plan: { months: number; apr: number; monthly: number }
  template: ProposalTemplate
  issuedAt: string
  validUntil: string
  /** Plan and elevations: the 3D design (or one made from the selections) and the site */
  drawing?: DrawingData
  /** The room placed on a photo of the customer's home, from Design view */
  homePhoto?: string
  /** Visionary pictures chosen for the proposal (up to 3) */
  images?: { label: string; image: string }[]
}

export type Signature = { name: string; image: string; signedAt: string; fingerprint: string }

export type Proposal = {
  id: string
  token: string
  quoteId: string
  version: number
  status: ProposalStatus
  sentAt: string
  viewedAt?: string
  declinedAt?: string
  signature?: Signature
  snapshot: Snapshot
}

/** The pricer's selections, as the picture and 3D model understand them. */
export function designFrom(sel: Selections): Design {
  return {
    house: "colonial",
    styleId: (["studio", "cathedral", "victorian"].includes(sel.styleId) ? sel.styleId : "cathedral") as Design["styleId"],
    width: sel.width,
    projection: sel.projection,
    wallSystem: (["kneewall", "fullglass", "solidsides"].includes(sel.wallSystem) ? sel.wallSystem : "kneewall") as Design["wallSystem"],
    roof: sel.roof === "glassroof" ? "glass" : "panel",
    frame: (["white", "sandstone", "driftwood", "charcoal"].includes(sel.frame) ? sel.frame : "white") as Design["frame"],
  }
}

export function buildSnapshot(q: Quote, template: ProposalTemplate): Snapshot {
  const b = priceQuote(q)
  const plan = financingPlan(q.financingId ?? financing[0].id)
  const deposit = Math.round((b.total * template.depositPct) / 100)
  const issued = new Date()
  const valid = new Date(issued.getTime() + template.validDays * 86400000)
  const spec = (Object.keys(sectionLabels) as (keyof typeof sectionLabels)[]).map((s) => ({
    section: sectionLabels[s],
    items: b.lines.filter((l) => l.section === s).map((l) => ({ label: l.label, detail: l.detail })),
  }))
  return {
    quoteNumber: q.number,
    customer: q.customer,
    design: designFrom(q.selections),
    spec,
    msrp: b.msrp,
    discount: b.discount,
    promotionName: b.discount > 0 ? promotion.name : undefined,
    total: b.total,
    deposit,
    balance: b.total - deposit,
    plan: { months: plan.months, apr: plan.apr, monthly: monthly(b.total, plan.months, plan.apr) },
    template: JSON.parse(JSON.stringify(template)),
    issuedAt: issued.toISOString(),
    validUntil: valid.toISOString(),
    drawing: drawingFor(q),
    homePhoto: q.homePhoto,
    images: (q.proposalImages ?? []).map(({ label, image }) => ({ label, image })),
  }
}

/** A short, document-specific code printed on the signed proposal. */
export async function fingerprint(s: Snapshot): Promise<string> {
  try {
    const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(s)))
    return Array.from(new Uint8Array(d).slice(0, 8), (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase().replace(/(.{4})/g, "$1 ").trim()
  } catch {
    return "DEMO"
  }
}

/* ---------- link encoding: deflate + base64url, after the # ---------- */

const b64url = (bytes: Uint8Array) => {
  let s = ""
  bytes.forEach((b) => (s += String.fromCharCode(b)))
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}
const unb64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0))

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const out = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream))
  return new Uint8Array(await out.arrayBuffer())
}

export async function encodeProposal(p: Pick<Proposal, "token" | "version" | "snapshot">): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify({ t: p.token, v: p.version, s: p.snapshot }))
  return b64url(await pipe(json, new CompressionStream("deflate-raw")))
}

export async function decodeProposal(s: string): Promise<{ token: string; version: number; snapshot: Snapshot } | null> {
  try {
    const raw = await pipe(unb64url(s), new DecompressionStream("deflate-raw"))
    const o = JSON.parse(new TextDecoder().decode(raw))
    return o?.t && o?.s?.design ? { token: o.t, version: o.v ?? 1, snapshot: o.s } : null
  } catch {
    return null
  }
}

export const proposalLink = (origin: string, p: Pick<Proposal, "token">, data: string) => `${origin}/p/${p.token}#d=${data}`

/* ---------- the store ---------- */

type State = {
  proposals: Record<string, Proposal>
  send: (q: Quote, template: ProposalTemplate) => Proposal
  markViewed: (token: string) => void
  sign: (token: string, sig: Signature) => void
  decline: (token: string) => void
  /** Keep a proposal opened from a link on another device, so it can be signed there. */
  adopt: (p: Proposal) => void
}

export const useProposals = create<State>()(
  persist(
    (set, get) => {
      const byToken = (t: string) => Object.values(get().proposals).find((p) => p.token === t)
      const patch = (t: string, fn: (p: Proposal) => Partial<Proposal>) => {
        const p = byToken(t)
        if (p) set((s) => ({ proposals: { ...s.proposals, [p.id]: { ...p, ...fn(p) } } }))
      }
      return {
        proposals: {},
        send: (q, template) => {
          const version = Object.values(get().proposals).filter((p) => p.quoteId === q.id).length + 1
          const p: Proposal = {
            id: crypto.randomUUID(),
            token: crypto.randomUUID().replace(/-/g, "").slice(0, 12),
            quoteId: q.id,
            version,
            status: "sent",
            sentAt: new Date().toISOString(),
            snapshot: buildSnapshot(q, template),
          }
          set((s) => ({ proposals: { ...s.proposals, [p.id]: p } }))
          return p
        },
        markViewed: (t) => patch(t, (p) => (p.status === "sent" ? { status: "viewed", viewedAt: new Date().toISOString() } : {})),
        sign: (t, signature) => patch(t, () => ({ status: "signed", signature })),
        decline: (t) => patch(t, () => ({ status: "declined", declinedAt: new Date().toISOString() })),
        adopt: (p) => !byToken(p.token) && set((s) => ({ proposals: { ...s.proposals, [p.id]: p } })),
      }
    },
    { name: "fs-proposals", version: 1 },
  ),
)

/** Newest proposal for a quote, if any. */
export const latestFor = (all: Record<string, Proposal>, quoteId: string) =>
  Object.values(all)
    .filter((p) => p.quoteId === quoteId)
    .sort((a, b) => b.version - a.version)[0]

export const statusLabel: Record<ProposalStatus, string> = { sent: "Proposal sent", viewed: "Viewed", signed: "Signed", declined: "Declined" }
