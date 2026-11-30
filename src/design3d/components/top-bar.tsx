import { ChevronRight } from "lucide-react"
import { useApp, activeDesign, customer, type Screen } from "@/design3d/store/app"
import { currentPlan, perMonth, price } from "@/design3d/lib/design"
import { money } from "@/lib/format"
import { Glass, Logo, Segmented, Button } from "@/design3d/components/ui"
import { cn } from "@/lib/utils"
import { usePhoto } from "@/design3d/store/photo"
import { captureOnPhoto } from "@/design3d/screens/compare"
import { HelpButton } from "@/design3d/help/help"
import { ViewToggle } from "@/components/pricer/view-toggle"
import { useDesignView } from "@/design3d/view-store"
import { SettingsMenu } from "@/components/settings-menu"

const views: { id: Screen; label: string }[] = [
  { id: "design", label: "3D" },
  { id: "plan", label: "Plan" },
  { id: "compare", label: "On your home" },
]

/** Floating bar over the 3D: who, which design, which view, and the price. */
export function TopBar({ dark }: { dark?: boolean }) {
  const s = useApp()
  const d = activeDesign(s)
  const b = price(d)
  return (
    <div className="pointer-events-none absolute inset-x-5 top-5 z-20 flex items-start justify-between gap-4">
      <Glass className="pointer-events-auto flex items-center gap-4 py-2 pr-2 pl-4 max-[1280px]:gap-3 max-[1280px]:pl-3">
        <Logo className="max-[1280px]:h-6" />
        <span className="h-7 w-px bg-border" />
        {/* small screens: surname only; the full name and address are on the visit screen */}
        <div className="leading-tight" title={`${customer.household}, ${customer.address}`}>
          <p className="max-w-[220px] truncate text-sm font-semibold whitespace-nowrap max-[1600px]:hidden">{customer.household}</p>
          <p className="max-w-[140px] truncate text-sm font-semibold whitespace-nowrap min-[1601px]:hidden">{customer.short}</p>
          <p className="max-w-[220px] truncate text-xs whitespace-nowrap text-muted-foreground max-[1600px]:hidden">{customer.address}</p>
        </div>
        <div data-help="design-ab" className="ml-1 flex gap-1 rounded-xl bg-black/[.06] p-1">
          {(["A", "B"] as const).map((k) => (
            <button
              key={k}
              onClick={() => s.useDesign(k)}
              className={cn("h-9 rounded-lg px-3 text-sm font-semibold whitespace-nowrap", s.active === k ? "bg-white shadow-sm" : "text-muted-foreground")}
            >
              <span className="max-[1500px]:hidden">{s.designs[k] || k === "A" ? `Design ${k}` : "+ Design B"}</span>
              <span className="min-[1501px]:hidden">{s.designs[k] || k === "A" ? k : "+B"}</span>
            </button>
          ))}
        </div>
      </Glass>

      <Glass data-help="views" className={cn("pointer-events-auto p-1", dark && "border-white/10 bg-black/40")}>
        <Segmented value={s.screen} options={views} onChange={(v) => s.go(v)} className="bg-transparent" dark={dark} />
      </Glass>

      <div className="flex items-center gap-3">
      <Glass className={cn("pointer-events-auto p-1", dark && "border-white/10 bg-black/40")}>
        <ViewToggle current="design" compact dark={dark} className="bg-transparent" onDesign={() => {}} onPrice={() => useDesignView.getState().toPrice()} />
      </Glass>
      <HelpButton dark={dark} />
      <SettingsMenu dark={dark} showTheme={false} className="pointer-events-auto size-12 rounded-full bg-white/80 text-foreground shadow-sm backdrop-blur hover:bg-white" />
      <Glass className="pointer-events-auto flex items-center gap-4 py-2 pr-2 pl-5 max-[1280px]:gap-3 max-[1280px]:pl-4">
        <div data-help="price" className="text-right leading-none">
          <p className="text-[11px] text-muted-foreground">Today's price</p>
          <p className="mt-1 text-[26px] font-bold tracking-tight tabular-nums max-[1280px]:text-[22px]">{money(b.total)}</p>
          <p className="mt-1 text-[11px] text-muted-foreground tabular-nums min-[1281px]:hidden">{money(perMonth(b.total))}/mo</p>
        </div>
        <span className="h-9 w-px bg-border max-[1280px]:hidden" />
        <div className="leading-tight max-[1280px]:hidden">
          <p className="text-[17px] font-semibold tabular-nums">
            {money(perMonth(b.total))}
            <span className="text-xs font-medium text-muted-foreground">/mo</span>
          </p>
          <p className="text-[11px] text-muted-foreground">
            {currentPlan().months / 12} yrs · {currentPlan().apr}% APR
          </p>
        </div>
        <Button
          onClick={async () => {
            // from the photo view, keep the room as placed for the review screen
            if (s.screen === "compare") usePhoto.getState().setSnapshot(await captureOnPhoto())
            s.go("close")
          }}
          className="h-12"
          data-help="review"
        >
          Review <ChevronRight className="size-4" />
        </Button>
      </Glass>
      </div>
    </div>
  )
}
