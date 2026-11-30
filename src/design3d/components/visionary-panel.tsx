/**
 * VISIONARY: photo-real versions of the "on your home" picture, in a chosen
 * scene (morning, midday, golden hour, dusk, winter, autumn).
 * The rep picks a scene; /api/visionary sends the picture to Google's Nano
 * Banana model with RPS's fixed prompt. If the service isn't set up (or is
 * slow on a demo), an offline preview shows the scene's look instead, clearly
 * labelled. The rep approves a picture before it goes on the proposal.
 */
import * as React from "react"
import { Check, Clapperboard, Download, Footprints, Leaf, Loader2, Moon, Orbit, Play, Snowflake, Sparkles, Sun, Sunrise, Sunset, X, ZoomIn } from "lucide-react"
import { useTour } from "@/design3d/components/walk-through"
import { MAX_PROPOSAL_IMAGES, useQuotes } from "@/store/quote"
import { bridgeQuoteId } from "@/design3d/bridge"
import { shrink } from "@/design3d/sync"
import { cn } from "@/lib/utils"

export const SCENES = [
  { id: "morning", label: "Morning", icon: Sunrise },
  { id: "midday", label: "Midday sun", icon: Sun },
  { id: "golden", label: "Golden hour", icon: Sunset },
  { id: "dusk", label: "Dusk, lights on", icon: Moon },
  { id: "winter", label: "Winter snow", icon: Snowflake },
  { id: "autumn", label: "Autumn", icon: Leaf },
] as const
type SceneId = (typeof SCENES)[number]["id"]
/** image: fitted to the screen (for the before/after, clips and proposal); full: the picture exactly as Visionary made it, for saving */
type Result = { image: string; live: boolean; note?: string; full?: Blob }

/** Renders already made this session, per picture and scene, so going back is instant. */
const cache = new Map<string, Result>()

/** Shapes the image model can return. The picture is cropped to the nearest one before sending,
 *  so what comes back has exactly the same framing and lines up for the before/after. */
const RATIOS: [string, number][] = [["21:9", 21 / 9], ["16:9", 16 / 9], ["3:2", 3 / 2], ["4:3", 4 / 3], ["5:4", 5 / 4], ["1:1", 1]]

async function prepare(src: string): Promise<{ url: string; ratio: string }> {
  const img = new Image()
  img.src = src
  await img.decode()
  const a = img.naturalWidth / img.naturalHeight
  const [ratio, r] = RATIOS.reduce((best, x) => (Math.abs(Math.log(x[1] / a)) < Math.abs(Math.log(best[1] / a)) ? x : best))
  // centre crop to that shape, at most 1600 px wide
  const sw = a > r ? img.naturalHeight * r : img.naturalWidth
  const sh = a > r ? img.naturalHeight : img.naturalWidth / r
  const W = Math.min(1600, Math.round(sw))
  const c = document.createElement("canvas")
  c.width = W
  c.height = Math.round(W / r)
  c.getContext("2d")!.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, 0, 0, c.width, c.height)
  return { url: c.toDataURL("image/jpeg", 0.88), ratio }
}

/** Stretch the returned picture onto exactly the sent frame (guards against a few pixels' drift). */
async function fitTo(result: string, w: number, h: number): Promise<string> {
  const img = new Image()
  img.src = result
  await img.decode()
  const c = document.createElement("canvas")
  c.width = w
  c.height = h
  c.getContext("2d")!.drawImage(img, 0, 0, w, h)
  return c.toDataURL("image/jpeg", 0.9)
}

const NONE: never[] = []

