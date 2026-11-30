/**
 * LIVE ROOM (customer proposal): the customer's exact design in 3D, built from
 * the frozen proposal, so it always matches what they sign. Spin it with a
 * finger; "Walk inside" plays the walk-through. Lazy-loaded (Babylon.js).
 */
import * as React from "react"
import { Footprints, Square } from "lucide-react"
import { Viewer, getViewer } from "@/design3d/components/viewer/viewer"
import { frameHex, roomSpec, type Design } from "@/design3d/lib/design"
import { tourDoor } from "@/design3d/lib/tour"

export default function LiveRoom({ design, className }: { design: Design; className?: string }) {
  const [walking, setWalking] = React.useState(false)
  const [progress, setProgress] = React.useState(0)
  React.useEffect(() => {
    // frame the room once it has built; the page scrolls, so the wheel doesn't zoom
    const t = setTimeout(() => {
      const v = getViewer()
      v?.camera.inputs.removeByType("ArcRotateCameraMouseWheelInput")
      v?.frame("left")
    }, 400)
    // the card is smaller than a full screen: come in closer once framed
    const z = setTimeout(() => {
      const v = getViewer()
      if (v && !v.touring) v.camera.radius *= 0.62
    }, 1900)
    return () => {
      clearTimeout(t)
      clearTimeout(z)
      getViewer()?.stopWalkThrough()
    }
  }, [])
  const walk = () => {
    const v = getViewer()
    if (!v) return
    if (v.touring) return v.stopWalkThrough()
    setWalking(true)
    v.walkThrough(tourDoor(design), setProgress, () => {
      setWalking(false)
      setProgress(0)
    })
  }
  return (
    <div className={`relative overflow-hidden ${className ?? ""}`}>
      <Viewer spec={roomSpec(design)} frameHex={frameHex(design.frame)} quality="balanced" className="absolute inset-0" />
      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center gap-3">
        <button onClick={walk} className="pointer-events-auto flex h-10 items-center gap-2 rounded-xl bg-white/90 px-3.5 text-sm font-semibold text-[#060712] shadow backdrop-blur">
          {walking ? <Square className="size-3.5 fill-current" /> : <Footprints className="size-4" />} {walking ? "Stop" : "Walk inside"}
        </button>
        {walking ? (
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/40">
            <div className="h-full rounded-full bg-white" style={{ width: `${progress * 100}%` }} />
          </div>
        ) : (
          <span className="ml-auto rounded-lg bg-black/45 px-2.5 py-1 text-xs text-white">Your design in 3D · drag to turn</span>
        )}
      </div>
    </div>
  )
}
