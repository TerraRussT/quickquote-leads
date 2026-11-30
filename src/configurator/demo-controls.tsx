import * as React from "react"
import { Link } from "react-router"
import { Check, ChevronDown, Code2, Copy, Inbox, SlidersHorizontal } from "lucide-react"
import { SeasonStrip } from "@/components/pricer/app-header"
import { Button } from "@/components/ui/button"
import { useInbox } from "@/configurator/inbox"
import { priceDisplayLabels, useConfiguratorSettings, type PriceDisplay } from "@/configurator/settings"
import { cn } from "@/lib/utils"

/** Floating panel for presenting the demo: price display, dealer inbox, embed code. Not part of a real dealer site. */
export function DemoControls({ placement = "right" }: { placement?: "right" | "left" }) {
  const display = useConfiguratorSettings((s) => s.priceDisplay)
  const setDisplay = useConfiguratorSettings((s) => s.setPriceDisplay)
  const unread = useInbox((s) => s.messages.filter((m) => !m.read).length)
  const [open, setOpen] = React.useState(false)
  const [copied, setCopied] = React.useState(false)
  const embed = `<iframe src="${window.location.origin}/configurator?price=${display}" title="Sunroom designer" style="width:100%;height:860px;border:0"></iframe>`

  return (
    <aside className={cn("fixed z-30", placement === "right" ? "right-4 bottom-4" : "bottom-8 left-8 max-lg:top-20 max-lg:right-3 max-lg:bottom-auto max-lg:left-auto",
        "overflow-hidden rounded-2xl border border-white/10 bg-[#0e1014] text-white shadow-2xl", open ? "w-[min(360px,calc(100vw-2rem))]" : "w-auto")}>
      <SeasonStrip className="h-1" />
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-white/60" aria-expanded={open}>
        <span className="flex items-center gap-2 text-sm font-semibold">
          <SlidersHorizontal className="size-4" /> Demo controls
          {!open && unread > 0 && <span className="rounded-full bg-season-magenta px-2 py-0.5 text-xs">{unread}</span>}
        </span>
        <ChevronDown className={cn("size-4 transition-transform", !open && "-rotate-180")} />
      </button>
      {open && (
        <div className="grid gap-5 px-5 pb-5">
          <div className="grid gap-2">
            <span className="text-xs font-medium text-white/60">Price on the website</span>
            <div role="radiogroup" aria-label="Price on the website" className="grid grid-cols-2 gap-1.5 rounded-xl bg-white/5 p-1.5">
              {(Object.keys(priceDisplayLabels) as PriceDisplay[]).map((p) => (
                <button
                  key={p}
                  role="radio"
                  aria-checked={display === p}
                  onClick={() => setDisplay(p)}
                  className={cn("h-11 rounded-lg text-sm font-medium text-white/70 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-white/60", display === p && "bg-white text-[#060712]")}
                >
                  {priceDisplayLabels[p]}
                </button>
              ))}
            </div>
          </div>
          <Button asChild variant="outline" className="h-12 border-white/15 bg-transparent text-white hover:bg-white/10">
            <Link to="/inbox">
              <Inbox /> Dealer inbox
              {unread > 0 && <span className="ml-auto rounded-full bg-season-magenta px-2 py-0.5 text-xs font-semibold">{unread} new</span>}
            </Link>
          </Button>
          <div className="grid gap-2">
            <span className="flex items-center gap-1.5 text-xs font-medium text-white/60">
              <Code2 className="size-3.5" /> Embed code for a dealer website
            </span>
            <div className="flex items-start gap-2 rounded-lg bg-white/5 p-3">
              <code className="line-clamp-3 flex-1 font-mono text-[11px] leading-relaxed break-all text-white/70">{embed}</code>
              <button
                aria-label="Copy embed code"
                onClick={() => {
                  navigator.clipboard?.writeText(embed)
                  setCopied(true)
                  setTimeout(() => setCopied(false), 1500)
                }}
                className="grid size-9 shrink-0 place-items-center rounded-md text-white/70 outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white/60"
              >
                {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  )
}
