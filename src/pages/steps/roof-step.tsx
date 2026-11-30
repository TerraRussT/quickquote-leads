import { ChoiceGroup } from "@/components/pricer/choice-group"
import { Elevation } from "@/components/pricer/elevation"
import { StepHeading } from "@/components/pricer/step-heading"
import { roomStyles } from "@/data/catalogue"
import { choicesFor } from "@/lib/choices"
import { feet } from "@/lib/format"
import { useQuoteContext } from "@/pages/use-quote-context"

export function RoofStep() {
  const { quote, select } = useQuoteContext()
  const s = quote.selections
  const style = roomStyles.find((r) => r.id === s.styleId) ?? roomStyles[0]

  return (
    <div className="grid gap-8">
      <StepHeading step="roof" aside={`${style.name} roof`} />
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
        <div className="grid content-start gap-8">
          <ChoiceGroup label="Roof" variant="segments" value={s.roof} onChange={(v) => select("roof", v)} choices={choicesFor(quote, "roof")} hint="Panel roofs are insulated aluminum with a no-leak seal." />
          <ChoiceGroup label="Ceiling finish" variant="segments" value={s.ceiling} onChange={(v) => select("ceiling", v)} choices={choicesFor(quote, "ceiling")} />
        </div>
        <figure className="grid content-start gap-3 rounded-2xl bg-muted p-5">
          <figcaption className="text-eyebrow">Live preview · front elevation</figcaption>
          <div className="aspect-[59/32] text-foreground">
            <Elevation roof={style.drawing} walls={s.wallSystem as "fullglass"} dims={[feet(s.width), "8′ 0″"]} />
          </div>
        </figure>
      </div>
    </div>
  )
}
