/**
 * SCREEN 4: ON YOUR HOME
 * The live 3D room laid over the customer's photo (the <Viewer> is drawn by App
 * in PHOTO_BOX, transparent, in photo mode). Placing it is by hand and is
 * illustrative: drag to turn and tilt, right-drag or two fingers to move,
 * scroll or pinch to make it bigger or smaller. The level slider rotates it to
 * match a photo that wasn't taken straight.
 */
import * as React from "react"
import { Camera, Hand, RotateCcw, Sparkles, SquareDashed } from "lucide-react"
import { SlabSvg, SlabTools } from "@/design3d/components/slab-trace"
import { VisionaryPanel } from "@/design3d/components/visionary-panel"
import { readPhoto, usePhoto } from "@/design3d/store/photo"
import { Button, Glass } from "@/design3d/components/ui"
import { TopBar } from "@/design3d/components/top-bar"
import { getViewer } from "@/design3d/components/viewer/viewer"

export const PHOTO_BOX = { top: 104, left: 20, right: 20, bottom: 20 }

/** Photo + room as one image (for the close screen and the render service). With room=false, the photo alone,
 *  framed exactly the same: the customer's home as it is today, for Visionary's before/after. */
export async function captureOnPhoto(room = true): Promise<string | null> {
  const v = getViewer()
  const box = document.getElementById("photo-box")
  if (!v || !box) return null
  const { url, w, h } = usePhoto.getState()
  const W = box.clientWidth * 2, H = box.clientHeight * 2
  const c = document.createElement("canvas")
  c.width = W
  c.height = H
  const ctx = c.getContext("2d")!
  const img = new Image()
  img.src = url
  await img.decode()
  const k = Math.max(W / w, H / h) // object-fit: cover
  ctx.drawImage(img, (W - w * k) / 2, (H - h * k) / 2, w * k, h * k)
  if (!room) return c.toDataURL("image/jpeg", 0.88)
  const gl = new Image()
  gl.src = v.snapshot()
  await gl.decode()
  ctx.drawImage(gl, 0, 0, W, H)
  return c.toDataURL("image/jpeg", 0.88)
}

export function Compare() {
  const ph = usePhoto()
  const [vision, setVision] = React.useState<{ shot: string; today: string | null } | null>(null)
  const [tracing, setTracing] = React.useState(false)
  const traced = ph.slabs.existing.length === 4
  const file = React.useRef<HTMLInputElement>(null)
  const onImport = async (f?: File) => {
    if (!f) return
    const p = await readPhoto(f)
    ph.setPhoto(p.url, p.w, p.h, f.name)
  }
  // field of view of the camera that took the photo, degrees across its width
  const [fov, setFovState] = React.useState(() => getViewer()?.fovDeg ?? 67)
  const setFov = (v: number) => {
    setFovState(v)
    getViewer()?.setFov(v)
  }
  React.useEffect(() => getViewer()?.setPhotoAspect(ph.w, ph.h), [ph.w, ph.h])
  return (
    <div className="absolute inset-0 bg-[#0e1014]">
      {/* the customer's photo; the live 3D sits on top of it */}
      <div id="photo-box" className="absolute overflow-hidden rounded-2xl" style={{ top: PHOTO_BOX.top, left: PHOTO_BOX.left, right: PHOTO_BOX.right, bottom: PHOTO_BOX.bottom }}>
        <img src={ph.url} alt="" className="size-full object-cover" draggable={false} />
        {/* the traced slab: under the 3D room as a guide, above it while tracing */}
        <SlabSvg editing={tracing} />
      </div>
      <TopBar dark />

      <Glass className="absolute top-[118px] left-9 z-10 hidden items-center gap-2.5 px-4 py-2.5 text-sm font-medium min-[1300px]:flex">
        <Hand className="size-4" /> Drag to turn · right-drag or two fingers to move · scroll or pinch to resize · arrow keys nudge
      </Glass>
      <Glass data-help="fov" className="absolute top-[118px] right-9 z-10 flex items-center gap-3 py-1.5 pr-1.5 pl-4">
        <span className="text-sm font-medium">Field of view</span>
        <span className="text-xs text-muted-foreground">Narrow</span>
        <input
          type="range"
          min={25}
          max={120}
          step={1}
          value={fov}
          onChange={(e) => setFov(Number(e.target.value))}
          className="w-36 accent-[#060712]"
          title="The camera's field of view across the width of the photo"
        />
        <span className="text-xs text-muted-foreground">Wide</span>
        <span className="w-10 text-right text-sm font-semibold tabular-nums">{fov}°</span>
        <div className="flex gap-1">
          {[
            { deg: 106, label: "0.5×" },
            { deg: 67, label: "1×" },
            { deg: 37, label: "2×" },
          ].map((p) => (
            <button key={p.deg} title={`Phone ${p.label} camera, about ${p.deg}°`} onClick={() => setFov(p.deg)} className={`h-9 rounded-lg px-2.5 text-[13px] font-medium ${fov === p.deg ? "bg-foreground text-background" : "hover:bg-secondary"}`}>
              {p.label}
            </button>
          ))}
        </div>
        <button title="Reset placement and field of view" onClick={() => { getViewer()?.resetPhotoPlacement(); setFov(67) }} className="grid size-9 place-items-center rounded-lg hover:bg-black/5">
          <RotateCcw className="size-4" />
        </button>
      </Glass>
      <span className="pointer-events-none absolute z-10 rounded-md bg-black/50 px-2.5 py-1 text-xs text-white/85" style={{ right: PHOTO_BOX.right + 14, bottom: PHOTO_BOX.bottom + 12 }}>
        Illustration · final design confirmed at survey
      </span>
      {tracing && <SlabTools onDone={() => setTracing(false)} style={{ left: PHOTO_BOX.left + 16, bottom: PHOTO_BOX.bottom + 14 }} />}
      {!tracing && (
      <div className="absolute z-10 flex gap-2" style={{ left: PHOTO_BOX.left + 16, bottom: PHOTO_BOX.bottom + 14 }}>
        <Button data-help="trace-slab" variant="light" size="sm" title="Trace the slab on the photo as a guide for placing the room" onClick={() => { ph.setTool("existing"); setTracing(true) }}>
          <SquareDashed className="size-4" /> {traced ? "Edit slab outline" : "Trace the slab"}
        </Button>
        <Button data-help="import-photo-home" variant="light" size="sm" title="Use a photo of the customer's home" onClick={() => file.current?.click()}>
          <Camera className="size-4" /> Import photo
        </Button>
        <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => { onImport(e.target.files?.[0]); e.target.value = "" }} />
        <Button
          data-help="visionary"
          variant="light"
          size="sm"
          title="Visionary: a photo-real version of this view, in the light or season you choose"
          onClick={async () => {
            const shot = await captureOnPhoto()
            ph.setSnapshot(shot)
            if (shot) setVision({ shot, today: await captureOnPhoto(false) })
          }}
        >
          <Sparkles className="size-4" /> Visionary
        </Button>
      </div>
      )}
      {vision && <VisionaryPanel source={vision.shot} today={vision.today} onClose={() => setVision(null)} />}
    </div>
  )
}
