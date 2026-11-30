import { create } from "zustand"
import { persist } from "zustand/middleware"

/** How the website shows the price. Switchable live from the demo controls. */
export type PriceDisplay = "total" | "monthly" | "both" | "hidden"

export const priceDisplayLabels: Record<PriceDisplay, string> = {
  total: "Total price",
  monthly: "Monthly payment",
  both: "Both",
  hidden: "Hide price",
}

type Settings = { priceDisplay: PriceDisplay; setPriceDisplay: (p: PriceDisplay) => void }

export const useConfiguratorSettings = create<Settings>()(
  persist((set) => ({ priceDisplay: "both", setPriceDisplay: (priceDisplay) => set({ priceDisplay }) }), { name: "fs-configurator-settings" }),
)

/** Message the host page sends into the embedded configurator. */
export type HostMessage = { type: "fs-configurator"; priceDisplay?: PriceDisplay }
