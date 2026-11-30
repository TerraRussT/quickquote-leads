import * as React from "react"
import { SunroomViewer, type Quality } from "@/design3d/scene/viewer"
import type { RoomSpec } from "@/design3d/scene/shape"
import { cn } from "@/lib/utils"

let current: SunroomViewer | null = null
/** The one live 3D viewer (for buttons that move the camera). */
export const getViewer = () => current

/** The live 3D sunroom. Rebuilds when the shape changes; recolours instantly. */
export function Viewer({ spec, frameHex, quality = "high", active = true, mode = "stage", className, style }: { spec: RoomSpec; frameHex: string; quality?: Quality; active?: boolean; mode?: "stage" | "photo"; className?: string; style?: React.CSSProperties }) {
  const canvas = React.useRef<HTMLCanvasElement>(null)
  const viewer = React.useRef<SunroomViewer | null>(null)
  const [ready, setReady] = React.useState(false)

  React.useEffect(() => {
    const v = new SunroomViewer(canvas.current!, { quality })
    v.onReady = () => setReady(true)
    viewer.current = current = v
    ;(window as unknown as { viewer: SunroomViewer }).viewer = v
    return () => {
      v.dispose()
      if (current === v) current = null
    }
  }, [quality])

  const key = `${spec.styleId}-${spec.width}-${spec.projection}-${spec.wallSystem}-${spec.roof}-${spec.door}-${JSON.stringify(spec.units ?? null)}-${JSON.stringify(spec.furniture ?? null)}`
  React.useEffect(() => {
    viewer.current?.setRoom(spec)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, quality])
  React.useEffect(() => viewer.current?.setFrameColour(frameHex), [frameHex, quality])
  React.useEffect(() => viewer.current?.setActive(active), [active, quality])
  // a new viewer (first load, quality change) starts on the stage: put it straight back on the photo if that is where we are
  React.useEffect(() => viewer.current?.setMode(mode), [mode, quality])

  return (
    <div className={cn("overflow-hidden", className)} style={style}>
      <canvas ref={canvas} className="size-full touch-none outline-none" />
      {!ready && <div className="absolute inset-0 grid place-items-center bg-muted text-sm text-muted-foreground">Loading 3D</div>}
    </div>
  )
}
