import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium whitespace-nowrap before:size-1.5 before:rounded-full before:bg-current",
  {
    variants: {
      status: {
        draft: "bg-muted text-muted-foreground",
        quoted: "bg-[color-mix(in_srgb,var(--season-teal)_22%,transparent)] text-foreground before:bg-season-teal",
        accepted: "bg-[color-mix(in_srgb,var(--season-green)_22%,transparent)] text-foreground before:bg-season-green",
        sent: "bg-[color-mix(in_srgb,var(--season-orange)_20%,transparent)] text-foreground before:bg-season-orange",
        viewed: "bg-[color-mix(in_srgb,var(--season-teal)_26%,transparent)] text-foreground before:bg-season-teal",
        signed: "bg-[color-mix(in_srgb,var(--season-green)_26%,transparent)] text-foreground before:bg-season-green",
        declined: "bg-[color-mix(in_srgb,var(--season-magenta)_16%,transparent)] text-foreground before:bg-season-magenta",
      },
    },
    defaultVariants: { status: "draft" },
  },
)

function Badge({ className, status, ...props }: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ status }), className)} {...props} />
}

export { Badge, badgeVariants }
