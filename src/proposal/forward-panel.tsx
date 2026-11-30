import * as React from "react"
import { Check, Forward as ForwardIcon, MapPin, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { LOCATIONS } from "@/data/team"
import { useSession } from "@/store/auth"
import { useQuotes, type Quote } from "@/store/quote"
import { cn } from "@/lib/utils"
import { has, PRODUCT } from "@/edition"
import { locale } from "@/i18n"

const when = (iso: string) => new Date(iso).toLocaleString(locale(), { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
const initials = (n: string) => n.split(" ").map((w) => w[0]).join("").slice(0, 2)

/**
 * Forward a quote inside the business: head office to a showroom, or a sales
 * director to one of their reps. Pick the location, then the person. The quote
 * and its proposal go with it (demo: recorded here, nothing is emailed).
 */
export function ForwardPanel({ quote }: { quote: Quote }) {
  const session = useSession()
  const forward = useQuotes((s) => s.forward)
  const [open, setOpen] = React.useState(false)
  const [loc, setLoc] = React.useState(LOCATIONS[1].id)
  const [to, setTo] = React.useState<string | null>(null)
  const [note, setNote] = React.useState("")
  const location = LOCATIONS.find((l) => l.id === loc)!
  const person = location.people.find((p) => p.id === to) ?? null
  const history = [...(quote.forwards ?? [])].reverse()

  const send = () => {
    if (!person) return
    forward(quote.id, {
      to: person.id,
      toName: person.name,
      role: person.role,
      location: location.name,
      place: location.place,
      by: session?.name ?? "You",
      at: new Date().toISOString(),
      note: note.trim() || undefined,
    })
    toast.success(`Forwarded to ${person.name}`, { description: `${location.name}, ${location.place} · demo: no email sent` })
    setOpen(false)
    setTo(null)
    setNote("")
  }

  return (
    <div className="grid gap-3">
      {!open ? (
        <Button variant="outline" size="lg" onClick={() => setOpen(true)} data-help="forward-internally">
          <ForwardIcon className="size-4" /> Forward internally
        </Button>
      ) : (
        <Card className="grid gap-4 p-4 shadow-none">
          <div className="flex items-center justify-between">
            <p className="text-heading">Forward internally</p>
            <Button variant="ghost" size="icon" aria-label="Close" onClick={() => setOpen(false)}>
              <X className="size-4" />
            </Button>
          </div>

          <label className="grid gap-1.5">
            <span className="text-label">Location</span>
            <span className="relative">
              <MapPin className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <select
                value={loc}
                onChange={(e) => {
                  setLoc(e.target.value)
                  setTo(null)
                }}
                className="h-11 w-full appearance-none rounded-lg border bg-card pr-3 pl-9 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {LOCATIONS.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} · {l.place}
                  </option>
                ))}
              </select>
            </span>
          </label>

          <div className="grid gap-1.5">
            <span className="text-label">Send to</span>
            <ul className="grid gap-1.5" role="radiogroup" aria-label={`People at ${location.name}`}>
              {location.people.map((p) => {
                const on = to === p.id
                return (
                  <li key={p.id}>
                    <button
                      role="radio"
                      aria-checked={on}
                      onClick={() => setTo(p.id)}
                      className={cn("flex min-h-14 w-full items-center gap-3 rounded-xl border bg-card px-3 py-2 text-left transition outline-none focus-visible:ring-2 focus-visible:ring-ring", on ? "border-foreground ring-1 ring-foreground" : "hover:bg-muted/60")}
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-semibold">{initials(p.name)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{p.name}</span>
                        <span className="block truncate text-caption">{p.role}</span>
                      </span>
                      {on && <Check className="size-4" />}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>

          <label className="grid gap-1.5">
            <span className="text-label">Note (optional)</span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              placeholder="e.g. Customer is keen. Can you book the survey this week?"
              className="resize-none rounded-lg border bg-card p-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>

          <Button size="lg" disabled={!person} onClick={send}>
            <ForwardIcon className="size-4" /> {person ? `Forward to ${person.name.split(" ")[0]}` : "Choose who to send it to"}
          </Button>
          <p className="text-caption">They get the quote{has.design ? ", the 3D design" : ""} and the proposal, and can pick it up in {PRODUCT}.</p>
        </Card>
      )}

      {history.length > 0 && (
        <Card className="p-4 shadow-none">
          <p className="text-eyebrow">Forwarded</p>
          <ol className="mt-2 grid gap-3">
            {history.map((f, i) => (
              <li key={i} className="flex gap-3">
                <span className={cn("grid size-8 shrink-0 place-items-center rounded-full text-xs font-semibold", i === 0 ? "bg-foreground text-background" : "bg-muted")}>{initials(f.toName)}</span>
                <span className="min-w-0 text-sm">
                  <span className="font-medium">{f.toName}</span>
                  <span className="text-muted-foreground"> · {f.role}</span>
                  <span className="block text-caption">
                    {f.location}, {f.place} · from {f.by} · {when(f.at)}
                  </span>
                  {f.note && <span className="mt-1 block rounded-lg bg-muted/60 px-2.5 py-1.5 text-[13px]">{f.note}</span>}
                </span>
              </li>
            ))}
          </ol>
        </Card>
      )}
    </div>
  )
}
