import { useTheme } from "@/components/theme-provider"
import { cn } from "@/lib/utils"

/** Full-colour logo on light, reversed logo (white wordmark) on dark. */
export function Logo({ className }: { className?: string }) {
  const { theme } = useTheme()
  return (
    <img
      src={theme === "dark" ? "/brand/fs-logo-dark.png" : "/brand/fs-logo-light.png"}
      alt="Four Seasons Outdoor Living Group"
      className={cn("h-8 w-auto", className)}
      draggable={false}
    />
  )
}
