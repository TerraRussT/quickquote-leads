import { ChoiceGroup } from "@/components/pricer/choice-group"
import { StepHeading } from "@/components/pricer/step-heading"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { permit } from "@/data/catalogue"
import { choicesFor } from "@/lib/choices"
import { money } from "@/lib/format"
import { regionFor } from "@/lib/pricing"
import { useQuoteContext } from "@/pages/use-quote-context"

export function SiteStep() {
  const { quote, select } = useQuoteContext()
  const s = quote.selections
  const region = regionFor(quote.customer.zip)

  return (
    <div className="grid gap-8">
      <StepHeading step="site" aside={region ? `Priced for ${region.city}, ${region.state}` : "Standard rates (no ZIP entered)"} />
      <ChoiceGroup label="Foundation" variant="segments" value={s.foundation} onChange={(v) => select("foundation", v)} choices={choicesFor(quote, "foundation")} />
      <ChoiceGroup label="Electrical" variant="segments" value={s.electrical} onChange={(v) => select("electrical", v)} choices={choicesFor(quote, "electrical")} />
      <ChoiceGroup label="Heating and cooling" variant="segments" value={s.climate} onChange={(v) => select("climate", v)} choices={choicesFor(quote, "climate")} />
      <div className="flex min-h-14 items-center justify-between gap-4 rounded-2xl border bg-card px-4 py-3">
        <div>
          <Label htmlFor="permit" className="text-heading">
            {permit.name}
          </Label>
          <p className="text-caption">We pull the permit and supply stamped drawings. {money(permit.amount)} before area rates.</p>
        </div>
        <Switch id="permit" checked={s.permit} onCheckedChange={(v) => select("permit", v)} />
      </div>
    </div>
  )
}
