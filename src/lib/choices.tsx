import { OptionDrawing } from "@/components/pricer/elevation"
import type { Choice } from "@/components/pricer/choice-group"
import { optionGroups, roomStyles, type GroupKey, type Option } from "@/data/catalogue"
import { deltaFor } from "@/lib/pricing"
import type { Quote } from "@/store/quote"

/** Turn a catalogue option group into choices with live price differences. */
export function choicesFor(q: Quote, key: GroupKey, withDrawings = false): Choice[] {
  const roof = (roomStyles.find((r) => r.id === q.selections.styleId)?.drawing ?? "studio") as "studio" | "cathedral" | "victorian"
  const walls = q.selections.wallSystem as "kneewall" | "fullglass" | "solidsides"
  return (optionGroups[key].options as readonly Option[]).map((o) => ({
    id: o.id,
    name: o.name,
    description: o.description,
    recommended: o.recommended,
    swatch: o.swatch,
    delta: deltaFor(q, key, o.id),
    drawing: withDrawings ? <OptionDrawing kind={o.drawing} roof={roof} walls={walls} /> : undefined,
  }))
}
