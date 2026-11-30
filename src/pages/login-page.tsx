import * as React from "react"
import { Navigate, useLocation, useNavigate } from "react-router"
import { ArrowRight, Check, Eye, EyeOff, Loader2, LogIn, UserPlus } from "lucide-react"
import { SeasonStrip } from "@/components/pricer/app-header"
import { Button } from "@/components/ui/button"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { useAuth, useSession } from "@/store/auth"
import { cn } from "@/lib/utils"
import { PRODUCT } from "@/edition"
import { LanguageToggle } from "@/components/settings-menu"

type Mode = "login" | "request"
type Phase = "idle" | "out" | "in"

/** Squeeze-and-swap: both halves narrow to their centres, change sides, then grow back. */
const OUT_MS = 240
const IN_MS = 360

export function LoginPage() {
  const session = useSession()
  const location = useLocation()
  const [mode, setMode] = React.useState<Mode>("login")
  const [phase, setPhase] = React.useState<Phase>("idle")
  const reduced = React.useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, [])

  const from = (location.state as { from?: string } | null)?.from ?? "/"
  if (session) return <Navigate to={from} replace />

  const switchTo = (next: Mode) => {
    if (next === mode || phase !== "idle") return
    if (reduced) return setMode(next)
    setPhase("out")
    window.setTimeout(() => {
      setMode(next)
      setPhase("in")
      requestAnimationFrame(() => requestAnimationFrame(() => setPhase("idle")))
    }, OUT_MS)
  }

  const paneMotion = cn(
    "origin-center will-change-transform",
    phase === "out" && "scale-x-[0.06] opacity-0 transition-[transform,opacity] ease-in",
    phase === "in" && "scale-x-[0.06] opacity-0 transition-none",
    phase === "idle" && "scale-x-100 opacity-100 transition-[transform,opacity] ease-[cubic-bezier(0.16,1,0.3,1)]",
  )
  const duration = { transitionDuration: `${phase === "out" ? OUT_MS : IN_MS}ms` }

  return (
    <div className="relative grid min-h-dvh bg-muted sm:grid-cols-2">
      <div className="absolute top-4 left-4 z-10">
        <LanguageToggle />
      </div>
      <section
        style={duration}
        className={cn(paneMotion, "relative grid place-items-center bg-background px-6 py-12 sm:px-12", mode === "login" ? "sm:order-1" : "sm:order-2", "max-sm:order-2")}
      >
        {mode === "login" ? <LoginForm to={from} /> : <RequestAccess onBack={() => switchTo("login")} />}
      </section>

      <aside
        style={duration}
        className={cn(paneMotion, "relative overflow-hidden", mode === "login" ? "sm:order-2" : "sm:order-1", "max-sm:order-1")}
      >
        <BrandPanel mode={mode} onSwitch={() => switchTo(mode === "login" ? "request" : "login")} />
      </aside>
    </div>
  )
}

