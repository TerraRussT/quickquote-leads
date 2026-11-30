import { Monitor, Moon, Sun } from "lucide-react"
import { useTheme } from "@/components/theme-provider"
import { cn } from "@/lib/utils"

const modes = [
  { id: "light", label: "Light", Icon: Sun },
  { id: "dark", label: "Dark", Icon: Moon },
  { id: "system", label: "Match device", Icon: Monitor },
] as const

export function ThemeToggle() {
  const { mode, setMode } = useTheme()
  return (
    <div role="radiogroup" aria-label="Appearance" className="flex rounded-lg bg-muted p-1">
      {modes.map(({ id, label, Icon }) => (
        <button
          key={id}
          role="radio"
          aria-checked={mode === id}
          aria-label={label}
          title={label}
          onClick={() => setMode(id)}
          className={cn(
            "grid size-9 place-items-center rounded-md text-muted-foreground transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
            mode === id && "bg-card text-foreground shadow-sm",
          )}
        >
          <Icon className="size-4" />
        </button>
      ))}
    </div>
  )
}
