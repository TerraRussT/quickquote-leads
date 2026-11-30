import { useInbox } from "@/configurator/inbox"
import { colour, COMFORT, describe, FABRICS, layoutOf, LIGHTING, priceOf, SCREEN_SIDES, type EqDesign } from "@/equinox/catalogue"
import { money } from "@/lib/format"
import { BRAND } from "@/equinox/brand"

export type EqCustomer = { name: string; email: string; phone: string; zip: string; message: string }

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!)

/** The design as a dealer reads it: the spec, the price lines and the customer. */
export function specRows(d: EqDesign): [string, string][] {
  const L = layoutOf(d)
  return [
    ["Mount", d.mount === "attached" ? "Attached to the house" : "Freestanding"],
    ["Size", `${d.width} ft wide × ${d.projection} ft out, ${d.height} ft clear height`],
    ["Structure", `${L.baysX * L.baysZ} bay${L.baysX * L.baysZ > 1 ? "s" : ""}, ${L.posts} posts, louvers span ${L.louverSpan.toFixed(1)} ft`],
    ["Frame colour", colour(d.frame).name],
    ["Louver colour", colour(d.louver).name],
    ["Lighting", LIGHTING.find((l) => l.id === d.lighting)!.name],
    ["Screens", d.screens === "none" ? "None" : `${SCREEN_SIDES.find((s) => s.id === d.screens)!.name}, ${FABRICS.find((f) => f.id === d.fabric)!.name} fabric`],
    ["Comfort and control", COMFORT.filter((c) => d[c.id]).map((c) => c.name).join(", ") || "None"],
  ]
}

/**
 * Sends the enquiry. For the demo it lands in the dealer inbox in this browser
 * (the same inbox as the Four Seasons sunroom designer). In production it would
 * go to the nearest Equinox dealer by ZIP, and into their CRM.
 */
export function sendEqEnquiry(d: EqDesign, c: EqCustomer, picture?: string) {
  const price = priceOf(d)
  const id = crypto.randomUUID()
  const rows = specRows(d)
    .map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0;color:#5d6168">${esc(k)}</td><td style="padding:4px 0">${esc(v)}</td></tr>`)
    .join("")
  const lines = price.lines.map((l) => `<tr><td style="padding:3px 12px 3px 0">${esc(l.label)}</td><td style="text-align:right">${money(l.amount)}</td></tr>`).join("")
  const html = `<div style="font-family:system-ui,sans-serif;color:#1f2124">
<p><b>${esc(c.name)}</b> designed a ${esc(BRAND.product.toLowerCase())} on the website.</p>
<p>${esc(c.email)}${c.phone ? ` · ${esc(c.phone)}` : ""} · ZIP ${esc(c.zip)}</p>
${c.message ? `<p style="background:#f6f6f4;padding:10px;border-radius:8px">“${esc(c.message)}”</p>` : ""}
${picture ? `<img src="${picture}" alt="Their design" style="width:100%;max-width:640px;border-radius:12px"/>` : ""}
<h3>Their design</h3><table>${rows}</table>
<h3>Price they saw</h3><table>${lines}<tr><td style="padding-top:6px"><b>Total</b></td><td style="text-align:right;padding-top:6px"><b>${money(price.total)}</b></td></tr></table>
<p style="color:#5d6168;font-size:12px">Placeholder prices for demonstration.</p></div>`
  useInbox.getState().add({
    id,
    receivedAt: new Date().toISOString(),
    from: `${c.name} via ${BRAND.source}`,
    subject: `${BRAND.source} design: ${describe(d)} · ${money(price.total)}`,
    html,
    link: null,
    emailStatus: "offline",
    read: false,
  })
  return id
}
