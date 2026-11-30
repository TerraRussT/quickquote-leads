import { Toaster as Sonner, type ToasterProps } from "sonner"
import { useTheme } from "@/components/theme-provider"

function Toaster(props: ToasterProps) {
  const { theme } = useTheme()
  return (
    <Sonner
      theme={theme}
      position="bottom-center"
      toastOptions={{ classNames: { toast: "!rounded-xl !border-border !bg-popover !text-popover-foreground !font-sans" } }}
      {...props}
    />
  )
}

export { Toaster }
