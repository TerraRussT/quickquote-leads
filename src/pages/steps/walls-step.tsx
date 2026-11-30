import { ChoiceGroup } from "@/components/pricer/choice-group"
import { StepHeading } from "@/components/pricer/step-heading"
import { choicesFor } from "@/lib/choices"
import { useQuoteContext } from "@/pages/use-quote-context"

export function WallsStep() {
  const { quote, breakdown, select } = useQuoteContext()
  const s = quote.selections
  const g = breakdown.geometry

  return (
    <div className="grid gap-8">
      <StepHeading step="walls" aside={`Front and both sides · ${g.wallRun} ft of wall · ${g.openings} windows`} />
      <ChoiceGroup label="Wall system" value={s.wallSystem} onChange={(v) => select("wallSystem", v)} choices={choicesFor(quote, "wallSystem", true)} />
      <ChoiceGroup
        label="Window style"
        variant="segments"
        value={s.window}
        onChange={(v) => select("window", v)}
        choices={choicesFor(quote, "window")}
        hint="All three use the 3¼″ welded vinyl frame."
      />
      <ChoiceGroup label="Main door" variant="segments" value={s.door} onChange={(v) => select("door", v)} choices={choicesFor(quote, "door")} />
      <ChoiceGroup label="Glass" variant="segments" value={s.glass} onChange={(v) => select("glass", v)} choices={choicesFor(quote, "glass")} />
    </div>
  )
}
