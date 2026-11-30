import { Link } from "react-router"
import { ArrowRight, Phone } from "lucide-react"
import { DemoControls } from "@/configurator/demo-controls"
import { financing } from "@/data/catalogue"
import { webPrice, defaultDesign } from "@/configurator/design"
import { money } from "@/lib/format"
import { LanguageToggle } from "@/components/settings-menu"

/**
 * /demo: a pretend Four Seasons dealer website. "Design yours" opens the
 * designer full screen at /design. The dealer is fictional and the page says so.
 *
 * HERO_IMAGE is an AI-generated image of a sunroom at dusk. Swap it for a
 * real Four Seasons photo (with their permission) in public/demo/.
 * HERO_FOCUS keeps the sunroom in view when the screen crops the picture.
 */
const HERO_IMAGE = "/demo/hero.jpg"
const HERO_FOCUS = "68% 55%"

const TRUST = [
  { title: "Since 1974", text: "Fifty years building sunrooms", color: "var(--season-teal)" },
  { title: "Free design visit", text: "We measure up and confirm your price", color: "var(--season-green)" },
  { title: "Made in North America", text: "Installed by our own team", color: "var(--season-orange)" },
]

export function DemoDealerPage() {
  const plan = financing.find((f) => "recommended" in f) ?? financing[0]
  const from = webPrice(defaultDesign)
  return (
    <div className="flex min-h-dvh flex-col bg-[#0d0f12] text-white">
      <div className="bg-[#060712] px-4 py-1.5 text-center text-xs font-medium text-white/70">
        Demonstration website. "Lakeshore Sunrooms" is fictional; it shows how a Four Seasons dealer would use the designer.
      </div>

      <section className="relative isolate flex flex-1 flex-col overflow-hidden">
        <img src={HERO_IMAGE} alt="" className="absolute inset-0 -z-20 size-full object-cover" style={{ objectPosition: HERO_FOCUS }} />
        <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-44 bg-gradient-to-b from-[#060712]/65 to-transparent" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-[#060712]/40 lg:hidden" />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgb(6_7_18/0.82)_0%,rgb(6_7_18/0.6)_36%,rgb(6_7_18/0.05)_62%,rgb(6_7_18/0)_100%),linear-gradient(0deg,rgb(6_7_18/0.55)_0%,rgb(6_7_18/0)_30%)] max-md:bg-[linear-gradient(180deg,rgb(6_7_18/0.8)_0%,rgb(6_7_18/0.55)_60%,rgb(6_7_18/0.75)_100%)]" />

        <header className="flex items-center justify-between gap-6 px-4 py-5 md:px-14">
          <div className="flex items-center gap-4">
            <span className="text-lg font-bold tracking-tight md:text-xl">Lakeshore Sunrooms</span>
            <span className="hidden items-center gap-2 border-l border-white/25 pl-4 text-xs text-white/75 sm:flex">
              <img src="/brand/fs-logo-dark.png" alt="Four Seasons" className="h-6 w-auto" />
              Authorized dealer
            </span>
          </div>
          <nav className="hidden items-center gap-7 text-sm text-white/85 lg:flex">
            <span>Sunrooms</span>
            <span>Gallery</span>
            <span>Financing</span>
            <span>About us</span>
          </nav>
          <LanguageToggle dark className="ml-auto lg:ml-0" />
          <a href="tel:6305550172" className="flex h-11 items-center gap-2 text-sm font-semibold">
            <Phone className="size-4" /> <span className="hidden sm:inline">(630) 555-0172</span>
          </a>
        </header>

        <div className="flex flex-1 flex-col justify-center px-4 py-10 md:px-14">
          <div className="max-w-[580px]">
            <p className="text-xs font-bold tracking-[0.12em] text-white/75 uppercase">Naperville &amp; the western suburbs</p>
            <h1 className="mt-4 text-[2.75rem] leading-[1.02] font-semibold tracking-[-0.03em] md:text-[4.25rem]">Add a room you'll use all year.</h1>
            <p className="mt-5 max-w-[46ch] text-lg leading-relaxed text-white/85">
              Design your sunroom on a real home in two minutes and see your price straight away. A local designer measures up for free.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/design" className="inline-flex h-14 items-center gap-2 rounded-xl bg-white px-6 font-semibold text-[#060712] outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#060712]">
                Design yours <ArrowRight className="size-5" />
              </Link>
              <a href="tel:6305550172" className="inline-flex h-14 items-center rounded-xl border-[1.5px] border-white/50 px-6 font-semibold outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white">
                Book a free visit
              </a>
            </div>
          </div>
        </div>

        <ul className="grid gap-3 px-4 pb-8 sm:grid-cols-2 md:px-14 lg:grid-cols-4">
          {TRUST.map((t) => (
            <li key={t.title} className="rounded-2xl border border-white/15 bg-white/10 px-5 py-4 backdrop-blur-md" style={{ borderTop: `3px solid ${t.color}` }}>
              <p className="font-semibold">{t.title}</p>
              <p className="text-sm text-white/75">{t.text}</p>
            </li>
          ))}
          <li className="rounded-2xl border border-white/15 bg-white/10 px-5 py-4 backdrop-blur-md" style={{ borderTop: "3px solid var(--season-magenta)" }}>
            <p className="font-semibold">From {money(from.monthly)}/mo</p>
            <p className="text-sm text-white/75">
              Example: {plan.months} months, {plan.apr}% APR, subject to credit approval
            </p>
          </li>
        </ul>
      </section>

      <footer className="px-4 py-5 text-center text-xs text-white/50">Lakeshore Sunrooms is a fictional dealer used for demonstration. Prices are placeholders. Built by RPS Software.</footer>
      <DemoControls />
    </div>
  )
}
