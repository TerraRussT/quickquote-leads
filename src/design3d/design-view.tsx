/**
 * Entry point for the Design view (lazy-loaded): opens the quote in the 3D,
 * keeps it saved, and hands Review back to the Price view's order form.
 */
import * as React from "react"
import { useQuotes } from "@/store/quote"
import DesignApp from "@/design3d/DesignApp"
import { openQuote, keepHomePhoto } from "@/design3d/sync"
import { usePhoto } from "@/design3d/store/photo"
import { useApp } from "@/design3d/store/app"

import { useDesignView } from "@/design3d/view-store"

export default function DesignView({ quoteId, welcome, onPrice }: { quoteId: string; welcome?: boolean; onPrice: (step: string) => void }) {
  const [ready, setReady] = React.useState(false)
  React.useLayoutEffect(() => {
    const q = useQuotes.getState().quotes[quoteId]
    if (!q) return
    const stop = openQuote(q, welcome)
    setReady(true)
    return () => {
      stop()
      setReady(false)
    }
  }, [quoteId])

  const toPrice = React.useCallback(
    async (step = "last") => {
      await keepHomePhoto(quoteId, usePhoto.getState().snapshot)
      onPrice(step)
    },
    [quoteId, onPrice],
  )
  React.useEffect(() => useDesignView.setState({ toPrice }), [toPrice])

  if (!ready) return null
  return (
    <DesignApp
      onReview={() => {
        useApp.getState().go("design")
        toPrice("review")
      }}
    />
  )
}
