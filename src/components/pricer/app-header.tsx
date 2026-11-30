import { Link } from "react-router"
import { Logo } from "@/components/pricer/logo"
import { UserMenu } from "@/components/pricer/user-menu"
import { EDITION, PRODUCT } from "@/edition"
import { SettingsMenu } from "@/components/settings-menu"

/** Header with the four season keys as a strip along its bottom edge. */
export function AppHeader({ children }: { children?: React.ReactNode }) {
  return (
    <header className="relative flex h-18 shrink-0 items-center justify-between gap-4 border-b bg-card px-4 md:px-8">
      <Link to="/" className="flex items-center gap-4 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <Logo />
        <span data-no-translate className="hidden border-l pl-4 text-label leading-tight text-muted-foreground sm:block">
          {EDITION === "suite" ? (
            <>
              Design
              <br />
              &amp; Price
            </>
          ) : (
            PRODUCT
          )}
        </span>
      </Link>
      <div className="flex min-w-0 items-center gap-4">
        {children}
        <SettingsMenu />
        <UserMenu />
      </div>
      <SeasonStrip className="absolute inset-x-0 -bottom-px h-1" />
    </header>
  )
}

export function SeasonStrip({ className }: { className?: string }) {
  return (
    <div aria-hidden className={className} style={{ background: "linear-gradient(90deg, var(--season-teal) 0 25%, var(--season-green) 25% 50%, var(--season-orange) 50% 75%, var(--season-magenta) 75%)" }} />
  )
}
