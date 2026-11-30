import { toast } from "sonner"
import { Configurator } from "@/configurator/configurator"
import { DemoControls } from "@/configurator/demo-controls"
import { useConfiguratorSettings } from "@/configurator/settings"

/** /design: the designer on its own full-screen page, opened from the dealer site's "Design yours". */
export function DesignPage() {
  const display = useConfiguratorSettings((s) => s.priceDisplay)
  return (
    <>
      <Configurator priceDisplay={display} backTo="/demo" onSent={() => toast.success("Enquiry received", { description: "It's in the dealer inbox." })} />
      <DemoControls placement="left" />
    </>
  )
}
