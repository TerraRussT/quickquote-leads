import { ChoiceGroup } from "@/components/pricer/choice-group"
import { Elevation } from "@/components/pricer/elevation"
import { SizeControl } from "@/components/pricer/size-control"
import { StepHeading } from "@/components/pricer/step-heading"
import { roomStyles, series, sizeLimits } from "@/data/catalogue"
import { deltaFor } from "@/lib/pricing"
import { choicesFor } from "@/lib/choices"
import { feet } from "@/lib/format"
import { useQuoteContext } from "@/pages/use-quote-context"

export function RoomStep() {
  const { quote, breakdown, select } = useQuoteContext()
  const s = quote.selections

  return (
    <div className="grid gap-8">
      <StepHeading step="room" aside={`${feet(s.width)} × ${feet(s.projection)} · ${breakdown.geometry.area} sq ft`} />

      <ChoiceGroup
        label="Room style"
        value={s.styleId}
        onChange={(v) => select("styleId", v)}
        choices={roomStyles.map((r) => ({
          id: r.id,
          name: r.name,
          description: r.description,
          recommended: "recommended" in r,
          delta: deltaFor(quote, "styleId", r.id),
          drawing: <Elevation roof={r.drawing} walls={s.wallSystem as "fullglass"} strokeWidth={2} />,
        }))}
      />

      <ChoiceGroup
        label="Product"
        variant="segments"
        value={s.seriesId}
        onChange={(v) => select("seriesId", v)}
        choices={series.map((x) => ({ id: x.id, name: x.name, recommended: "recommended" in x, delta: deltaFor(quote, "seriesId", x.id) }))}
        hint={series.find((x) => x.id === s.seriesId)?.description}
      />

      <ChoiceGroup label="Frame colour" variant="segments" value={s.frame} onChange={(v) => select("frame", v)} choices={choicesFor(quote, "frame")} />

      <section className="grid gap-4 sm:grid-cols-2">
        <SizeControl label="Width" {...sizeLimits.width} value={s.width} onChange={(v) => select("width", v)} />
        <SizeControl label="Projection" {...sizeLimits.projection} value={s.projection} onChange={(v) => select("projection", v)} />
      </section>
    </div>
  )
}
