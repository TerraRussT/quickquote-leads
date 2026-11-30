/**
 * A homeowner's design from the website configurator, and how it maps onto
 * the pricer. The configurator only asks the visual questions (Hick's law);
 * every other option starts on the pricer's recommended default, so the web
 * price and the pricer price come from the same engine and always agree.
 */
import { financing, optionGroups, roomStyles, sizeLimits } from "@/data/catalogue"
import { defaultSelections, type Selections } from "@/store/quote"
import { financingPlan, findOption, monthly, priceQuote, regionFor } from "@/lib/pricing"
import { feet } from "@/lib/format"
import type { Summary } from "@/lib/enquiry-email"

export type Design = {
  house: string
  styleId: "studio" | "cathedral" | "victorian"
  width: number
  projection: number
  wallSystem: "kneewall" | "fullglass" | "solidsides"
  roof: "panel" | "glass"
  frame: "white" | "sandstone" | "driftwood" | "charcoal"
}

export const defaultDesign: Design = {
  house: "colonial",
  styleId: "studio",
  width: sizeLimits.width.default,
  projection: sizeLimits.projection.default,
  wallSystem: "kneewall",
  roof: "glass", // glass looks best in the renders; Four Seasons asked for it as the default
  frame: "white",
}

/** The roof choice on the web maps to these pricer roof options. */
export const roofOption: Record<Design["roof"], string> = { panel: "panel6", glass: "glassroof" }

export function toSelections(d: Design): Selections {
  return {
    ...defaultSelections(),
    styleId: d.styleId,
    width: d.width,
    projection: d.projection,
    wallSystem: d.wallSystem,
    roof: roofOption[d.roof],
    frame: d.frame,
  }
}

export function webPrice(d: Design, zip = "") {
  const b = priceQuote({ selections: toSelections(d), customer: { name: "", email: "", phone: "", street: "", zip, city: "", state: "" }, promotionApplied: false })
  const plan = financingPlan(financing.find((f) => "recommended" in f)?.id ?? financing[0].id)
  return { total: b.total, monthly: monthly(b.total, plan.months, plan.apr), months: plan.months, apr: plan.apr }
}

export const frameHex = (id: string) => findOption("frame", id).swatch ?? "#F2F2EE"

/** Human-readable spec lines for the email and the inbox. */
export function summarise(d: Design, zip = ""): Summary {
  const style = roomStyles.find((r) => r.id === d.styleId) ?? roomStyles[0]
  const region = regionFor(zip)
  return [
    { label: "Room style", value: style.name },
    { label: "Size", value: `${feet(d.width)} wide × ${feet(d.projection)} projection` },
    { label: "Walls", value: findOption("wallSystem", d.wallSystem).name },
    { label: "Roof", value: findOption("roof", roofOption[d.roof]).name },
    { label: "Frame colour", value: findOption("frame", d.frame).name },
    { label: "Area", value: region ? `${region.city}, ${region.state}` : zip || "Not given" },
  ]
}

/** Options the configurator offers, straight from the shared catalogue. */
export const webChoices = {
  styles: roomStyles,
  walls: optionGroups.wallSystem.options,
  frames: optionGroups.frame.options,
}

/** Defensive check for designs that arrive in a link. */
export function isDesign(x: unknown): x is Design {
  const d = x as Design
  return (
    !!d &&
    ["studio", "cathedral", "victorian"].includes(d.styleId) &&
    ["kneewall", "fullglass", "solidsides"].includes(d.wallSystem) &&
    ["panel", "glass"].includes(d.roof) &&
    ["white", "sandstone", "driftwood", "charcoal"].includes(d.frame) &&
    typeof d.width === "number" &&
    typeof d.projection === "number" &&
    d.width >= sizeLimits.width.min &&
    d.width <= sizeLimits.width.max &&
    d.projection >= sizeLimits.projection.min &&
    d.projection <= sizeLimits.projection.max
  )
}
