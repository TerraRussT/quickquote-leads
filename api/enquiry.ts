/**
 * POST /api/enquiry  (Vercel Function)
 * Sends a website enquiry to the dealer by email, using Resend (resend.com).
 *
 * Set these in Vercel → Settings → Environment Variables:
 *   RESEND_API_KEY   your Resend API key
 *   ENQUIRY_TO       where enquiries go, e.g. russell.thomas@rpssoftware.co.uk
 *   ENQUIRY_FROM     optional; defaults to Resend's test sender, which can only
 *                    send to the email address your Resend account was created with
 *   PUBLIC_APP_URL   optional; the site's address for the "Open in Design & Price" link
 *
 * Without RESEND_API_KEY it answers { sent: false, reason: "not-configured" }
 * and the website still shows the enquiry in the demo inbox.
 */
import { buildEnquiryEmail, importLink, validateEnquiry } from "../src/lib/enquiry-email.js"

export const config = { runtime: "nodejs", maxDuration: 10 }

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } })

export async function POST(request: Request) {
  let raw: unknown
  try {
    const text = await request.text()
    if (text.length > 20_000) return json({ sent: false, reason: "too-large" }, 413)
    raw = JSON.parse(text)
  } catch {
    return json({ sent: false, reason: "bad-json" }, 400)
  }

  // Simple bot trap: a hidden field real people never fill in.
  if ((raw as { website?: string })?.website) return json({ sent: true })

  const checked = validateEnquiry((raw as { enquiry?: unknown })?.enquiry)
  if (!checked.ok) return json({ sent: false, reason: checked.error }, 400)

  // where the design opens as a quote. The WebWright-only build has no quotes of its own: its
  // link goes to the pricer's site (PUBLIC_APP_URL), or there's no link at all.
  const webOnly = process.env.VITE_EDITION === "webwright"
  const origin = process.env.PUBLIC_APP_URL?.replace(/\/$/, "") || (webOnly ? null : new URL(request.url).origin)
  const link = origin ? importLink(origin, checked.enquiry) : null
  const email = buildEnquiryEmail(checked.enquiry, link, webOnly ? "Open as a quote" : "Open in Design & Price")

  const key = process.env.RESEND_API_KEY
  const to = process.env.ENQUIRY_TO
  if (!key || !to) return json({ sent: false, reason: "not-configured", link })

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.ENQUIRY_FROM || "Four Seasons Design & Price <onboarding@resend.dev>",
      to: to.split(",").map((s) => s.trim()),
      reply_to: checked.enquiry.customer.email,
      subject: email.subject,
      html: email.html,
      text: email.text,
    }),
  })
  if (!res.ok) {
    console.error("Resend error", res.status, await res.text())
    return json({ sent: false, reason: "email-failed", link }, 502)
  }
  return json({ sent: true, link })
}
