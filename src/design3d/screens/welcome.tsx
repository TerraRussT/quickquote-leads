/**
 * SCREEN 1: WELCOME
 * The first thing the customer sees: Four Seasons, their name, and the journey
 * the visit will take. Start designing goes straight to the 3D. The site itself
 * (slab sizes, the house door) is set on the Plan, and the slab is traced on
 * the photo in On your home, where each one is actually used.
 */
import * as React from "react"
import { ArrowRight, Camera, Check } from "lucide-react"
import { useApp, customer } from "@/design3d/store/app"
import { usePhoto, readPhoto } from "@/design3d/store/photo"
import { HelpButton } from "@/design3d/help/help"
import { ViewToggle } from "@/components/pricer/view-toggle"
import { useDesignView } from "@/design3d/view-store"
import { cn } from "@/lib/utils"
import { SettingsMenu } from "@/components/settings-menu"

const JOURNEY = [
  { n: 1, title: "Design it in 3D", sub: "Style, size, glass, doors and colour", c: "var(--season-green)" },
  { n: 2, title: "Fit it to your home", sub: "On a plan of your patio and doors", c: "var(--season-magenta)" },
  { n: 3, title: "See it on your home", sub: "Placed on a photo of your house", c: "var(--season-orange)" },
  { n: 4, title: "Price and order", sub: "Today's price, finance and sign", c: "var(--season-teal)" },
]

export function Welcome() {
  const s = useApp()
  const ph = usePhoto()
  const file = React.useRef<HTMLInputElement>(null)
  const onImport = async (f?: File) => {
    if (!f) return
    const { url, w, h } = await readPhoto(f)
    ph.setPhoto(url, w, h, f.name)
  }
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#0b0d12] text-white">
      <img src="/photo/welcome.jpg" alt="" className="absolute inset-0 size-full object-cover object-[70%_50%]" draggable={false} />
      {/* legibility: dark on the left where the words are, clear over the sunroom */}
      <div className="absolute inset-0" style={{ background: "linear-gradient(90deg, rgba(6,7,18,.88) 0%, rgba(6,7,18,.72) 32%, rgba(6,7,18,.25) 58%, rgba(6,7,18,0) 75%)" }} />
      <div className="absolute inset-x-0 bottom-0 h-40" style={{ background: "linear-gradient(0deg, rgba(6,7,18,.6), rgba(6,7,18,0))" }} />
      {/* the four seasons */}
      <div className="absolute inset-x-0 top-0 flex h-1.5">
        {["--season-teal", "--season-green", "--season-orange", "--season-magenta"].map((c) => (
          <i key={c} className="flex-1" style={{ background: `var(${c})` }} />
        ))}
      </div>

      <div className="absolute top-8 right-8 left-10 flex items-center justify-between max-[1280px]:left-8">
        <img src="/brand/fs-logo-dark.png" alt="Four Seasons Outdoor Living Group" className="h-10 w-auto max-[1280px]:h-8" draggable={false} />
        <div className="flex items-center gap-3">
          <ViewToggle current="design" dark onDesign={() => {}} onPrice={() => useDesignView.getState().toPrice()} />
          <HelpButton dark />
          <SettingsMenu dark showTheme={false} className="size-11 rounded-full" />
        </div>
      </div>

      <div className="absolute top-1/2 left-10 w-[520px] -translate-y-1/2 max-[1280px]:left-8 max-[1280px]:w-[470px]">
        <p className="text-[13px] font-semibold tracking-[.14em] text-white/70 uppercase">
          New visit · {customer.when} · {customer.dealer}
        </p>
        <h1 className="mt-3 text-[54px] leading-[1.02] font-semibold tracking-tight max-[1280px]:text-[44px]">
          Let's design your
          <br />
          sunroom{customer.first ? `, ${customer.first}` : ""}.
        </h1>
        <p className="mt-3 text-lg text-white/75">{customer.address}</p>

        <ol className="mt-8 grid gap-1 max-[1280px]:mt-6">
          {JOURNEY.map((j) => (
            <li key={j.n} className="flex items-center gap-4 rounded-xl py-2">
              <span className="grid size-9 flex-none place-items-center rounded-full text-[15px] font-bold text-[#060712]" style={{ background: j.c }}>
                {j.n}
              </span>
              <span>
                <span className="block text-[17px] leading-tight font-semibold">{j.title}</span>
                <span className="block text-sm text-white/65">{j.sub}</span>
              </span>
            </li>
          ))}
        </ol>

        <div className="mt-8 flex items-center gap-3 max-[1280px]:mt-6">
          <button data-help="start-designing" onClick={() => s.go("design")} className="flex h-14 items-center gap-2.5 rounded-2xl bg-white px-7 whitespace-nowrap max-[1280px]:px-5 text-[17px] font-semibold text-[#060712] shadow-lg transition active:scale-[.98]">
            Start designing <ArrowRight className="size-5" />
          </button>
          <button
            data-help="import-photo"
            onClick={() => file.current?.click()}
            className={cn("flex h-14 items-center gap-2.5 rounded-2xl border px-5 whitespace-nowrap text-[15px] font-semibold backdrop-blur-md transition active:scale-[.98]", ph.sample ? "border-white/25 bg-white/10" : "border-[var(--season-green)] bg-white/10")}
          >
            {ph.sample ? <Camera className="size-5" /> : <Check className="size-5 text-[var(--season-green)]" />}
            {ph.sample ? <>Add a photo<span className="max-[1280px]:hidden"> of the home</span></> : "Photo added · change"}
          </button>
          <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => { onImport(e.target.files?.[0]); e.target.value = "" }} />
        </div>
      </div>

      <div className="absolute bottom-7 left-10 flex items-center gap-3 text-sm text-white/70 max-[1280px]:left-8">
        <span className="grid size-9 place-items-center rounded-full bg-white/15 font-semibold text-white">{customer.rep.split(" ").map((w) => w[0]).join("")}</span>
        <span>
          <span className="block font-semibold text-white">{customer.rep}</span>
          <span className="block text-xs">{customer.dealer} · {customer.lead}</span>
        </span>
      </div>
    </div>
  )
}
