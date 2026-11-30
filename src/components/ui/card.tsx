import * as React from "react"
import { cn } from "@/lib/utils"

/** Lift it off the page: hairline border, soft downward shadow, 24px outer radius. */
function Card({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card" className={cn("rounded-2xl border bg-card text-card-foreground shadow-card", className)} {...props} />
}

export { Card }
