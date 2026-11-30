import { Box, Calculator } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * The two views of one quote: Price (the guided steps, mostly office staff)
 * and Design (the 3D configurator, for reps in the customer's home).
 * Same quote either way; nothing is lost flipping between them.
 */
export function ViewToggle({ current, onPrice, onDesign, dark, compact, className }: { current: "price" | "design"; onPrice: () => void; onDesign: () => void; dark?: boolean; compact?: boolean; className?: string }) {
  const item = (on: boolean) =>
    cn(
      "inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition outline-none focus-visible:ring-2 focus-visible:ring-ring",
      on ? (dark ? "bg-white text-[#060712]" : "bg-card text-foreground shadow-sm") : dark ? "text-white/70 hover:text-white" : "text-muted-foreground hover:text-foreground",
    )
  return (
    <div role="tablist" aria-label="View" data-help="view-toggle" className={cn("inline-flex gap-1 rounded-xl p-1", dark ? "bg-black/45 backdrop-blur-md" : "bg-black/[.06] dark:bg-white/10", className)}>
      <button role="tab" aria-selected={current === "price"} className={item(current === "price")} onClick={current === "price" ? undefined : onPrice} title="Price view: the guided quote steps">
        <Calculator className="size-4" />
        <span className={cn(compact && "max-[1500px]:hidden")}>Price</span>
      </button>
      <button role="tab" aria-selected={current === "design"} className={item(current === "design")} onClick={current === "design" ? undefined : onDesign} title="Design view: the 3D configurator">
        <Box className="size-4" />
        <span className={cn(compact && "max-[1500px]:hidden")}>Design</span>
      </button>
    </div>
  )
}
