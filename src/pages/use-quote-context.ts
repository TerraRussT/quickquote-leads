import { useOutletContext } from "react-router"
import type { Breakdown } from "@/lib/pricing"
import type { Quote, Selections } from "@/store/quote"

export type QuoteContext = {
  quote: Quote
  breakdown: Breakdown
  showErrors: boolean
  select: <K extends keyof Selections>(key: K, value: Selections[K]) => void
}

/** What every step screen receives from the quote layout. */
export const useQuoteContext = () => useOutletContext<QuoteContext>()
