import { EquinoxDesigner, type PriceDisplay } from "@/equinox/designer"

const DISPLAYS: PriceDisplay[] = ["total", "monthly", "both", "hidden"]

/**
 * /equinox: the Equinox louvered roof visualizer, full screen (the Equinox edition shows it at every address).
 * /equinox/embed: the same for an iframe on equinoxroof.com or a dealer's site (no brand bar).
 *   <iframe src="https://YOUR-SITE/equinox/embed?price=both" style="width:100%;height:860px;border:0"></iframe>
 * ?price= total | monthly | both | hidden
 */
export default function EquinoxPage({ embedded = false }: { embedded?: boolean }) {
  const p = new URLSearchParams(window.location.search).get("price") as PriceDisplay | null
  return <EquinoxDesigner embedded={embedded || /[?&]embed\b/.test(window.location.search)} priceDisplay={p && DISPLAYS.includes(p) ? p : "both"} />
}
