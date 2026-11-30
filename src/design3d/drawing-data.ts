/**
 * What the plan and elevation drawings need, from any quote: the 3D design if
 * the quote has been opened in Design view, otherwise one made from its
 * selections. Pure data (no 3D engine), so it goes in proposals and links.
 */
import type { Quote } from "@/store/quote"
import type { Design } from "@/design3d/lib/design"
import type { SiteSpec } from "@/design3d/lib/site"
import { defaultSite } from "@/design3d/store/app"
import { designForQuote, withSelections } from "@/design3d/bridge"

export type DrawingData = { design: Design; site: SiteSpec }

export function drawingFor(q: Quote): DrawingData {
  const saved = q.design3d
  const site = { ...defaultSite, ...((saved?.site ?? {}) as Partial<SiteSpec>) }
  if (!saved) return { design: designForQuote(q.selections), site }
  const designs = saved.designs as unknown as { A: Design; B: Design | null }
  const d = designs[saved.active] ?? designs.A
  return { design: withSelections(d, q.selections), site }
}
