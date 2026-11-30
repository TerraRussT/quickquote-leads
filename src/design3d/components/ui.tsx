/** Small shared building blocks. Sized for touch (44 px+) and for a Teams screen share (bold, high contrast). */
import * as React from "react"
import { cn } from "@/lib/utils"
import { money } from "@/lib/format"
import { useApp } from "@/design3d/store/app"

export function Glass({ className, ref, ...p }: React.HTMLAttributes<HTMLDivElement> & { ref?: React.Ref<HTMLDivElement> }) {
  return <div ref={ref} className={cn("rounded-2xl border border-white/70 bg-white/85 shadow-[0_18px_40px_-22px_rgba(6,7,18,.4)] backdrop-blur-xl", className)} {...p} />
}

export function Button({ variant = "ink", size = "md", className, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "ink" | "ghost" | "light"; size?: "sm" | "md" | "lg" }) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl font-semibold whitespace-nowrap transition active:scale-[.98] disabled:opacity-40",
        size === "sm" && "h-10 px-4 text-sm",
        size === "md" && "h-12 px-5 text-[15px]",
        size === "lg" && "h-14 px-6 text-base",
        variant === "ink" && "bg-brand text-brand-foreground hover:bg-brand/90",
        variant === "ghost" && "bg-secondary text-foreground hover:bg-border",
        variant === "light" && "bg-white text-foreground hover:bg-white/90",
        className,
      )}
      {...p}
    />
  )
}

export function Segmented<T extends string>({ value, options, onChange, className, dark }: { value: T; options: { id: T; label: React.ReactNode }[]; onChange: (v: T) => void; className?: string; dark?: boolean }) {
  return (
    <div className={cn("flex gap-1 rounded-xl p-1", dark ? "bg-white/10" : "bg-black/[.06]", className)}>
      {options.map((o) => (
        <button
          key={o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            "h-10 flex-1 rounded-lg px-3.5 text-sm font-medium whitespace-nowrap transition",
            value === o.id ? "bg-white text-foreground shadow-sm" : dark ? "text-white/60 hover:text-white" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Eyebrow({ className, color, ...p }: React.HTMLAttributes<HTMLParagraphElement> & { color?: string }) {
  return <p className={cn("text-[11px] font-semibold tracking-[.08em] uppercase", !color && "text-muted-foreground", className)} style={color ? { color } : undefined} {...p} />
}

export const Money = ({ n }: { n: number }) => <>{money(n)}</>

export function Delta({ n }: { n: number }) {
  if (n === 0) return <span className="text-muted-foreground">Included</span>
  return <span className={n > 0 ? "text-foreground" : "text-success"}>{n > 0 ? "+ " : "− "}{money(Math.abs(n))}</span>
}

export const keyColour = { room: "var(--season-green)", walls: "var(--season-orange)", roof: "var(--season-teal)", site: "var(--season-magenta)" }

/** The logo doubles as the hidden demo menu button (the audience on the call never sees a "Demo" control). */
export function Logo({ className }: { className?: string }) {
  const toggle = useApp((s) => s.toggleDemo)
  return <img src="/brand/fs-logo-light.png" alt="Four Seasons" onClick={() => toggle()} className={cn("h-7 w-auto cursor-pointer", className)} draggable={false} />
}
