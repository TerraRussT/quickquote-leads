import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { CrashScreen } from "@/components/crash-screen"
import { PRODUCT } from "@/edition"
import { BRAND } from "@/equinox/brand"

document.title = __IS_EQUINOX__ ? BRAND.title : `Four Seasons ${PRODUCT}`
import "@/index.css"
import "@brand-theme"
import { startTranslation } from "@/i18n"

// Spanish: swaps the page's English for Spanish as it appears (see src/i18n)
startTranslation()

// The Equinox edition opens straight on the visualizer and never loads the sunroom app
// (or its 3D engine); everything else opens the suite.
const root = createRoot(document.getElementById("root")!)
const start = __IS_EQUINOX__
  ? import("@/pages/designer-page").then((m) => m.default)
  : import("@/App").then((m) => m.App)
start.then((Root) =>
  root.render(
    <StrictMode>
      <CrashScreen>
        <Root />
      </CrashScreen>
    </StrictMode>,
  ),
)
