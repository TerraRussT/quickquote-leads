import * as React from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { keyColor } from "@/components/pricer/steps"
import { financingPlan, monthly, sectionLabels, type Breakdown } from "@/lib/pricing"
import { money, signedMoney } from "@/lib/format"
import { priceListDate, type Section } from "@/data/catalogue"
import { cn } from "@/lib/utils"
import { locale } from "@/i18n"

/** Remembers the last total and reports the change (feedback within 100ms of a tap). */
function useDelta(total: number) {
  const prev = React.useRef(total)
  const [delta, setDelta] = React.useState<{ value: number; key: number } | null>(null)
  React.useEffect(() => {
    const d = Math.round(total - prev.current)
    prev.current = total
    if (d === 0) return
    setDelta({ value: d, key: Date.now() })
    const t = window.setTimeout(() => setDelta(null), 4000)
    return () => window.clearTimeout(t)
  }, [total])
  return delta
}

/**
 * Live price. Landscape: a card on the right. Portrait/phone: a bar along the bottom.
 * Price changes appear inline as content, never as a banner (banner blindness).
 * Holds the screen's ONE primary button.
 */
export function PriceRail({
  breakdown,
  financingId,
  reached,
  primaryLabel,
  onPrimary,
  secondary,
}: {
  breakdown: Breakdown
  financingId: string
  /** Sections not yet reached show "Next" instead of a number. */
  reached: Record<Section, boolean>
  primaryLabel: string
  onPrimary: () => void
  secondary?: React.ReactNode
}) {
  const delta = useDelta(breakdown.total)
  const plan = financingPlan(financingId)
  const perMonth = monthly(breakdown.total, plan.months, plan.apr)

  return (
    <Card className="flex flex-col gap-4 p-5 max-lg:flex-row max-lg:items-center max-lg:gap-6 max-lg:rounded-b-none max-lg:px-6 max-lg:py-4">
      <div className="text-eyebrow max-lg:hidden">Project price</div>
      <div className="min-w-0">
        <div className="flex items-baseline gap-3">
          <span className="text-display whitespace-nowrap tabular max-sm:text-[1.75rem]" aria-live="polite">
            {money(breakdown.total)}
          </span>
        </div>
        <p className="mt-1.5 text-caption max-sm:hidden">
          {breakdown.discount > 0 ? `After ${money(breakdown.discount)} offer` : "MSRP before discounts"}
          <span className="max-lg:hidden"> · prices from {new Date(priceListDate).toLocaleDateString(locale(), { month: "short", day: "numeric", year: "numeric" })}</span>
        </p>
      </div>

      <div className="h-7 max-lg:hidden">
        {delta && (
          <span
            key={delta.key}
            className="inline-flex h-7 animate-in items-center rounded-full bg-[color-mix(in_srgb,var(--season-green)_24%,transparent)] px-3 text-xs font-semibold tabular duration-300 fade-in slide-in-from-bottom-1"
          >
            {signedMoney(delta.value)} from your last change
          </span>
        )}
      </div>

      <div className="flex items-center justify-between rounded-lg bg-muted px-4 py-3 max-lg:hidden">
        <span className="text-sm text-muted-foreground">or from</span>
        <span className="text-sm">
          <b className="text-base tabular">{money(perMonth)}</b>
          <span className="text-muted-foreground">/mo · {plan.months} mo</span>
        </span>
      </div>

      <ul className="divide-y border-y max-lg:hidden">
        {(Object.keys(sectionLabels) as Section[]).map((s) => (
          <li key={s} className="flex items-center justify-between gap-3 py-3 text-sm">
            <span className="flex items-center gap-2.5">
              <span aria-hidden className="size-2.5 rounded-full" style={{ background: keyColor[s] }} />
              <span className={cn(!reached[s] && "text-muted-foreground")}>{sectionLabels[s]}</span>
              {!reached[s] && <span className="text-caption">default</span>}
            </span>
            <span className={cn("tabular", !reached[s] && "text-muted-foreground")}>{money(breakdown.sections[s])}</span>
          </li>
        ))}
      </ul>

      <div className="flex-1 max-lg:hidden" />
      <div className="grid gap-2 max-lg:ml-auto max-lg:flex max-lg:flex-row-reverse max-lg:items-center max-lg:gap-4">
        <Button size="lg" className="w-full max-lg:w-auto" onClick={onPrimary} aria-label={primaryLabel}>
          <span className="max-sm:hidden">{primaryLabel}</span>
          <span className="sm:hidden">{primaryLabel.startsWith("Continue") ? "Continue" : primaryLabel}</span>
        </Button>
        <span className="grid max-sm:hidden">{secondary}</span>
      </div>
    </Card>
  )
}
