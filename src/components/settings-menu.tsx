/**
 * The settings button at the top of every screen: language, and (in the office
 * app) light or dark. LanguageToggle is the small EN | ES switch on the pages
 * homeowners see (the website designer, the proposal).
 */
import { Popover } from "radix-ui"
import { Check, Monitor, Moon, Settings, Sun } from "lucide-react"
import { useTheme } from "@/components/theme-provider"
import { LANGS, useLang, type Lang } from "@/i18n"
import { cn } from "@/lib/utils"

/** A language's flag: a small rounded picture, never an emoji (Windows shows emoji flags as letters). */
export function Flag({ lang, className }: { lang: Lang; className?: string }) {
  const l = LANGS.find((x) => x.id === lang)!
  return <img src={l.flag} alt="" aria-hidden className={cn("h-3.5 w-[19px] shrink-0 rounded-[3px] object-cover ring-1 ring-black/10", className)} draggable={false} />
}

export function SettingsMenu({ dark, showTheme = true, className }: { dark?: boolean; showTheme?: boolean; className?: string }) {
  const { lang, setLang } = useLang()
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          aria-label="Settings"
          title="Settings"
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring",
            dark ? "bg-black/45 text-white backdrop-blur-md hover:bg-black/60" : "text-foreground hover:bg-accent",
            className,
          )}
        >
          <span className="relative">
            <Settings className="size-4.5" />
            {/* the language in use, at a glance */}
            <Flag lang={lang} className="absolute -right-2.5 -bottom-1.5 h-2.5 w-[14px] rounded-[2px]" />
          </span>
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={8} className="z-[100] w-64 rounded-2xl border bg-popover p-3 text-popover-foreground shadow-xl">
          <p className="px-1 pb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Language</p>
          <div className="grid gap-1">
            {LANGS.map((l) => (
              <button key={l.id} onClick={() => setLang(l.id)} className={cn("flex h-10 items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium hover:bg-accent", lang === l.id && "bg-accent")}>
                <Flag lang={l.id} className="h-4 w-[22px]" />
                {/* each language's own name, never translated */}
                <span data-no-translate className="flex-1 text-left">{l.label}</span>
                {lang === l.id && <Check className="size-4" />}
              </button>
            ))}
          </div>
          {showTheme && <ThemeChoice />}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

function ThemeChoice() {
  const { mode, setMode } = useTheme()
  const modes = [
    { id: "light", label: "Light", Icon: Sun },
    { id: "dark", label: "Dark", Icon: Moon },
    { id: "system", label: "Match device", Icon: Monitor },
  ] as const
  return (
    <>
      <p className="mt-3 px-1 pb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Appearance</p>
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
        {modes.map(({ id, label, Icon }) => (
          <button key={id} onClick={() => setMode(id)} title={label} className={cn("flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-medium text-muted-foreground", mode === id && "bg-card text-foreground shadow-sm")}>
            <Icon className="size-3.5" />
            {label === "Match device" ? "Auto" : label}
          </button>
        ))}
      </div>
    </>
  )
}

/** EN | ES, for pages homeowners use. */
export function LanguageToggle({ dark, className }: { dark?: boolean; className?: string }) {
  const { lang, setLang } = useLang()
  return (
    <div role="radiogroup" aria-label="Language" data-no-translate className={cn("inline-flex gap-0.5 rounded-xl p-1", dark ? "bg-black/45 backdrop-blur-md" : "bg-black/[.06]", className)}>
      {LANGS.map((l) => (
        <button
          key={l.id}
          role="radio"
          aria-checked={lang === l.id}
          title={l.label}
          onClick={() => setLang(l.id)}
          className={cn(
            "flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold",
            lang === l.id ? (dark ? "bg-white text-[#060712]" : "bg-card text-foreground shadow-sm") : dark ? "text-white/75 hover:text-white" : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Flag lang={l.id} />
          {l.short}
        </button>
      ))}
    </div>
  )
}
