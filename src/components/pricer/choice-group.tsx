import { Check } from "lucide-react"
import { RadioGroup } from "radix-ui"
import { cn } from "@/lib/utils"
import { signedMoney } from "@/lib/format"

export type Choice = {
  id: string
  name: string
  description?: string
  /** Price change if picked, against the current selection. */
  delta?: number
  recommended?: boolean
  drawing?: React.ReactNode
  /** A colour chip shown before the name (frame colours). */
  swatch?: string
}

/**
 * Hick's law in one component: a single decision with about three big answers.
 * `tiles` = visual cards with drawings; `segments` = compact row of buttons.
 * Built on Radix RadioGroup, so arrow keys and screen readers work.
 */
export function ChoiceGroup({
  label,
  value,
  onChange,
  choices,
  variant = "tiles",
  hint,
}: {
  label: string
  value: string
  onChange: (id: string) => void
  choices: Choice[]
  variant?: "tiles" | "segments"
  hint?: React.ReactNode
}) {
  return (
    <fieldset className="grid min-w-0 gap-3">
      <legend className="mb-3 text-label">{label}</legend>
      <RadioGroup.Root
        value={value}
        onValueChange={onChange}
        aria-label={label}
        className={cn("grid gap-3", choices.length === 2 ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-3")}
      >
        {choices.map((c) => {
          const selected = c.id === value
          return (
            <RadioGroup.Item
              key={c.id}
              value={c.id}
              className={cn(
                "group relative rounded-2xl border bg-card text-left transition-[border-color,box-shadow,transform] duration-150 outline-none active:scale-[0.99]",
                "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                "data-[state=checked]:border-foreground data-[state=checked]:shadow-[0_0_0_3px_color-mix(in_srgb,var(--season-orange)_28%,transparent)]",
                variant === "tiles" ? "flex flex-col gap-3 p-3" : "flex min-h-14 items-center gap-3 px-4 py-3",
              )}
            >
              {variant === "tiles" && c.drawing && <div aria-hidden className="aspect-[16/9] rounded-xl bg-muted p-3 text-foreground">{c.drawing}</div>}
              {variant === "segments" && c.swatch && (
                <span aria-hidden className="size-8 shrink-0 rounded-full border border-black/10 shadow-inner" style={{ background: c.swatch }} />
              )}
              {variant === "segments" && !c.swatch && (
                <span className="grid size-5 shrink-0 place-items-center rounded-full border border-input group-data-[state=checked]:border-foreground group-data-[state=checked]:bg-foreground">
                  <Check className="size-3 text-background opacity-0 group-data-[state=checked]:opacity-100" strokeWidth={3} />
                </span>
              )}
              <span className={cn("grid min-w-0 gap-0.5", variant === "tiles" && "px-1 pb-1")}>
                <span className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-heading">{c.name}</span>
                  {c.recommended && <span className="text-caption font-medium">Most chosen</span>}
                </span>
                {c.delta !== undefined && (
                  <span className={cn("text-sm font-medium tabular", selected ? "text-foreground" : "text-muted-foreground")}>
                    {selected ? "Selected" : c.delta === 0 ? "Same price" : signedMoney(c.delta)}
                  </span>
                )}
                {c.description && variant === "tiles" && <span className="text-caption">{c.description}</span>}
              </span>
              {variant === "tiles" && (
                <span className="absolute top-5 right-5 grid size-6 scale-75 place-items-center rounded-full bg-foreground text-background opacity-0 transition-[opacity,transform] duration-150 group-data-[state=checked]:scale-100 group-data-[state=checked]:opacity-100">
                  <Check className="size-3.5" strokeWidth={3} />
                </span>
              )}
            </RadioGroup.Item>
          )
        })}
      </RadioGroup.Root>
      {hint && <p className="text-caption">{hint}</p>}
    </fieldset>
  )
}
