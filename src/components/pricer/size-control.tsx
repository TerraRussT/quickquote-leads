import { Minus, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { feet } from "@/lib/format"

/** A number chosen with 56px − / + buttons rather than typed (fewer keystrokes, no bad input). */
export function SizeControl({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (v: number) => void
}) {
  const id = `size-${label.toLowerCase().replace(/\s+/g, "-")}`
  return (
    <div className="grid gap-2">
      <span id={id} className="text-label">
        {label}
      </span>
      <div role="group" aria-labelledby={id} className="flex h-14 items-center rounded-lg border border-input bg-card">
        <Button variant="ghost" size="icon" className="m-1.5 size-11" aria-label={`Decrease ${label}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))}>
          <Minus />
        </Button>
        <output aria-live="polite" className="flex-1 text-center text-lg font-semibold tabular">
          {feet(value)}
        </output>
        <Button variant="ghost" size="icon" className="m-1.5 size-11" aria-label={`Increase ${label}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))}>
          <Plus />
        </Button>
      </div>
      <span className="text-caption">
        {feet(min)} to {feet(max)}
      </span>
    </div>
  )
}
