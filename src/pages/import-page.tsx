import * as React from "react"
import { Navigate, useLocation } from "react-router"
import { toast } from "sonner"
import { isDesign, toSelections, type Design } from "@/configurator/design"
import { decodeEnquiry, validateEnquiry } from "@/lib/enquiry-email"
import { regionFor } from "@/lib/pricing"
import { makeQuote, useQuotes } from "@/store/quote"

/**
 * /import#e=...  (dealer side, behind login)
 * Turns the design in an enquiry link into a quote and opens it on Review.
 * The same link twice opens the same quote rather than making a copy.
 */
export function ImportPage() {
  const { hash } = useLocation()
  const addQuote = useQuotes((s) => s.addQuote)
  const quotes = useQuotes((s) => s.quotes)
  const done = React.useRef<string | null>(null)

  const target = React.useMemo(() => {
    if (done.current) return done.current
    const raw = new URLSearchParams(hash.replace(/^#/, "")).get("e")
    const decoded = raw ? decodeEnquiry(raw) : null
    const checked = decoded ? validateEnquiry(decoded) : null
    if (!checked?.ok || !isDesign(checked.enquiry.design)) return "invalid"
    const e = checked.enquiry
    const existing = Object.values(quotes).find((q) => q.enquiryId === e.id)
    if (existing) return `/quote/${existing.id}/review`
    const region = regionFor(e.customer.zip)
    const id = addQuote((n) => ({
      ...makeQuote(n, {
        name: e.customer.name,
        email: e.customer.email,
        phone: e.customer.phone,
        street: "",
        zip: e.customer.zip,
        city: region?.city ?? "",
        state: region?.state ?? "",
      }),
      selections: toSelections(e.design as unknown as Design),
      furthestStep: 5,
      source: "web",
      enquiryId: e.id,
    }))
    return `/quote/${id}/review`
  }, [hash, quotes, addQuote])

  React.useEffect(() => {
    if (target === "invalid") toast.error("That enquiry link is incomplete. Ask the customer to send their design again.")
    else if (!done.current) toast.success("Website enquiry opened as a quote")
    done.current = target
  }, [target])

  return <Navigate to={target === "invalid" ? "/" : target} replace />
}