export function VisionaryPanel({ source: raw, today: rawToday, onClose }: { source: string; today?: string | null; onClose: () => void }) {
  const [prep, setPrep] = React.useState<{ url: string; ratio: string; w: number; h: number } | null>(null)
  // the customer's home as it is today (the photo with no sunroom), cropped exactly like the design so the two line up
  const [today, setToday] = React.useState<string | null>(null)
  React.useEffect(() => {
    if (rawToday) prepare(rawToday).then((p) => setToday(p.url))
  }, [rawToday])
  /** What the photo-real picture is compared with: the home today (default) or the design as placed. */
  const [against, setAgainst] = React.useState<"today" | "design">("today")
  React.useEffect(() => {
    prepare(raw).then(async (p) => {
      const i = new Image()
      i.src = p.url
      await i.decode()
      setPrep({ ...p, w: i.naturalWidth, h: i.naturalHeight })
    })
  }, [raw])
  const source = prep?.url ?? raw
  const [scene, setScene] = React.useState<SceneId | null>(null)
  const [busy, setBusy] = React.useState<SceneId | null>(null)
  const [results, setResults] = React.useState<Partial<Record<SceneId, Result>>>({})
  const [split, setSplit] = React.useState(55)
  const key = (s: SceneId) => `${source.length}:${source.slice(-64)}:${s}`

  /** One call to Visionary. Returns the picture, or why there isn't one. */
  const ask = async (s: SceneId): Promise<{ full: Blob } | { reason: string; detail?: string; status: number }> => {
    const r = await fetch("/api/visionary", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ image: prep!.url, scene: s, aspectRatio: prep!.ratio }) })
    const type = r.headers.get("content-type") ?? ""
    if (r.ok && type.startsWith("image/")) return { full: await r.blob() }
    const data = (await r.json().catch(() => null)) as { reason?: string; detail?: string } | null
    return { reason: data?.reason ?? (r.status === 504 ? "timeout" : "unknown"), detail: data?.detail, status: r.status }
  }
  /** What the rep sees when a render fails: short, and says whether trying again is worth it. */
  const failNote = (f: { reason: string; detail?: string; status: number }) => {
    if (f.reason === "not-configured" || f.status === 404) return "Visionary isn't connected yet"
    if (f.reason === "no-image") return `the AI didn't return a picture${f.detail ? ` (${f.detail.toLowerCase().replace(/_/g, " ")})` : ""}`
    if (f.reason === "timeout") return "Visionary took too long"
    if (f.status === 429 || /quota|rate|exhausted/i.test(f.detail ?? "")) return "Visionary is busy (usage limit)"
    if (/overloaded|unavailable|503/i.test(f.detail ?? "")) return "Google's image service is busy"
    return `Visionary couldn't render this one${f.detail ? `: ${f.detail.slice(0, 90)}` : ""}`
  }

  const render = async (s: SceneId, again = false) => {
    if (!prep) return
    setScene(s)
    const hit = !again && cache.get(key(s))
    if (hit) return setResults((r) => ({ ...r, [s]: hit }))
    setBusy(s)
    let res: Result
    try {
      let out = await ask(s)
      // the image service sometimes has a bad moment: one quiet retry before showing the rep anything
      if (!("full" in out) && out.reason !== "not-configured" && out.status !== 404 && out.status !== 400) out = await ask(s)
      if ("full" in out) {
        const url = URL.createObjectURL(out.full)
        res = { image: await fitTo(url, prep.w, prep.h), live: true, full: out.full }
        URL.revokeObjectURL(url)
      } else {
        console.warn("Visionary render failed", out)
        res = { image: await offlinePreview(source, s), live: false, note: failNote(out) }
      }
    } catch {
      res = { image: await offlinePreview(source, s), live: false, note: "Visionary is offline" }
    }
    // only real renders are kept, so a failed scene can be tried again
    if (res.live) cache.set(key(s), res)
    setResults((r) => ({ ...r, [s]: res }))
    setBusy(null)
  }

  const cur = scene ? results[scene] : undefined

  // ---- Visionary Clip: a short video from the current picture ----
  type Clip = { state: "working" | "ready" | "failed"; src?: string; note?: string; started: number }
  const [clips, setClips] = React.useState<Record<string, Clip>>({})
  const [showClip, setShowClip] = React.useState(false)
  // one clip per scene and camera move, so a push in and an arc of the same picture can both be kept
  type Motion = "push" | "arc"
  const [motion, setMotion] = React.useState<Motion>("push")
  const clipOf = (m: Motion) => (scene ? clips[`${scene}:${m}`] : undefined)
  const clip = clipOf(motion)
  const filming = Object.values(clips).some((c) => c.state === "working")
  const [, tick] = React.useState(0)
  React.useEffect(() => {
    if (!filming) return
    const t = setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(t)
  }, [filming])
  const makeClip = async (m: Motion) => {
    if (!cur || !scene) return
    const k = `${scene}:${m}`
    const motion = m
    setMotion(m)
    setShowClip(true)
    setClips((c) => ({ ...c, [k]: { state: "working", started: Date.now() } }))
    const fail = (note: string) => setClips((c) => ({ ...c, [k]: { state: "failed", note, started: 0 } }))
    try {
      const img = await toWide(cur.image)
      const r = await fetch("/api/visionary-clip", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ image: img, motion }) })
      const d = (await r.json().catch(() => null)) as { ok?: boolean; file?: string; reason?: string; detail?: string } | null
      if (!d?.ok || !d.file) return fail(d?.reason === "not-configured" || r.status === 404 ? "Visionary Clip isn't connected yet." : `Visionary Clip couldn't make this one${d?.detail ? `: ${d.detail}` : "."}`)
      // wait until the video file is ready to download
      for (let i = 0; i < 60; i++) {
        const st = (await fetch(`/api/visionary-clip?file=${d.file}&check=1`).then((x) => x.json()).catch(() => null)) as { state?: string } | null
        if (st?.state === "ACTIVE" || st?.state === "UNKNOWN") break
        if (st?.state === "FAILED") return fail("The video didn't finish processing.")
        await new Promise((res) => setTimeout(res, 3000))
      }
      setClips((c) => ({ ...c, [k]: { state: "ready", src: `/api/visionary-clip?file=${d.file}`, started: 0 } }))
    } catch {
      fail("Visionary Clip is offline.")
    }
  }
  // up to three Visionary pictures go on the proposal
  const qid = bridgeQuoteId()
  // NONE is one shared empty list: a new [] on every read makes the store think it changed and loop forever
  const onProposal = useQuotes((st) => (qid ? (st.quotes[qid]?.proposalImages ?? NONE) : NONE))
  const picId = scene ? `${source.length}:${source.slice(-24)}:${scene}` : ""
  const saved = !!scene && onProposal.some((x) => x.id === picId)
  const full = onProposal.length >= MAX_PROPOSAL_IMAGES
  const setImages = (list: typeof onProposal) => qid && useQuotes.getState().update(qid, { proposalImages: list })
  // save the full-size picture to this device: on an iPad the share sheet offers "Save Image" (to Photos);
  // on a laptop it downloads
  const [savedFull, setSavedFull] = React.useState(false)
  React.useEffect(() => setSavedFull(false), [scene])
  const saveFull = async () => {
    if (!cur?.full || !scene) return
    const ext = cur.full.type.includes("png") ? "png" : cur.full.type.includes("webp") ? "webp" : "jpg"
    const file = new File([cur.full], `visionary-${scene}.${ext}`, { type: cur.full.type })
    const touch = matchMedia("(pointer: coarse)").matches
    if (touch && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: "Visionary" })
        return setSavedFull(true)
      } catch (e) {
        if ((e as Error).name === "AbortError") return
      }
    }
    const a = document.createElement("a")
    a.href = URL.createObjectURL(file)
    a.download = file.name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
    setSavedFull(true)
  }
  const addToProposal = async () => {
    if (!cur || !qid || !scene) return
    if (saved) return setImages(onProposal.filter((x) => x.id !== picId))
    if (full) return
    // the photo-real picture itself (not the before), small enough for the proposal link
    const small = await shrink(cur.image, 1000, 0.72)
    setImages([...onProposal, { id: picId, label: SCENES.find((x) => x.id === scene)!.label, image: small.url }])
  }

  return (
    <div className="absolute inset-0 z-30 grid place-items-center bg-[#0b0d12]/70 p-6 backdrop-blur-sm" onPointerDown={(e) => e.stopPropagation()}>
      <div className="flex max-h-full w-full max-w-[1180px] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center gap-3 border-b px-5 py-3">
          <Sparkles className="size-5" />
          <p className="flex-1 text-[17px] font-semibold tracking-tight">Visionary</p>
          <button aria-label="Close" onClick={onClose} className="grid size-9 place-items-center rounded-lg hover:bg-secondary">
            <X className="size-5" />
          </button>
        </div>

        {/* before / after: drag the line */}
        <div className="relative aspect-[16/9] max-h-[62vh] w-full overflow-hidden bg-[#1b1d21]">
          {showClip && clip && (
            <div className="absolute inset-0 z-10 grid place-items-center bg-black">
              {clip.state === "ready" && clip.src ? (
                <video key={clip.src} src={clip.src} autoPlay loop muted playsInline controls className="size-full object-contain" />
              ) : (
                <div className="max-w-md px-6 text-center text-white">
                  {clip.state === "working" ? (
                    <>
                      <Loader2 className="mx-auto size-6 animate-spin" />
                      <p className="mt-3 font-semibold">Visionary Clip is filming… {Math.round((Date.now() - clip.started) / 1000)}s</p>
                      <p className="mt-1 text-sm text-white/70">Usually one to three minutes. You can keep choosing scenes; the clip will be here when it's done.</p>
                    </>
                  ) : (
                    <>
                      <p className="font-semibold">{clip.note}</p>
                      <p className="mt-1 text-sm text-white/70">The 3D walk-through shows the real design inside and out, and works offline.</p>
                    </>
                  )}
                </div>
              )}
              <button onClick={() => setShowClip(false)} className="absolute top-3 right-3 rounded-lg bg-white/90 px-3 py-1.5 text-xs font-semibold text-[#060712]">
                Back to the picture
              </button>
            </div>
          )}
          <img src={cur && against === "today" && today ? today : source} alt={cur && against === "today" && today ? "Their home today" : "As designed"} className="absolute inset-0 size-full object-contain" draggable={false} />
          {cur && <img src={cur.image} alt="Photo-real" className="absolute inset-0 size-full object-contain" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }} draggable={false} />}
          {cur && (
            <>
              <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow" style={{ left: `${split}%` }} />
              <input aria-label="Compare before and after" type="range" min={0} max={100} value={split} onChange={(e) => setSplit(Number(e.target.value))} className="absolute inset-0 size-full cursor-ew-resize opacity-0" />
              <span className="pointer-events-none absolute top-3 left-3 rounded-md bg-black/55 px-2 py-1 text-xs font-medium text-white">{SCENES.find((x) => x.id === scene)?.label}</span>
              {today ? (
                <div className="absolute top-3 right-3 z-[5] flex rounded-md bg-black/55 p-0.5 text-xs font-medium text-white">
                  {(["today", "design"] as const).map((k) => (
                    <button key={k} onClick={() => setAgainst(k)} className={cn("rounded px-2 py-1", against === k ? "bg-white text-[#060712]" : "text-white/85 hover:text-white")}>
                      {k === "today" ? "Their home today" : "As designed"}
                    </button>
                  ))}
                </div>
              ) : (
                <span className="pointer-events-none absolute top-3 right-3 rounded-md bg-black/55 px-2 py-1 text-xs font-medium text-white">As designed</span>
              )}
            </>
          )}
          {!scene && !busy && (
            <div className="pointer-events-none absolute inset-0 grid place-items-center">
              <span className="flex items-center gap-2.5 rounded-xl bg-black/60 px-4 py-3 text-sm font-medium text-white">
                <Sparkles className="size-4" /> Choose a scene below to render it
              </span>
            </div>
          )}
          {busy && (
            <div className="absolute inset-0 grid place-items-center bg-black/35 text-white">
              <span className="flex items-center gap-2.5 rounded-xl bg-black/60 px-4 py-3 text-sm font-medium">
                <Loader2 className="size-4 animate-spin" /> Visionary is rendering {SCENES.find((x) => x.id === busy)!.label.toLowerCase()}… usually 10 to 30 seconds
              </span>
            </div>
          )}
          <span className="absolute bottom-3 right-3 flex items-center gap-2">
            <span className="pointer-events-none rounded-md bg-black/55 px-2.5 py-1 text-xs text-white/90">
              {cur && !cur.live ? `Offline preview · ${cur.note}` : "AI-enhanced illustration · final design confirmed at survey"}
            </span>
            {cur && !cur.live && scene && cur.note !== "Visionary isn't connected yet" && (
              <button disabled={!!busy} onClick={() => render(scene, true)} className="rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-foreground shadow disabled:opacity-50">
                Try again
              </button>
            )}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 px-5 py-4">
          {SCENES.map((s) => {
            const Icon = s.icon
            const done = !!results[s.id]
            return (
              <button
                key={s.id}
                disabled={!!busy || !prep}
                onClick={() => render(s.id)}
                className={cn("flex h-10 items-center gap-2 rounded-xl px-3.5 text-sm font-medium whitespace-nowrap transition disabled:opacity-50", scene === s.id ? "bg-foreground text-background" : "bg-secondary hover:bg-black/10")}
              >
                <Icon className="size-4" /> {s.label}
                {done && scene !== s.id && <span className="size-1.5 rounded-full bg-season-green" />}
              </button>
            )
          })}
          <span className="flex-1" />
          <button
            onClick={() => {
              onClose()
              useTour.getState().start()
            }}
            className="flex h-11 items-center gap-2 rounded-xl bg-secondary px-3.5 text-sm font-semibold hover:bg-black/10"
            title="Walk into the room in the 3D model: exactly the design, inside and out"
          >
            <Footprints className="size-4" /> Walk through
          </button>
          <button
            disabled={!cur || !!busy || (!saved && full) || !cur?.live}
            onClick={addToProposal}
            title={saved ? "Tap to take it off the proposal" : full ? "The proposal has 3 pictures: remove one first" : !cur?.live ? "Only real Visionary renders can go on the proposal" : undefined}
            className={cn("flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold disabled:opacity-40", saved ? "bg-season-green/25" : "bg-foreground text-background")}
          >
            {saved ? <Check className="size-4" /> : <Sparkles className="size-4" />} {saved ? "On the proposal" : full ? "Proposal full" : "Add to proposal"}
            <span className={cn("rounded-md px-1.5 text-xs tabular-nums", saved ? "bg-black/10" : "bg-white/20")}>{onProposal.length}/{MAX_PROPOSAL_IMAGES}</span>
          </button>
          {cur?.full && (
            <button onClick={saveFull} disabled={!!busy} title="Save the picture at full size to this device" className="flex h-11 items-center gap-2 rounded-xl bg-secondary px-3.5 text-sm font-semibold hover:bg-black/10 disabled:opacity-40">
              {savedFull ? <Check className="size-4" /> : <Download className="size-4" />} {savedFull ? "Saved" : "Save full size"}
            </button>
          )}
        </div>
        {cur?.live && (
          <div className="flex flex-wrap items-center gap-2 border-t px-5 py-3">
            <span className="flex items-center gap-2 text-sm font-semibold">
              <Clapperboard className="size-4" /> Visionary Clip
            </span>
            {scene === "golden" || scene === "dusk" ? (
              <span className="text-xs text-muted-foreground">A 10-second video of this picture</span>
            ) : (
              // the warm light and glowing interiors are what make a clip; flat daylight looks almost still
              <span className="text-xs text-muted-foreground">
                Best in <button disabled={!!busy} onClick={() => render("golden")} className="font-semibold text-foreground underline underline-offset-2">Golden hour</button> or{" "}
                <button disabled={!!busy} onClick={() => render("dusk")} className="font-semibold text-foreground underline underline-offset-2">Dusk</button>: daylight clips look flat
              </span>
            )}
            <span className="flex-1" />
            {(
              [
                ["push", ZoomIn, "Slow push in", "Push in"],
                ["arc", Orbit, "Slow arc", "Arc"],
              ] as const
            ).map(([m, Icon, make, name]) => {
              const c = clipOf(m)
              const open = () => {
                setMotion(m)
                setShowClip(true)
              }
              const on = showClip && motion === m
              if (c?.state === "ready")
                return (
                  <button key={m} onClick={open} className={cn("flex h-10 items-center gap-2 rounded-xl px-3.5 text-sm font-semibold", on ? "bg-foreground text-background" : "bg-secondary hover:bg-black/10")}>
                    <Play className="size-4" /> Play {name.toLowerCase()}
                  </button>
                )
              if (c?.state === "working")
                return (
                  <button key={m} onClick={open} className={cn("flex h-10 items-center gap-2 rounded-xl px-3.5 text-sm font-semibold", on ? "bg-foreground text-background" : "bg-secondary")}>
                    <Loader2 className="size-4 animate-spin" /> {name}… {Math.round((Date.now() - c.started) / 1000)}s
                  </button>
                )
              return (
                <button key={m} disabled={!!busy} onClick={() => makeClip(m)} className="flex h-10 items-center gap-2 rounded-xl bg-secondary px-3.5 text-sm font-semibold hover:bg-black/10 disabled:opacity-40">
                  <Icon className="size-4" /> {c?.state === "failed" ? `Try ${name.toLowerCase()} again` : make}
                </button>
              )
            })}
            {showClip && clip?.state === "ready" && (
              <a href={clip.src} download={`visionary-${scene}-${motion}.mp4`} className="flex h-10 items-center gap-2 rounded-xl bg-secondary px-3.5 text-sm font-semibold">
                <Download className="size-4" /> Save
              </a>
            )}
          </div>
        )}
        {onProposal.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t px-5 py-3">
            <span className="text-sm font-semibold">On the proposal</span>
            {onProposal.map((x) => (
              <span key={x.id} className="relative">
                <img src={x.image} alt={x.label} title={x.label} className="h-12 w-20 rounded-lg border object-cover" />
                <button aria-label={`Remove ${x.label}`} onClick={() => setImages(onProposal.filter((y) => y.id !== x.id))} className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-foreground text-background">
                  <X className="size-3" />
                </button>
              </span>
            ))}
          </div>
        )}
        <p className="px-5 pb-4 text-xs text-muted-foreground">Check the sunroom still matches the design before using a picture or clip: AI can occasionally change a frame or a door.</p>
      </div>
    </div>
  )
}

