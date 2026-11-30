/**
 * PRICING ENGINE
 * Pure functions: a quote's selections in, a price breakdown out.
 * No prices live here. They all come from src/data/catalogue.ts.
 */
import {
  financing,
  optionGroups,
  permit,
  promotion,
  regions,
  roomStyles,
  series,
  sizeLimits,
  type GroupKey,
  type Option,
  type Rate,
  type Section,
} from "@/data/catalogue"
import type { Quote, Selections } from "@/store/quote"

export type Line = { section: Section; label: string; detail?: string; amount: number }

export type Breakdown = {
  lines: Line[]
  sections: Record<Section, number>
  msrp: number
  discount: number
  total: number
  geometry: Geometry
}

export type Geometry = { area: number; wallRun: number; openings: number }

export const sectionLabels: Record<Section, string> = {
  room: "Room",
  walls: "Walls and doors",
  roof: "Roof",
  site: "Site work",
}

export function geometry(s: Pick<Selections, "width" | "projection">): Geometry {
  const area = s.width * s.projection
  const wallRun = s.width + 2 * s.projection
  // One opening every few feet of wall, minus one bay for the door.
  const openings = Math.max(2, Math.floor(wallRun / sizeLimits.openingEvery) - 1)
  return { area, wallRun, openings }
}

function rateAmount(rate: Rate, g: Geometry, regionFactor = 1): number {
  switch (rate.kind) {
    case "flat":
      return rate.amount * regionFactor
    case "perSqFt":
      return rate.amount * g.area * regionFactor
    case "perWallFt":
      return rate.amount * g.wallRun
    case "perOpening":
      return rate.amount * g.openings
  }
}

export function findOption(group: GroupKey, id: string): Option {
  const opts = optionGroups[group].options as readonly Option[]
  return opts.find((o) => o.id === id) ?? opts[0]
}

export function regionFor(zip: string) {
  return regions[zip.trim()] ?? null
}

export function priceQuote(q: Pick<Quote, "selections" | "customer" | "promotionApplied"> & Partial<Pick<Quote, "extraDoors">>): Breakdown {
  const s = q.selections
  const g = geometry(s)
  const regionFactor = regionFor(q.customer.zip)?.factor ?? 1
  const lines: Line[] = []

  // Room shell
  const ser = series.find((x) => x.id === s.seriesId) ?? series[0]
  const style = roomStyles.find((x) => x.id === s.styleId) ?? roomStyles[0]
  const shell = Math.max(ser.minimum, g.area * ser.perSqFt) * style.factor
  lines.push({ section: "room", label: `${ser.name}, ${style.name}`, detail: `${s.width} × ${s.projection} ft · ${g.area} sq ft`, amount: shell })

  // Option groups. Site work is adjusted by region.
  for (const key of Object.keys(optionGroups) as GroupKey[]) {
    const group = optionGroups[key]
    const opt = findOption(key, s[key])
    const amount = rateAmount(opt.rate, g, group.section === "site" ? regionFactor : 1)
    if (amount !== 0 || group.section !== "site") {
      lines.push({ section: group.section, label: opt.name, detail: group.label, amount })
    }
  }
  // doors on other walls, from the 3D design: each at its door's rate
  for (const d of q.extraDoors ?? []) {
    const opt = findOption("door", d.type)
    lines.push({ section: "walls", label: opt.name, detail: `${d.wall[0].toUpperCase()}${d.wall.slice(1)} wall · ${d.w}″`, amount: rateAmount(opt.rate, g) })
  }
  if (s.permit) lines.push({ section: "site", label: permit.name, amount: permit.amount * regionFactor })

  const sections: Record<Section, number> = { room: 0, walls: 0, roof: 0, site: 0 }
  for (const l of lines) sections[l.section] += l.amount
  const msrp = Object.values(sections).reduce((a, b) => a + b, 0)
  const discount = promotion.active && q.promotionApplied ? msrp * (promotion.percent / 100) : 0
  return { lines, sections, msrp, discount, total: msrp - discount, geometry: g }
}

/** What the total would change by if `key` were set to `value`. Drives the "+ $2,140" on each option. */
export function deltaFor<K extends keyof Selections>(q: Quote, key: K, value: Selections[K]): number {
  const now = priceQuote(q).total
  const next = priceQuote({ ...q, selections: { ...q.selections, [key]: value } }).total
  return Math.round(next - now)
}

/** Standard amortised monthly payment. */
export function monthly(total: number, months: number, apr: number): number {
  const r = apr / 100 / 12
  return r === 0 ? total / months : (total * r) / (1 - Math.pow(1 + r, -months))
}

export function financingPlan(id: string) {
  return financing.find((f) => f.id === id) ?? financing[0]
}
