import { buildEnquiryEmail, importLink, type Enquiry, type EnquiryCustomer } from "@/lib/enquiry-email"
import { summarise, webPrice, type Design } from "@/configurator/design"
import { useInbox, type InboxMessage } from "@/configurator/inbox"
import type { PriceDisplay } from "@/configurator/settings"
import { has, PRICE_URL } from "@/edition"

export function buildEnquiry(design: Design, customer: EnquiryCustomer, display: PriceDisplay): Enquiry {
  const price = webPrice(design, customer.zip)
  return {
    v: 1,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    customer,
    design: { ...design },
    shown: { display, total: Math.round(price.total), monthly: Math.round(price.monthly) },
    summary: summarise(design, customer.zip),
  }
}

/**
 * Sends the enquiry: the /api/enquiry function emails the dealer (when Resend
 * is set up), and a copy always lands in the demo inbox in this browser.
 */
export async function sendEnquiry(enquiry: Enquiry, honeypot = ""): Promise<InboxMessage["emailStatus"]> {
  let status: InboxMessage["emailStatus"] = "offline"
  try {
    const res = await fetch("/api/enquiry", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ enquiry, website: honeypot }),
    })
    const isJson = res.headers.get("content-type")?.includes("application/json")
    if (!isJson) {
      status = "offline" // no /api here, e.g. `npm run dev` or `vite preview`
    } else {
      const body = (await res.json()) as { sent?: boolean; reason?: string }
      status = body.sent ? "sent" : body.reason === "not-configured" ? "not-configured" : "failed"
    }
  } catch {
    status = "offline" // e.g. `npm run dev`, where there is no /api
  }
  // the suite opens it here; WebWright on its own opens it in the Design & Price site, if one is set
  const origin = has.price ? window.location.origin : PRICE_URL
  const link = origin ? importLink(origin, enquiry) : null
  const email = buildEnquiryEmail(enquiry, link, has.price ? "Open in Design & Price" : "Open as a quote")
  useInbox.getState().add({
    id: enquiry.id,
    receivedAt: enquiry.createdAt,
    from: `${enquiry.customer.name} via website`,
    subject: email.subject,
    html: email.html,
    link,
    emailStatus: status,
    read: false,
  })
  return status
}