function BrandPanel({ mode, onSwitch }: { mode: Mode; onSwitch: () => void }) {
  const isLogin = mode === "login"
  const Icon = isLogin ? UserPlus : LogIn
  return (
    <div className="relative grid h-full min-h-56 place-items-center bg-[radial-gradient(120%_90%_at_20%_0%,#232a35_0%,#060712_70%)] px-8 py-12 text-center text-white">
      <div className="grid max-w-sm justify-items-center gap-6">
        <img src="/brand/fs-logo-dark.png" alt="Four Seasons Outdoor Living Group" className="h-12 w-auto sm:h-14" draggable={false} />
        <p className="-mt-3 text-sm text-white/60">{PRODUCT} · by RPS Software</p>
        <span className="grid size-14 place-items-center rounded-xl bg-white/10 ring-1 ring-white/15 max-sm:hidden">
          <Icon className="size-6" />
        </span>
        <div className="grid gap-2 max-sm:hidden">
          <p className="text-eyebrow text-white/60!">{isLogin ? `New to ${PRODUCT}?` : "Already have access?"}</p>
          <h2 className="text-[1.75rem] leading-tight font-semibold tracking-tight">{isLogin ? "Request access" : "Welcome back"}</h2>
          <p className="text-sm leading-relaxed text-white/70">
            {isLogin ? "Price a Four Seasons sunroom in the customer's home, on any tablet or laptop." : "Log in to pick up your quotes right where you left them."}
          </p>
        </div>
        <button
          onClick={onSwitch}
          className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-[#060712] transition-transform duration-150 outline-none hover:bg-white/90 focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#060712] active:scale-[0.97]"
        >
          {isLogin ? "Request access" : "Back to log in"} <ArrowRight className="size-4" />
        </button>
      </div>
      <SeasonStrip className="absolute inset-x-0 bottom-0 h-1.5" />
    </div>
  )
}

function LoginForm({ to }: { to: string }) {
  const signIn = useAuth((s) => s.signIn)
  const navigate = useNavigate()
  const [email, setEmail] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [show, setShow] = React.useState(false)
  const [status, setStatus] = React.useState<"idle" | "checking" | "done">("idle")
  const [error, setError] = React.useState<string | null>(null)

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim() || !password) {
      setError("Enter your email and password.")
      return
    }
    setError(null)
    setStatus("checking")
    const ok = await signIn(email, password)
    if (!ok) {
      setStatus("idle")
      setError("That email and password don't match. Check them and try again.")
      return
    }
    setStatus("done")
    window.setTimeout(() => navigate(to, { replace: true }), 300)
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid w-full max-w-sm gap-4">
      <div className="mb-4">
        <h1 className="text-title">Log in</h1>
        <p className="mt-1 text-sm text-muted-foreground">Enter your details to open {PRODUCT}.</p>
      </div>
      <Field label="Email" htmlFor="email">
        <Input id="email" type="email" inputMode="email" autoComplete="username" placeholder="e.g. name@company.com" value={email} aria-invalid={!!error} onChange={(e) => setEmail(e.target.value)} autoFocus />
      </Field>
      <Field label="Password" htmlFor="password" error={error ?? undefined}>
        <div className="relative">
          <Input id="password" type={show ? "text" : "password"} autoComplete="current-password" value={password} aria-invalid={!!error} onChange={(e) => setPassword(e.target.value)} className="pr-20" />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? "Hide password" : "Show password"}
            className="absolute inset-y-1.5 right-1.5 inline-flex items-center gap-1.5 rounded-md px-3 text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            {show ? "Hide" : "Show"}
          </button>
        </div>
      </Field>
      <Button type="submit" size="lg" className="mt-4 w-full" disabled={status !== "idle"}>
        {status === "checking" ? (
          <>
            <Loader2 className="animate-spin" /> Checking
          </>
        ) : status === "done" ? (
          <>
            <Check /> Logged in
          </>
        ) : (
          "Log in"
        )}
      </Button>
      <p className="mt-2 text-center text-caption">Proof of concept. Products and prices are placeholders.</p>
    </form>
  )
}

function RequestAccess({ onBack }: { onBack: () => void }) {
  return (
    <div className="grid w-full max-w-sm gap-4">
      <div>
        <h1 className="text-title">Request access</h1>
        <p className="mt-1 text-sm text-muted-foreground">Accounts are set up by RPS Software for Four Seasons dealers and their sales teams.</p>
      </div>
      <ol className="grid gap-3 rounded-2xl border bg-card p-5 text-sm">
        <li className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-season-teal text-xs font-semibold text-[#060712]">1</span>Ask your RPS Software contact for an account.</li>
        <li className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-season-green text-xs font-semibold text-[#060712]">2</span>You'll get an email with your login details.</li>
        <li className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-season-orange text-xs font-semibold text-[#060712]">3</span>Log in on any tablet or laptop.</li>
      </ol>
      <Button variant="link" className="justify-self-start px-0" onClick={onBack}>
        I already have an account
      </Button>
    </div>
  )
}
