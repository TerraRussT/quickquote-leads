import * as React from "react"
import { Navigate, useNavigate, useParams, useSearchParams } from "react-router"
import { useQuote } from "@/store/quote"

/** The 3D code (Babylon.js) only loads when someone opens Design view. */
const Design = __HAS_DESIGN__ ? React.lazy(() => import("@/design3d/design-view")) : () => null

/**
 * /quote/:id/design — Design view of a quote: the 3D configurator for reps
 * in the customer's home. Same quote as the Price view; flip with the toggle.
 */
export function DesignViewPage() {
  const { id } = useParams()
  // ?welcome: a home visit started from the quotes list opens on the welcome screen; read once,
  // then dropped from the address so a refresh carries on where the rep is
  const [params, setParams] = useSearchParams()
  const [welcome] = React.useState(() => params.has("welcome"))
  React.useEffect(() => {
    if (params.has("welcome")) setParams({}, { replace: true })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const quote = useQuote(id)
  const navigate = useNavigate()
  // the 3D is designed for daylight: light theme while it's open
  React.useEffect(() => {
    const html = document.documentElement
    const wasDark = html.classList.contains("dark")
    html.classList.remove("dark")
    return () => {
      if (wasDark) html.classList.add("dark")
    }
  }, [])
  if (!quote || !id) return <Navigate to="/" replace />
  return (
    <React.Suspense fallback={<div className="grid h-dvh place-items-center bg-[#0b0d12] text-sm text-white/70">Opening Design view…</div>}>
      <Design quoteId={id} welcome={welcome} onPrice={(step) => navigate(`/quote/${id}/${step === "last" ? (sessionStorage.getItem(`fs-step-${id}`) ?? "room") : step}`)} />
    </React.Suspense>
  )
}
