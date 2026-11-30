/**
 * ENQUIRY EMAIL (shared by the browser and the /api/enquiry function)
 * --------------------------------------------------------------------
 * No imports on purpose: the Vercel function bundles this file directly.
 * The email is built on the SERVER from structured data, so nobody can use
 * the endpoint to send arbitrary HTML or links.
 */

export type Summary = { label: string; value: string }[]

export type EnquiryCustomer = {
  name: string
  email: string
  phone: string
  zip: string
  message: string
}

export type Enquiry = {
  v: 1
  id: string
  createdAt: string
  customer: EnquiryCustomer
  /** The design, as the configurator stores it (see src/configurator/design.ts). */
  design: Record<string, string | number>
  /** What the homeowner saw on the website. */
  shown: { display: "total" | "monthly" | "both" | "hidden"; total: number; monthly: number }
  summary: Summary
}

/* ---------- link encoding: the whole enquiry travels in the link's #fragment ---------- */

export function encodeEnquiry(e: Enquiry): string {
  const bytes = new TextEncoder().encode(JSON.stringify(e))
  let bin = ""
  bytes.forEach((b) => (bin += String.fromCharCode(b)))
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}

export function decodeEnquiry(s: string): Enquiry | null {
  try {
    const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)
    const bin = atob(b64)
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
    const e = JSON.parse(new TextDecoder().decode(bytes)) as Enquiry
    return e && e.v === 1 && e.customer && e.design ? e : null
  } catch {
    return null
  }
}

export const importLink = (origin: string, e: Enquiry) => `${origin}/import#e=${encodeEnquiry(e)}`

/* ---------- validation ---------- */

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "")

export function validateEnquiry(raw: unknown): { ok: true; enquiry: Enquiry } | { ok: false; error: string } {
  const e = raw as Enquiry
  if (!e || e.v !== 1 || !e.customer || !e.design || !Array.isArray(e.summary)) return { ok: false, error: "Malformed enquiry" }
  const customer: EnquiryCustomer = {
    name: clean(e.customer.name, 80),
    email: clean(e.customer.email, 120),
    phone: clean(e.customer.phone, 40),
    zip: clean(e.customer.zip, 10),
    message: clean(e.customer.message, 1000),
  }
  if (!customer.name) return { ok: false, error: "Name is required" }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) return { ok: false, error: "A valid email is required" }
  const summary = e.summary.slice(0, 12).map((r) => ({ label: clean(r?.label, 40), value: clean(r?.value, 120) }))
  const shown = {
    display: (["total", "monthly", "both", "hidden"] as const).includes(e.shown?.display) ? e.shown.display : "hidden",
    total: Number(e.shown?.total) || 0,
    monthly: Number(e.shown?.monthly) || 0,
  }
  return { ok: true, enquiry: { v: 1, id: clean(e.id, 60) || "enq", createdAt: clean(e.createdAt, 40), customer, design: e.design, shown, summary } }
}

/* ---------- the email ---------- */

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!)
const usd = (n: number) => "$" + Math.round(n).toLocaleString("en-US")

/** link: where the design opens as a quote (null when there's no pricer to open it in); label: the button's words */
export function buildEnquiryEmail(e: Enquiry, link: string | null, label = "Open in Design & Price") {
  const c = e.customer
  const area = e.summary.find((r) => r.label === "Area")?.value
  const subject = `New sunroom enquiry: ${c.name}${area && area !== "Not given" ? `, ${area}` : ""}`
  const priceLine =
    e.shown.display === "hidden"
      ? "Price was hidden on the website."
      : e.shown.display === "monthly"
        ? `Shown on the website: from ${usd(e.shown.monthly)}/mo (guide price, final figure after survey)`
        : e.shown.display === "both"
          ? `Shown on the website: from ${usd(e.shown.total)} or from ${usd(e.shown.monthly)}/mo (guide price, final figure after survey)`
          : `Shown on the website: from ${usd(e.shown.total)} (guide price, final figure after survey)`
  const rows = e.summary
    .map((r) => `<tr><td style="padding:8px 0;color:#5b636e;font-size:14px;width:40%">${esc(r.label)}</td><td style="padding:8px 0;font-size:14px;font-weight:600">${esc(r.value)}</td></tr>`)
    .join("")
  const strip = ["#7EC0AD", "#89B646", "#F89B37", "#C21E87"].map((col) => `<td style="height:4px;background:${col}"></td>`).join("")
  const html = `<!doctype html><html><body style="margin:0;background:#f0f1ef;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#060712">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f0f1ef;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e3e4e1">
<tr>${strip}</tr>
<tr><td colspan="4" style="padding:28px 28px 8px">
<div style="font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#5b636e">New website enquiry</div>
<h1 style="margin:6px 0 4px;font-size:22px;line-height:1.25">${esc(c.name)} designed a sunroom</h1>
<p style="margin:0;color:#5b636e;font-size:14px">${esc(priceLine)}</p>
</td></tr>
<tr><td colspan="4" style="padding:16px 28px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #e3e4e1">${rows}</table></td></tr>
<tr><td colspan="4" style="padding:0 28px 8px">
<div style="font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#5b636e;margin-bottom:6px">Contact</div>
<p style="margin:0;font-size:14px;line-height:1.6">${esc(c.name)}<br><a href="mailto:${esc(c.email)}" style="color:#060712">${esc(c.email)}</a>${c.phone ? `<br>${esc(c.phone)}` : ""}${c.zip ? `<br>ZIP ${esc(c.zip)}` : ""}</p>
${c.message ? `<p style="margin:12px 0 0;padding:12px 14px;background:#f0f1ef;border-radius:10px;font-size:14px;line-height:1.5">${esc(c.message)}</p>` : ""}
</td></tr>
${
  link
    ? `<tr><td colspan="4" style="padding:20px 28px 28px">
<a href="${esc(link)}" style="display:inline-block;background:#060712;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:14px 22px;border-radius:12px">${esc(label)}</a>
<p style="margin:12px 0 0;color:#5b636e;font-size:12px">Opens this design as a new quote. You'll be asked to log in.</p>
</td></tr>`
    : `<tr><td colspan="4" style="padding:8px 28px 20px"></td></tr>`
}
</table>
<p style="color:#8a9099;font-size:11px;margin:14px 0 0">Four Seasons · proof of concept by RPS Software · placeholder prices</p>
</td></tr></table></body></html>`
  const text = `${subject}\n\n${priceLine}\n\n${e.summary.map((r) => `${r.label}: ${r.value}`).join("\n")}\n\nContact: ${c.name}, ${c.email}${c.phone ? ", " + c.phone : ""}\n${c.message ? "\nMessage: " + c.message + "\n" : ""}${link ? `\n${label}: ${link}\n` : ""}`
  return { subject, html, text }
}
