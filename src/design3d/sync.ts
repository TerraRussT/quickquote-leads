/**
 * Loading a quote into the Design view, and saving the Design view back into it.
 * The 3D's stores (useApp, usePhoto) hold one quote at a time.
 */
import { useQuotes, type Quote } from "@/store/quote"
import { useProposalTemplate } from "@/proposal/template"
import { customer, defaultSite, useApp, activeDesign, type Site } from "@/design3d/store/app"
import { SAMPLE, usePhoto } from "@/design3d/store/photo"
import { applySite } from "@/design3d/lib/site"
import type { Design } from "@/design3d/lib/design"
import { customerLines, designForQuote, extraDoorsOf, setBridgeQuote, withSelections, writeBack } from "@/design3d/bridge"
import { getViewer } from "@/design3d/components/viewer/viewer"

const photoKey = (id: string) => `fs-photo-${id}`

/** Shrink a photo (data URL) to fit `max` pixels wide, as a JPEG. */
export async function shrink(url: string, max: number, quality = 0.8): Promise<{ url: string; w: number; h: number }> {
  const img = new Image()
  img.src = url
  await img.decode()
  const k = Math.min(1, max / img.naturalWidth)
  const c = document.createElement("canvas")
  c.width = Math.round(img.naturalWidth * k)
  c.height = Math.round(img.naturalHeight * k)
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height)
  return { url: c.toDataURL("image/jpeg", quality), w: c.width, h: c.height }
}

/**
 * Put a quote into the Design view. Returns a function that stops saving.
 * welcome: show the welcome screen first. Only for a home visit started in the 3D;
 * a quote coming through from WebWright or the Price view goes straight to the design.
 */
export function openQuote(q: Quote, welcome = false): () => void {
  setBridgeQuote(q.id)
  // who the screens show
  const t = useProposalTemplate.getState().template
  Object.assign(customer, customerLines(q.customer, q.number), { rep: t.dealer.rep, dealer: t.dealer.name, lead: q.number, when: "Today" })

  // the design: as saved, brought up to date with anything the Price view changed
  const saved = q.design3d
  const app = useApp.getState()
  if (saved) {
    const designs = saved.designs as unknown as { A: Design; B: Design | null }
    const active = saved.active ?? "A"
    const cur = designs[active] ?? designs.A
    app.hydrate({
      designs: { ...designs, [active]: withSelections(cur, q.selections) },
      active,
      site: { ...defaultSite, ...(saved.site as Partial<Site>) },
      screen: welcome ? "visit" : saved.screen && saved.screen !== "visit" ? (saved.screen as never) : "design",
      step: (saved.step as never) ?? "style",
      visited: (saved.visited as never) ?? [],
    })
  } else {
    app.hydrate({ designs: { A: designForQuote(q.selections), B: null }, site: defaultSite, screen: welcome ? "visit" : "design" })
  }
  applySite(useApp.getState().site)

  // the customer's photo, kept per quote in this browser
  const ph = usePhoto.getState()
  try {
    const raw = localStorage.getItem(photoKey(q.id))
    if (raw) {
      const o = JSON.parse(raw)
      ph.setPhoto(o.url, o.w, o.h, o.name)
      usePhoto.setState({ slabs: o.slabs ?? { existing: [], new: [] }, newRect: o.newRect ?? null })
    } else ph.useSample()
  } catch {
    ph.useSample()
  }

  // save as the rep works
  let last = (() => {
    const st = useApp.getState()
    return { d: activeDesign(st), site: st.site }
  })()
  let timer = 0
  const save = () => {
    const st = useApp.getState()
    const now = { d: activeDesign(st), site: st.site }
    writeBack(last, now)
    last = now
    useQuotes.getState().update(q.id, {
      design3d: { designs: st.designs as never, active: st.active, site: st.site as never, screen: st.screen === "close" ? "design" : st.screen, step: st.step, visited: st.visited },
      extraDoors: extraDoorsOf(now.d),
    })
  }
  const offApp = useApp.subscribe((st, prev) => {
    if (st.designs === prev.designs && st.active === prev.active && st.site === prev.site && st.screen === prev.screen && st.step === prev.step) return
    clearTimeout(timer)
    timer = window.setTimeout(save, 180)
  })
  let photoTimer = 0
  const offPhoto = usePhoto.subscribe((p, prev) => {
    if (p.url === prev.url && p.slabs === prev.slabs && p.newRect === prev.newRect) return
    clearTimeout(photoTimer)
    photoTimer = window.setTimeout(async () => {
      try {
        if (p.sample) return localStorage.removeItem(photoKey(q.id))
        const small = p.url.length > 900_000 ? await shrink(p.url, 1600, 0.78) : { url: p.url, w: p.w, h: p.h }
        if (small.url !== p.url) usePhoto.setState({ url: small.url, w: small.w, h: small.h })
        localStorage.setItem(photoKey(q.id), JSON.stringify({ url: small.url, w: small.w, h: small.h, name: p.name, slabs: p.slabs, newRect: p.newRect }))
      } catch {
        /* storage full: the photo stays for this session only */
      }
    }, 400)
  })
  // the first save records the design (and the Price view's door etc. brought in above)
  save()
  return () => {
    clearTimeout(timer)
    save()
    offApp()
    offPhoto()
    setBridgeQuote(null)
  }
}

/** Keep the placed-on-the-photo picture with the quote, small enough to go in the proposal link. */
export async function keepHomePhoto(quoteId: string, dataUrl: string | null) {
  if (!dataUrl) return
  try {
    const small = await shrink(dataUrl, 900, 0.62)
    useQuotes.getState().update(quoteId, { homePhoto: small.url })
  } catch {
    /* ignore */
  }
}

export const sampleHouse = SAMPLE
export const viewer = getViewer
