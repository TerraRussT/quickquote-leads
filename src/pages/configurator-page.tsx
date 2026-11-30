import * as React from "react"
import { useSearchParams } from "react-router"
import { Configurator } from "@/configurator/configurator"
import { useConfiguratorSettings, type HostMessage, type PriceDisplay } from "@/configurator/settings"

const DISPLAYS: PriceDisplay[] = ["total", "monthly", "both", "hidden"]

/**
 * /configurator: the same designer for a dealer's own website, in an iframe.
 * It fills whatever height the iframe gives it (860px or more works best).
 * The host can set the price display with ?price= or by postMessage, and is
 * told when a design has been sent.
 */
export function ConfiguratorPage() {
  const [params] = useSearchParams()
  const stored = useConfiguratorSettings((s) => s.priceDisplay)
  const fromUrl = params.get("price") as PriceDisplay | null
  const [display, setDisplay] = React.useState<PriceDisplay>(fromUrl && DISPLAYS.includes(fromUrl) ? fromUrl : stored)

  React.useEffect(() => {
    const onMessage = (e: MessageEvent<HostMessage>) => {
      if (e.data?.type === "fs-configurator" && e.data.priceDisplay && DISPLAYS.includes(e.data.priceDisplay)) setDisplay(e.data.priceDisplay)
    }
    window.addEventListener("message", onMessage)
    return () => window.removeEventListener("message", onMessage)
  }, [])

  return <Configurator embedded priceDisplay={display} onSent={() => window.parent !== window && window.parent.postMessage({ type: "fs-configurator-sent" }, "*")} />
}
