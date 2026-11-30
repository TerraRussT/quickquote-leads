import { useMemo, useState } from "react"
import { useNavigate } from "react-router"
import { ChevronRight, Plus, Box, Trash2 } from "lucide-react"
import { AppHeader } from "@/components/pricer/app-header"
import { steps } from "@/components/pricer/steps"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { money } from "@/lib/format"
import { priceQuote } from "@/lib/pricing"
import { useQuotes } from "@/store/quote"
import { latestFor, statusLabel, useProposals } from "@/proposal/store"
import { DEMO_TOOLS, has, PRODUCT } from "@/edition"
import { cn } from "@/lib/utils"
import { locale } from "@/i18n"

function ago(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (mins < 1) return "Just now"
  if (mins < 60) return `${mins} min ago`
  const hrs = Math.round(mins / 60)
  if (hrs < 24) return `${hrs} hr ago`
  return new Date(iso).toLocaleDateString(locale(), { month: "short", day: "numeric" })
}

export function QuotesPage() {
  const quoteMap = useQuotes((s) => s.quotes)
  const quotes = useMemo(() => Object.values(quoteMap).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [quoteMap])
  const createQuote = useQuotes((s) => s.createQuote)
  const navigate = useNavigate()
  const proposals = useProposals((s) => s.proposals)
  const removeQuote = useQuotes((s) => s.removeQuote)
  const clearAll = useQuotes((s) => s.clearAll)
  // demo tidy-up: a bin asks once ("Delete") before it removes anything
  const [arming, setArming] = useState<string | null>(null)

  return (
    <div className="flex min-h-dvh flex-col">
      <AppHeader />
      <main className="mx-auto grid w-full max-w-5xl content-start gap-8 px-4 py-10 md:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-eyebrow">{PRODUCT}</p>
            <h1 className="mt-1.5 text-title">Quotes</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            {has.design && (
              <Button size="lg" variant="outline" onClick={() => navigate(`/quote/${createQuote()}/design?welcome`)} title="Start in the 3D configurator, for a visit to the customer's home">
                <Box /> New home visit
              </Button>
            )}
            <Button size="lg" onClick={() => navigate(`/quote/${createQuote()}/customer`)}>
              <Plus /> New quote
            </Button>
          </div>
        </div>

        {quotes.length === 0 ? (
          <Card className="grid place-items-center gap-2 px-6 py-16 text-center">
            <p className="text-heading">No quotes yet</p>
            <p className="text-caption">Start a new quote to price a room in about five minutes.</p>
          </Card>
        ) : (
          <Card className="divide-y overflow-hidden">
            {quotes.map((q) => {
              const step = steps[Math.min(q.furthestStep, steps.length - 1)]
              const prop = latestFor(proposals, q.id)
              return (
                <div key={q.id} className="flex items-stretch" onMouseLeave={() => arming === q.id && setArming(null)}>
                <button
                  onClick={() => navigate(prop ? `/quote/${q.id}/proposal` : `/quote/${q.id}/${q.status === "quoted" ? "review" : step.slug}`)}
                  className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-5 py-4 text-left transition-colors outline-none hover:bg-muted/50 focus-visible:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset md:grid-cols-[minmax(0,2fr)_auto_minmax(0,1fr)_auto_auto]"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{q.customer.name || "New quote"}</span>
                    <span className="block truncate text-caption">
                      {[q.customer.street, q.customer.city && `${q.customer.city}, ${q.customer.state}`].filter(Boolean).join(" · ") || "No address yet"} · {q.number}
                    </span>
                  </span>
                  <span className="flex items-center gap-2 max-md:hidden">
                    {q.source === "web" && <span className="rounded-full border px-2 py-0.5 text-xs font-medium text-muted-foreground">WebWright enquiry</span>}
                    {q.forwards?.length ? <span className="rounded-full border px-2 py-0.5 text-xs font-medium text-muted-foreground">With {q.forwards[q.forwards.length - 1].toName}</span> : null}
                    {q.design3d && has.design && <span className="rounded-full border px-2 py-0.5 text-xs font-medium text-muted-foreground">3D design</span>}
                    {prop ? <Badge status={prop.status}>{statusLabel[prop.status]}</Badge> : <Badge status={q.status}>{q.status === "quoted" ? "Quoted" : `Draft · ${step.label}`}</Badge>}
                  </span>
                  <span className="text-caption max-md:hidden">{ago(q.updatedAt)}</span>
                  <span className="text-right font-semibold tabular max-md:hidden">{money(priceQuote(q).total)}</span>
                  <ChevronRight className="size-5 text-muted-foreground" />
                </button>
                {DEMO_TOOLS && (
                  <button
                    onClick={() => (arming === q.id ? (removeQuote(q.id), setArming(null)) : setArming(q.id))}
                    title="Delete this quote"
                    aria-label={arming === q.id ? "Delete" : "Delete this quote"}
                    className={cn(
                      "my-3 mr-3 flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold transition-colors",
                      arming === q.id ? "bg-destructive text-white" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <Trash2 className="size-4" />
                    {arming === q.id && <span>Delete</span>}
                  </button>
                )}
                </div>
              )
            })}
          </Card>
        )}
        {DEMO_TOOLS && quotes.length > 1 && (
          <div className="flex justify-end" onMouseLeave={() => arming === "all" && setArming(null)}>
            <button
              onClick={() => (arming === "all" ? (clearAll(), setArming(null)) : setArming("all"))}
              className={cn("flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors", arming === "all" ? "bg-destructive text-white" : "text-muted-foreground hover:bg-muted hover:text-foreground")}
            >
              <Trash2 className="size-4" /> {arming === "all" ? "Yes, delete every quote" : "Delete all quotes"}
            </button>
          </div>
        )}
      </main>
    </div>
  )
}
