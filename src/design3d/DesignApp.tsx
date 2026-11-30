import * as React from "react"
import { Viewer, getViewer } from "@/design3d/components/viewer/viewer"
import { DemoMenu } from "@/design3d/components/demo-menu"
import { useApp, activeDesign } from "@/design3d/store/app"
import { frameHex, roomSpec } from "@/design3d/lib/design"
import { Welcome } from "@/design3d/screens/welcome"
import { Studio } from "@/design3d/screens/studio"
import { PlanScreen, PLAN_INSET } from "@/design3d/screens/plan"
import { Compare, PHOTO_BOX } from "@/design3d/screens/compare"
import { usePhoto } from "@/design3d/store/photo"
import { HelpHighlight, HelpPanel } from "@/design3d/help/help"
import { WalkThroughDirector, useTour } from "@/design3d/components/walk-through"

/** iPads and phones get the lighter effects preset; ?q=high or ?q=balanced overrides. */
const isTablet = navigator.maxTouchPoints > 1 && /Mac|iPad|Android/.test(navigator.userAgent)
const initialQuality = (new URLSearchParams(location.search).get("q") as "high" | "balanced" | null) ?? (isTablet ? "balanced" : "high")

/**
 * DESIGN VIEW: the 3D side of a quote, for reps in the customer's home.
 * Mounted by pages/design-view-page.tsx once the quote has been loaded into
 * the Design view's stores (see bridge.ts).
 */
export default function DesignApp({ onReview }: { onReview: () => void }) {
  const s = useApp()
  const d = activeDesign(s)
  const touring = useTour((t) => t.running)
  // "Review" goes to the quote's single order form in the Price view
  React.useEffect(() => {
    if (s.screen === "close") onReview()
  }, [s.screen]) // eslint-disable-line react-hooks/exhaustive-deps
  const [quality, setQuality] = React.useState<"high" | "balanced">(initialQuality)
  const photoUrl = usePhoto((p) => p.url)
  const sample = usePhoto((p) => p.sample)
  // a new photo starts the room placement afresh
  React.useEffect(() => getViewer()?.resetPhotoPlacement(sample ? "sample" : "centre"), [photoUrl, sample])
  const show3d = s.screen === "design" || s.screen === "plan" || s.screen === "compare"

  // reframe the camera when the 3D moves between full screen and the plan inset
  React.useEffect(() => {
    const t = setTimeout(() => {
      const v = getViewer()
      if (!v) return
      v.setMode(s.screen === "compare" ? "photo" : "stage")
      if (s.screen === "compare") return
      v.inset = s.screen === "plan"
      v.frame(s.screen === "plan" ? "right" : "left")
    }, 60)
    return () => clearTimeout(t)
  }, [s.screen])

  // measured patio → rebuild the 3D slab
  React.useEffect(() => getViewer()?.setPatio(), [s.site, quality])

  const box: React.CSSProperties =
    s.screen === "plan"
      ? { top: PLAN_INSET.top, right: PLAN_INSET.right, width: PLAN_INSET.width, height: PLAN_INSET.height, borderRadius: 16, zIndex: 5 }
      : s.screen === "compare"
        ? { ...PHOTO_BOX, borderRadius: 16, zIndex: 5 }
        : { inset: 0, visibility: show3d ? "visible" : "hidden" }

  return (
    <div className="relative h-dvh w-dvw overflow-hidden bg-background select-none">
      {s.screen === "plan" && <PlanScreen />}
      <Viewer spec={roomSpec(d)} frameHex={frameHex(d.frame)} quality={quality} active={show3d} mode={s.screen === "compare" ? "photo" : "stage"} className="absolute border-border" style={box} />
      {s.screen === "visit" && <Welcome />}
      {s.screen === "design" && !touring && <Studio />}
      <WalkThroughDirector />
      {s.screen === "compare" && <Compare />}
      <DemoMenu quality={quality} setQuality={setQuality} />
      <HelpPanel />
      <HelpHighlight />
    </div>
  )
}
