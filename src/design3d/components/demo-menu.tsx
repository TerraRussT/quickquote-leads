/**
 * DEMO MENU (for presenting over Teams)
 * Jump straight to any screen with the story loaded, so a misclick never
 * derails the call. Keyboard: 1–5 jump to screens, R resets the story.
 */
import * as React from "react"
import { useApp, type Screen } from "@/design3d/store/app"
import { Glass } from "@/design3d/components/ui"
import { cn } from "@/lib/utils"

const items: { id: Screen; label: string }[] = [
  { id: "visit", label: "1  Welcome" },
  { id: "design", label: "2  Design studio" },
  { id: "plan", label: "3  Plan and size" },
  { id: "compare", label: "4  On your home" },
  { id: "close", label: "5  Review and order" },
]

export function DemoMenu({ quality, setQuality }: { quality: "high" | "balanced"; setQuality: (q: "high" | "balanced") => void }) {
  const s = useApp()
  const open = s.demo
  const setOpen = s.toggleDemo
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable) return
      const n = Number(e.key)
      if (n >= 1 && n <= 5) s.go(items[n - 1].id)
      if (e.key === "Escape") setOpen(false)
      if (e.key === "d" || e.key === "D") setOpen()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [s])
  return (
    <div className="absolute top-[84px] left-5 z-40">
      {open && (
        <Glass className="w-72 bg-white/95 p-2">
          <p className="px-3 pt-1.5 pb-1 text-[11px] font-semibold tracking-[.08em] text-muted-foreground uppercase">Presenter menu · keys 1–5, D</p>
          {items.map((it) => (
            <button key={it.id} onClick={() => s.go(it.id)} className={cn("flex h-11 w-full items-center rounded-xl px-3 text-left text-sm font-medium whitespace-pre", s.screen === it.id ? "bg-secondary" : "hover:bg-secondary/70")}>
              {it.label}
            </button>
          ))}
          <div className="my-1.5 h-px bg-border" />
          <button onClick={() => setQuality(quality === "high" ? "balanced" : "high")} className="flex h-11 w-full items-center justify-between rounded-xl px-3 text-left text-sm font-medium hover:bg-secondary/70">
            3D quality <span className="text-muted-foreground">{quality === "high" ? "High" : "Balanced"}</span>
          </button>
        </Glass>
      )}
    </div>
  )
}
