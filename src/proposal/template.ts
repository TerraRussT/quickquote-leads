/**
 * PROPOSAL TEMPLATE
 * -----------------
 * What a dealer sets up once and every proposal reuses: their details, an
 * intro letter, which sections appear and in what order, and the content of
 * each section. Same idea as the Window Designer template, in this app's
 * design language. Saved in the browser (demo only).
 */
import { create } from "zustand"
import { persist } from "zustand/middleware"

export type SectionKey = "intro" | "sunroom" | "plans" | "investment" | "why" | "guarantees" | "steps" | "testimonials" | "about" | "terms"

export const SECTION_LABELS: Record<SectionKey, string> = {
  intro: "Welcome letter",
  sunroom: "Your sunroom",
  plans: "Plans and elevations",
  investment: "Your investment",
  why: "Why choose us",
  guarantees: "Our guarantees",
  steps: "What happens next",
  testimonials: "What our customers say",
  about: "About us",
  terms: "Terms and conditions",
}

/** Always shown: a proposal without the room or the price isn't a proposal. */
export const LOCKED: SectionKey[] = ["sunroom", "investment"]

export type SectionConfig = { key: SectionKey; visible: boolean }
export type Testimonial = { id: string; quote: string; name: string; place: string }
export type Point = { id: string; title: string; text: string }

export type ProposalTemplate = {
  dealer: { name: string; tagline: string; phone: string; email: string; website: string; rep: string }
  intro: string
  sections: SectionConfig[]
  why: Point[]
  guarantees: Point[]
  steps: Point[]
  testimonials: Testimonial[]
  reviewLine: string
  about: string
  terms: string
  depositPct: number
  validDays: number
}

export const uid = () => Math.random().toString(36).slice(2, 10)

export const defaultTemplate = (): ProposalTemplate => ({
  dealer: {
    name: "Lakeshore Sunrooms",
    tagline: "Four Seasons Authorized Dealer",
    phone: "(630) 555-0172",
    email: "design@lakeshoresunrooms.example",
    website: "lakeshoresunrooms.example",
    rep: "Russell Thomas",
  },
  intro:
    "Thank you for inviting us into your home. This proposal sets out the sunroom we designed together, " +
    "what it costs and what happens next. If you're happy with everything, you can accept and sign at the bottom of this page.",
  sections: (["intro", "sunroom", "plans", "investment", "why", "guarantees", "steps", "testimonials", "about", "terms"] as SectionKey[]).map((key) => ({ key, visible: true })),
  why: [
    { id: uid(), title: "Fifty years of sunrooms", text: "Four Seasons have built sunrooms in North America since 1974." },
    { id: uid(), title: "Engineered for every season", text: "Thermally broken frames and insulated roofs keep the room usable in January and July." },
    { id: uid(), title: "One team, start to finish", text: "Our own designers, surveyors and installers. No subcontractors." },
  ],
  guarantees: [
    { id: uid(), title: "Lifetime limited warranty", text: "On aluminum frames and structural components." },
    { id: uid(), title: "10-year installation warranty", text: "Our workmanship, backed by us." },
    { id: uid(), title: "No-leak roof guarantee", text: "If the roof leaks, we fix it. Simple." },
  ],
  steps: [
    { id: uid(), title: "Technical survey", text: "We visit to confirm exact measurements, foundations and any permit needs." },
    { id: uid(), title: "Final price and permits", text: "Your designer confirms the final figure and we handle the paperwork." },
    { id: uid(), title: "Manufacture", text: "Your room is made to order in a Four Seasons factory." },
    { id: uid(), title: "Installation", text: "Most rooms are installed in under two weeks on site." },
  ],
  testimonials: [
    { id: uid(), quote: "We use it every single day, even in the snow. Best thing we've done to the house.", name: "Karen & Mike T.", place: "Naperville, IL" },
    { id: uid(), quote: "The team were tidy, on time and explained everything. The room looks like it was always there.", name: "David R.", place: "Wheaton, IL" },
    { id: uid(), quote: "Seeing it on our own house before we signed made the decision easy.", name: "Priya S.", place: "Aurora, IL" },
  ],
  reviewLine: "Rated 4.9 out of 5 from 312 reviews",
  about:
    "Lakeshore Sunrooms is a family-run Four Seasons dealer serving Naperville and the western suburbs. " +
    "We've designed and installed more than 1,400 sunrooms since 1998.",
  terms:
    "1. This proposal is a guide price based on the design shown and is valid for 30 days.\n" +
    "2. The final price is confirmed after a technical survey of your home. If it changes, you may cancel without charge.\n" +
    "3. A deposit is due on acceptance; the balance is due on completion.\n" +
    "4. Planning and building permits are included where shown.\n" +
    "5. You have a 3-day right to cancel after signing.",
  depositPct: 25,
  validDays: 30,
})

/** Fill fields added since a template was saved, keeping the dealer's section order. */
export function normalizeTemplate(t: Partial<ProposalTemplate> | undefined): ProposalTemplate {
  const d = defaultTemplate()
  const m = { ...d, ...(t ?? {}), dealer: { ...d.dealer, ...(t?.dealer ?? {}) } } as ProposalTemplate
  const have = new Set((t?.sections ?? []).map((s) => s.key))
  m.sections = [...(t?.sections ?? []).filter((s) => SECTION_LABELS[s.key]), ...d.sections.filter((s) => !have.has(s.key) && s.key !== "plans")]
  // plans and elevations belong straight after the sunroom
  if (!have.has("plans")) {
    const i = m.sections.findIndex((s) => s.key === "sunroom")
    m.sections.splice(i + 1, 0, { key: "plans", visible: true })
  }
  return m
}

type TemplateState = { template: ProposalTemplate; save: (t: ProposalTemplate) => void; reset: () => void }

export const useProposalTemplate = create<TemplateState>()(
  persist(
    (set) => ({
      template: defaultTemplate(),
      save: (template) => set({ template }),
      reset: () => set({ template: defaultTemplate() }),
    }),
    { name: "fs-proposal-template", version: 1, merge: (p, c) => ({ ...c, template: normalizeTemplate((p as TemplateState | undefined)?.template) }) },
  ),
)
