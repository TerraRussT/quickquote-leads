import { Link } from "react-router"
import * as React from "react"
import { Box, Pencil } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Drawings } from "@/design3d/components/drawings"
import { drawingFor } from "@/design3d/drawing-data"
import { ChoiceGroup } from "@/components/pricer/choice-group"
import { StepHeading } from "@/components/pricer/step-heading"
import { keyColor, steps } from "@/components/pricer/steps"
import { Card } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { financing, promotion, type Section } from "@/data/catalogue"
import { money } from "@/lib/format"
import { monthly, sectionLabels } from "@/lib/pricing"
import { useQuoteContext } from "@/pages/use-quote-context"
import { useQuotes } from "@/store/quote"

export function ReviewStep() {
  const { quote, breakdown } = useQuoteContext()
  const update = useQuotes((s) => s.update)
  const c = quote.customer

  return (
    <div className="grid gap-8">
      <StepHeading step="review" aside={`${quote.number} · ${c.name || "No name yet"}`} />

      <div className="grid gap-4 xl:grid-cols-2">
        {(Object.keys(sectionLabels) as Section[]).map((section) => {
          const step = steps.find((s) => s.section === section)!
          return (
            <Card key={section} className="overflow-hidden">
              <div className="flex items-center justify-between gap-3 border-b px-5 py-3" style={{ boxShadow: `inset 4px 0 0 ${keyColor[section]}` }}>
                <h2 className="text-heading">{sectionLabels[section]}</h2>
                <Link to={`/quote/${quote.id}/${step.slug}`} className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
                  <Pencil className="size-3.5" /> Change
                </Link>
              </div>
              <ul className="divide-y px-5">
                {breakdown.lines
                  .filter((l) => l.section === section)
                  .map((l, i) => (
                    <li key={i} className="flex items-baseline justify-between gap-4 py-3 text-sm">
                      <span className="min-w-0">
                        <span className="font-medium">{l.label}</span>
                        {l.detail && <span className="block text-caption">{l.detail}</span>}
                      </span>
                      <span className="tabular">{money(l.amount)}</span>
                    </li>
                  ))}
              </ul>
              <div className="flex justify-between border-t bg-muted/50 px-5 py-3 text-sm font-semibold">
                <span>Subtotal</span>
                <span className="tabular">{money(breakdown.sections[section])}</span>
              </div>
            </Card>
          )
        })}
      </div>

      <PlansCard />

      <ChoiceGroup
        label="Financing"
        variant="segments"
        value={quote.financingId}
        onChange={(v) => update(quote.id, { financingId: v })}
        choices={financing.map((f) => ({
          id: f.id,
          name: `${money(monthly(breakdown.total, f.months, f.apr))}/mo`,
          recommended: "recommended" in f,
        }))}
        hint={financing.map((f) => `${f.months} months at ${f.apr}% APR`).join(" · ") + " · placeholder rates"}
      />

      {promotion.active && (
        <div className="flex min-h-14 items-center justify-between gap-4 rounded-2xl border bg-card px-4 py-3">
          <div>
            <Label htmlFor="promo" className="text-heading">
              {promotion.name} · {promotion.percent}% off
            </Label>
            <p className="text-caption">
              {quote.promotionApplied ? `Saves ${money(breakdown.discount)} on this quote.` : `Would save ${money(breakdown.msrp * (promotion.percent / 100))}.`}
            </p>
          </div>
          <Switch id="promo" checked={quote.promotionApplied} onCheckedChange={(v) => update(quote.id, { promotionApplied: v })} />
        </div>
      )}

      <dl className="grid max-w-md gap-2 text-sm">
        <div className="flex justify-between"><dt className="text-muted-foreground">MSRP</dt><dd className="tabular">{money(breakdown.msrp)}</dd></div>
        {breakdown.discount > 0 && (
          <div className="flex justify-between"><dt className="text-muted-foreground">{promotion.name}</dt><dd className="tabular">− {money(breakdown.discount)}</dd></div>
        )}
        <div className="flex justify-between border-t pt-2 text-base font-semibold"><dt>Customer price</dt><dd className="tabular">{money(breakdown.total)}</dd></div>
      </dl>
    </div>
  )
}

/** The plan and elevations that go on the proposal, from the 3D design or the selections. */
function PlansCard() {
  const { quote } = useQuoteContext()
  const drawing = React.useMemo(() => drawingFor(quote), [quote])
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
        <div>
          <h2 className="text-heading">Plans and elevations</h2>
          <p className="text-caption">{quote.design3d ? "From the 3D design" : "Drawn from this quote. Open Design view to place doors, frames and notes."}</p>
        </div>
        <Button variant="outline" asChild>
          <Link to={`/quote/${quote.id}/design`}>
            <Box className="size-4" /> {quote.design3d ? "Open in Design view" : "Design in 3D"}
          </Link>
        </Button>
      </div>
      <div className={quote.homePhoto ? "grid gap-4 p-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]" : "p-4"}>
        <Drawings d={drawing.design} site={drawing.site} className="h-[400px]" />
        {quote.homePhoto && (
          <figure className="grid content-start gap-2">
            <img src={quote.homePhoto} alt="The room on a photo of the customer's home" className="w-full rounded-xl border" />
            <figcaption className="text-caption">On your home · goes on the proposal</figcaption>
          </figure>
        )}
      </div>
      {!!quote.proposalImages?.length && (
        <div className="border-t px-4 py-3">
          <p className="text-eyebrow">Visionary pictures on the proposal · {quote.proposalImages.length}/3</p>
          <div className="mt-2 flex flex-wrap gap-3">
            {quote.proposalImages.map((im) => (
              <figure key={im.id} className="grid gap-1">
                <img src={im.image} alt={im.label} className="h-28 rounded-lg border object-cover" />
                <figcaption className="text-caption">{im.label}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      )}
    </Card>
  )
}
