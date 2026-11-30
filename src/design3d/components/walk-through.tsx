/**
 * WALK-THROUGH: plays the scripted camera path through the real 3D model
 * (outside → door → inside → look round). Full screen while it plays; tap
 * anywhere or Stop to end it.
 */
import * as React from "react"
import { create } from "zustand"
import { Footprints, Square } from "lucide-react"
import { getViewer } from "@/design3d/components/viewer/viewer"
import { useApp, activeDesign } from "@/design3d/store/app"
import { tourDoor } from "@/design3d/lib/tour"
import { Glass } from "@/design3d/components/ui"

export const useTour = create<{ running: boolean; progress: number; request: number; start: () => void; set: (p: Partial<{ running: boolean; progress: number }>) => void }>()((set) => ({
  running: false,
  progress: 0,
  request: 0,
  start: () => set((s) => ({ request: s.request + 1 })),
  set: (p) => set(p),
}))

/** Starts a requested walk-through once the 3D design view is showing. */
export function WalkThroughDirector() {
  const req = useTour((t) => t.request)
  const screen = useApp((s) => s.screen)
  const running = useTour((t) => t.running)
  // each tap of Walk through is handled once (leaving the 3D later mustn't restart it)
  const handled = React.useRef(req)
  React.useEffect(() => {
    if (!req || handled.current === req) return
    if (screen !== "design") return void useApp.getState().go("design")
    handled.current = req
    // give the view a moment to settle after switching screens
    const t = setTimeout(() => {
      const v = getViewer()
      if (!v) return
      useTour.getState().set({ running: true, progress: 0 })
      v.walkThrough(
        tourDoor(activeDesign(useApp.getState())),
        (p) => useTour.getState().set({ progress: p }),
        () => useTour.getState().set({ running: false, progress: 0 }),
      )
    }, 700)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [req, screen === "design"])
  if (!running) return null
  return <WalkThroughOverlay />
}

function WalkThroughOverlay() {
  const p = useTour((t) => t.progress)
  return (
    <div className="absolute inset-0 z-40 cursor-pointer" onPointerDown={() => getViewer()?.stopWalkThrough()}>
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/45 to-transparent px-8 pt-6 pb-10 text-white">
        <span className="flex items-center gap-2 text-sm font-semibold tracking-wide">
          <Footprints className="size-4" /> Walk-through · your design in 3D
        </span>
      </div>
      <div className="absolute inset-x-8 bottom-8 flex items-center gap-4">
        <button onClick={() => getViewer()?.stopWalkThrough()} className="flex h-11 items-center gap-2 rounded-xl bg-white/90 px-4 text-sm font-semibold text-[#060712] shadow-lg backdrop-blur">
          <Square className="size-3.5 fill-current" /> Stop
        </button>
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/30">
          <div className="h-full rounded-full bg-white" style={{ width: `${p * 100}%` }} />
        </div>
      </div>
    </div>
  )
}

/** The button on the 3D screen. */
export function WalkThroughButton() {
  const start = useTour((t) => t.start)
  return (
    <Glass className="pointer-events-auto absolute top-[104px] left-5 z-10 p-1">
      <button data-help="walk-through" onClick={start} className="flex h-10 items-center gap-2 rounded-xl px-3.5 text-sm font-semibold hover:bg-black/5">
        <Footprints className="size-4" /> Walk through
      </button>
    </Glass>
  )
}
