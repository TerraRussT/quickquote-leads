/**
 * Safety net: if any screen crashes, show a way back instead of a blank page.
 * The quote is saved as the rep works, so reloading loses nothing.
 */
import * as React from "react"

export class CrashScreen extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  componentDidCatch(error: Error) {
    console.error("Screen crashed", error)
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="flex min-h-svh items-center justify-center bg-background p-6">
        <div className="max-w-md text-center">
          <h1 className="text-xl font-semibold">Something went wrong on this screen</h1>
          <p className="mt-2 text-sm text-muted-foreground">Your quote is saved. Reload to carry on where you were.</p>
          <div className="mt-5 flex justify-center gap-3">
            <button onClick={() => location.reload()} className="h-10 rounded-xl bg-foreground px-4 text-sm font-semibold text-background">Reload</button>
            <button onClick={() => location.assign("/")} className="h-10 rounded-xl border px-4 text-sm font-semibold">Back to quotes</button>
          </div>
        </div>
      </div>
    )
  }
}

// after a new deploy, an open tab may ask for code files that no longer exist: reload once to pick up the new version
window.addEventListener("vite:preloadError", (e) => {
  if (sessionStorage.getItem("fs-reloaded")) return
  sessionStorage.setItem("fs-reloaded", "1")
  e.preventDefault()
  location.reload()
})
