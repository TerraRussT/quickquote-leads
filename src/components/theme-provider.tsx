import * as React from "react"

type Mode = "light" | "dark" | "system"
type Ctx = { mode: Mode; theme: "light" | "dark"; setMode: (m: Mode) => void }

const ThemeContext = React.createContext<Ctx | null>(null)
const KEY = "fs-pricer-theme"

function systemTheme(): "light" | "dark" {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
}

/** Light, dark or follow the device. Adds/removes the `.dark` class on <html> (shadcn convention). */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = React.useState<Mode>(() => {
    try {
      return (localStorage.getItem(KEY) as Mode) || "system"
    } catch {
      return "system"
    }
  })
  const [sys, setSys] = React.useState(systemTheme)

  React.useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)")
    const on = () => setSys(systemTheme())
    mq.addEventListener("change", on)
    return () => mq.removeEventListener("change", on)
  }, [])

  // The public website pages always render light, like the dealer site they sit in.
  const forcedLight = ["/demo", "/design", "/configurator", "/p/"].some((p) => window.location.pathname.startsWith(p))
  const theme = forcedLight ? "light" : mode === "system" ? sys : mode
  React.useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark")
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#0E1014" : "#FAFAF8")
  }, [theme])

  const setMode = (m: Mode) => {
    setModeState(m)
    try {
      localStorage.setItem(KEY, m)
    } catch {
      /* private mode: theme just won't be remembered */
    }
  }

  return <ThemeContext.Provider value={{ mode, theme, setMode }}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const ctx = React.useContext(ThemeContext)
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider")
  return ctx
}
