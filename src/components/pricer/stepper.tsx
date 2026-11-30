import { Check } from "lucide-react"
import { Link } from "react-router"
import { keyColor, steps, type StepSlug } from "@/components/pricer/steps"
import { cn } from "@/lib/utils"

/**
 * Connectedness: one joined line makes six steps read as one journey.
 * Finished steps fill with their season key; the current step is ringed.
 * Steps already reached can be tapped to jump back.
 */
export function Stepper({ quoteId, current, furthest }: { quoteId: string; current: StepSlug; furthest: number }) {
  const currentIndex = steps.findIndex((s) => s.slug === current)
  return (
    <nav aria-label="Quote steps" className="flex items-center px-4 md:px-8">
      {steps.map((step, i) => {
        const done = i < currentIndex || (i <= furthest && i !== currentIndex)
        const now = i === currentIndex
        const reachable = i <= Math.max(furthest, currentIndex)
        const color = step.section ? keyColor[step.section] : "var(--foreground)"
        const dot = (
          <span
            className={cn(
              "grid size-8 shrink-0 place-items-center rounded-full border-[1.5px] bg-card text-xs font-semibold tabular transition-colors duration-200",
              !done && !now && "text-muted-foreground",
            )}
            style={
              now
                ? { borderColor: color, borderWidth: 2, boxShadow: `0 0 0 4px color-mix(in srgb, ${color} 22%, transparent)` }
                : done
                  ? { background: color, borderColor: color, color: step.section ? "#060712" : "var(--background)" }
                  : undefined
            }
          >
            {done ? <Check className="size-4" strokeWidth={2.5} /> : i + 1}
          </span>
        )
        return (
          <div key={step.slug} className={cn("flex items-center", i < steps.length - 1 && "flex-1")}>
            {reachable && !now ? (
              <Link
                to={`/quote/${quoteId}/${step.slug}`}
                className="flex min-h-14 items-center gap-2.5 rounded-lg pr-1 outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {dot}
                <span className="hidden text-sm font-medium whitespace-nowrap lg:inline">{step.label}</span>
              </Link>
            ) : (
              <span aria-current={now ? "step" : undefined} className="flex min-h-14 items-center gap-2.5 pr-1">
                {dot}
                <span className={cn("text-sm whitespace-nowrap", now ? "font-semibold max-sm:sr-only" : "hidden text-muted-foreground lg:inline")}>{step.label}</span>
              </span>
            )}
            {i < steps.length - 1 && (
              <span aria-hidden className="mx-1.5 h-0.5 min-w-3 flex-1 sm:mx-3 rounded-full transition-colors duration-300" style={{ background: i < currentIndex ? color : "var(--border)" }} />
            )}
          </div>
        )
      })}
    </nav>
  )
}