/** The scene's look, made on this device, for when Visionary isn't reachable. Clearly labelled as a preview. */
async function offlinePreview(src: string, scene: SceneId): Promise<string> {
  const img = new Image()
  img.src = src
  await img.decode()
  const c = document.createElement("canvas")
  c.width = Math.min(1600, img.naturalWidth)
  c.height = Math.round((img.naturalHeight * c.width) / img.naturalWidth)
  const g = c.getContext("2d")!
  const filter: Record<SceneId, string> = {
    morning: "brightness(1.05) contrast(0.95) saturate(0.95) sepia(0.12)",
    midday: "brightness(1.08) contrast(1.08) saturate(1.15)",
    golden: "brightness(1.02) contrast(1.05) saturate(1.2) sepia(0.35)",
    dusk: "brightness(0.55) contrast(1.15) saturate(0.9) hue-rotate(195deg) sepia(0.25)",
    winter: "brightness(1.08) contrast(0.92) saturate(0.55)",
    autumn: "brightness(1.02) saturate(1.25) sepia(0.28) hue-rotate(-12deg)",
  }
  g.filter = filter[scene]
  g.drawImage(img, 0, 0, c.width, c.height)
  g.filter = "none"
  const W = c.width, H = c.height
  const wash = (top: string, bottom: string, mode: GlobalCompositeOperation = "soft-light") => {
    const gr = g.createLinearGradient(0, 0, 0, H)
    gr.addColorStop(0, top)
    gr.addColorStop(1, bottom)
    g.globalCompositeOperation = mode
    g.fillStyle = gr
    g.fillRect(0, 0, W, H)
    g.globalCompositeOperation = "source-over"
  }
  if (scene === "morning") wash("rgba(255,214,170,.45)", "rgba(120,160,200,.2)")
  if (scene === "golden") wash("rgba(255,170,80,.55)", "rgba(255,120,40,.25)")
  if (scene === "dusk") {
    wash("rgba(20,40,110,.6)", "rgba(10,10,30,.4)", "multiply")
    const r = g.createRadialGradient(W * 0.5, H * 0.62, 0, W * 0.5, H * 0.62, W * 0.35)
    r.addColorStop(0, "rgba(255,200,120,.35)")
    r.addColorStop(1, "rgba(255,200,120,0)")
    g.globalCompositeOperation = "screen"
    g.fillStyle = r
    g.fillRect(0, 0, W, H)
    g.globalCompositeOperation = "source-over"
  }
  if (scene === "winter") {
    wash("rgba(220,230,245,.35)", "rgba(255,255,255,.55)", "screen")
    // a dusting of snow on the lower ground
    let seed = 7
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    g.fillStyle = "rgba(255,255,255,.7)"
    for (let i = 0; i < 2600; i++) {
      const y = H * (0.72 + rnd() * 0.28)
      g.fillRect(rnd() * W, y, 1 + rnd() * 2, 1 + rnd() * 2)
    }
  }
  if (scene === "autumn") wash("rgba(255,150,60,.3)", "rgba(180,90,30,.2)")
  return c.toDataURL("image/jpeg", 0.88)
}

/** Video needs 16:9: centre-crop the picture to that shape. */
async function toWide(src: string): Promise<string> {
  const img = new Image()
  img.src = src
  await img.decode()
  const r = 16 / 9
  const a = img.naturalWidth / img.naturalHeight
  const sw = a > r ? img.naturalHeight * r : img.naturalWidth
  const sh = a > r ? img.naturalHeight : img.naturalWidth / r
  const c = document.createElement("canvas")
  c.width = Math.min(1280, Math.round(sw))
  c.height = Math.round(c.width / r)
  c.getContext("2d")!.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, 0, 0, c.width, c.height)
  return c.toDataURL("image/jpeg", 0.88)
}
