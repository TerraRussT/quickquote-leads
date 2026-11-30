import * as React from "react"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

/**
 * Labels stay: the label sits ABOVE the control, a hint can sit below,
 * and an error replaces the hint. Placeholder text is only ever an example.
 */
function Field({
  label,
  htmlFor,
  hint,
  error,
  className,
  children,
}: {
  label: string
  htmlFor?: string
  hint?: React.ReactNode
  error?: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <div data-slot="field" className={cn("grid gap-2", className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error ? (
        <p data-slot="field-error" role="alert" className="text-caption text-destructive!">
          {error}
        </p>
      ) : hint ? (
        <p data-slot="field-hint" className="text-caption">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

export { Field }
