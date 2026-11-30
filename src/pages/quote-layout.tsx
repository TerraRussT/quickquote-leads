import * as React from "react"
import { Navigate, Outlet, useLocation, useNavigate, useParams } from "react-router"
import { toast } from "sonner"
import { AppHeader } from "@/components/pricer/app-header"
import { PriceRail } from "@/components/pricer/price-rail"
import { Stepper } from "@/components/pricer/stepper"
import { ViewToggle } from "@/components/pricer/view-toggle"
import { steps, type StepSlug } from "@/components/pricer/steps"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { priceQuote } from "@/lib/pricing"
import { customerErrors } from "@/pages/steps/customer-step"
import type { QuoteContext } from "@/pages/use-quote-context"
import { useQuote, useQuotes, type Selections } from "@/store/quote"
import type { Section } from "@/data/catalogue"
import { has } from "@/edition"

/**
 * The frame around every step: header, connected stepper, the step itself,
 * and the live price rail holding the one primary action.
 */
export function QuoteLayout() {
  const { id } = useParams()
  const quote = useQuote(id)
  const navigate = useNavigate()
  const location = useLocation()
  const setSelection = useQuotes((s) => s.select)
  const update = useQuotes((s) => s.update)
  const [showErrors, setShowErrors] = React.useState(false)
  const mainRef = React.useRef<HTMLElement>(null)

  const slug = (location.pathname.split("/").pop() ?? "customer") as StepSlug
  const index = Math.max(0, steps.findIndex((s) => s.slug === slug))

  // remember the step, so coming back from Design view lands where you were
  React.useEffect(() => {
    if (id) sessionStorage.setItem(`fs-step-${id}`, slug)
  }, [id, slug])
  React.useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 })
    setShowErrors(false)
  }, [slug])

  if (!quote || !id) return <Navigate to="/" replace />

  const breakdown = priceQuote(quote)
  const next = steps[index + 1]
  const furthest = Math.max(quote.furthestStep, index)
  const reached = Object.fromEntries(
    steps.filter((s) => s.section).map((s) => [s.section, steps.findIndex((x) => x.slug === s.slug) <= furthest]),
  ) as Record<Section, boolean>

  const select: QuoteContext["select"] = <K extends keyof Selections>(key: K, value: Selections[K]) => setSelection(id, key, value)

  const onPrimary = () => {
    if (slug === "customer" && customerErrors(quote.customer).length) {
      setShowErrors(true)
      document.querySelector<HTMLInputElement>("[aria-invalid=true]")?.focus()
      return
    }
    if (!next) {
      update(id, { status: "quoted" })
      navigate(`/quote/${id}/proposal`)
      return
    }
    update(id, { furthestStep: Math.max(quote.furthestStep, index + 1) })
    navigate(`/quote/${id}/${next.slug}`)
  }

  const context: QuoteContext = { quote, breakdown, showErrors, select }

  return (
    <div className="flex h-dvh flex-col">
      <AppHeader>
        {has.design && <ViewToggle current="price" onPrice={() => {}} onDesign={() => navigate(`/quote/${id}/design`)} />}
        <div className="hidden min-w-0 items-center gap-3 md:flex">
          <Badge status={quote.status}>{quote.status === "quoted" ? "Quoted" : "Draft"}</Badge>
          <div className="min-w-0 text-right">
            <div className="truncate text-sm font-semibold">{quote.customer.name ? `${quote.customer.name.split(" ").slice(-1)[0]} residence` : "New quote"}</div>
            <div className="truncate text-caption">
              {[quote.customer.street, quote.customer.city].filter(Boolean).join(", ") || "No address yet"} · {quote.number}
            </div>
          </div>
        </div>
      </AppHeader>
      <div className="shrink-0 py-2">
        <Stepper quoteId={id} current={slug} furthest={furthest} />
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)_auto] lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-1 lg:gap-6 lg:px-8 lg:pb-6">
        <main ref={mainRef} className="min-h-0 overflow-y-auto px-4 pt-2 pb-8 md:px-8 lg:px-0">
          <Outlet context={context} />
        </main>
        <aside className="z-10 lg:min-h-0">
          <PriceRail
            breakdown={breakdown}
            financingId={quote.financingId}
            reached={reached}
            primaryLabel={next ? `Continue to ${next.label.toLowerCase()}` : "Preview and send proposal"}
            onPrimary={onPrimary}
            secondary={
              <Button
                variant="link"
                className="text-muted-foreground"
                onClick={() => {
                  toast("Quote saved", { description: quote.number })
                  navigate("/")
                }}
              >
                Save and exit
              </Button>
            }
          />
        </aside>
      </div>
    </div>
  )
}
