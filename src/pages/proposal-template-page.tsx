import * as React from "react"
import { Link } from "react-router"
import { ArrowDown, ArrowLeft, ArrowUp, Eye, EyeOff, Lock, Plus, RotateCcw, Save, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { AppHeader } from "@/components/pricer/app-header"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Field } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { ProposalDoc } from "@/proposal/proposal-doc"
import { buildSnapshot } from "@/proposal/store"
import { defaultTemplate, LOCKED, SECTION_LABELS, uid, useProposalTemplate, type Point, type ProposalTemplate, type Testimonial } from "@/proposal/template"
import { useQuotes } from "@/store/quote"
import { cn } from "@/lib/utils"

const area = "w-full rounded-lg border border-input bg-card px-4 py-3 text-base outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring"

/**
 * /proposal-template — the dealer sets up their proposal once: details, the
 * welcome letter, which sections appear and in what order, testimonials,
 * guarantees, terms. Live preview alongside, using a real quote.
 */
export function ProposalTemplatePage() {
  const saved = useProposalTemplate((s) => s.template)
  const save = useProposalTemplate((s) => s.save)
  const [t, setT] = React.useState<ProposalTemplate>(() => JSON.parse(JSON.stringify(saved)))
  const [dirty, setDirty] = React.useState(false)
  const quotes = useQuotes((s) => s.quotes)
  const sample = React.useMemo(() => Object.values(quotes).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0], [quotes])
  const deferred = React.useDeferredValue(t)
  const preview = React.useMemo(() => (sample ? buildSnapshot(sample, deferred) : null), [sample, deferred])

  const set = (patch: Partial<ProposalTemplate>) => {
    setT((x) => ({ ...x, ...patch }))
    setDirty(true)
  }
  const move = (i: number, dir: -1 | 1) => {
    const s = [...t.sections]
    const j = i + dir
    if (j < 0 || j >= s.length) return
    ;[s[i], s[j]] = [s[j], s[i]]
    set({ sections: s })
  }

  return (
    <div className="flex h-dvh flex-col">
      <AppHeader>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            onClick={() => {
              if (confirmReset()) {
                setT(defaultTemplate())
                setDirty(true)
              }
            }}
          >
            <RotateCcw className="size-4" /> Reset to example
          </Button>
          <Button
            disabled={!dirty}
            onClick={() => {
              save(t)
              setDirty(false)
              toast.success("Proposal template saved", { description: "New proposals use it. Proposals already sent don't change." })
            }}
          >
            <Save className="size-4" /> {dirty ? "Save template" : "Saved"}
          </Button>
        </div>
      </AppHeader>
      <div className="grid min-h-0 flex-1 lg:grid-cols-[440px_minmax(0,1fr)]">
        <aside className="min-h-0 overflow-y-auto border-r px-5 py-6">
          <Link to="/" className="inline-flex h-11 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" /> Quotes
          </Link>
          <p className="mt-2 text-eyebrow">Proposal template</p>
          <h1 className="mt-1 text-title">Set up your proposal</h1>
          <p className="mt-1 text-sm text-muted-foreground">Every proposal you send uses this. The room, spec and price fill in from each quote.</p>

          <div className="mt-6 grid gap-8">
            <Group title="Your details">
              <Field label="Company" htmlFor="d-name"><Input id="d-name" value={t.dealer.name} onChange={(e) => set({ dealer: { ...t.dealer, name: e.target.value } })} /></Field>
              <Field label="Tagline" htmlFor="d-tag"><Input id="d-tag" value={t.dealer.tagline} onChange={(e) => set({ dealer: { ...t.dealer, tagline: e.target.value } })} /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Designer" htmlFor="d-rep"><Input id="d-rep" value={t.dealer.rep} onChange={(e) => set({ dealer: { ...t.dealer, rep: e.target.value } })} /></Field>
                <Field label="Phone" htmlFor="d-ph"><Input id="d-ph" value={t.dealer.phone} onChange={(e) => set({ dealer: { ...t.dealer, phone: e.target.value } })} /></Field>
              </div>
              <Field label="Email" htmlFor="d-em"><Input id="d-em" value={t.dealer.email} onChange={(e) => set({ dealer: { ...t.dealer, email: e.target.value } })} /></Field>
            </Group>

            <Group title="Sections" hint="Choose what appears and in what order. Your sunroom and Your investment are always shown.">
              <ol className="divide-y rounded-xl border bg-card">
                {t.sections.map((s, i) => {
                  const locked = LOCKED.includes(s.key)
                  return (
                    <li key={s.key} className={cn("flex items-center gap-1 py-1 pr-1 pl-3", !s.visible && !locked && "text-muted-foreground")}>
                      <span className="flex-1 text-sm font-medium">{SECTION_LABELS[s.key]}</span>
                      <Button variant="ghost" size="icon" aria-label={`Move ${SECTION_LABELS[s.key]} up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="size-4" /></Button>
                      <Button variant="ghost" size="icon" aria-label={`Move ${SECTION_LABELS[s.key]} down`} disabled={i === t.sections.length - 1} onClick={() => move(i, 1)}><ArrowDown className="size-4" /></Button>
                      {locked ? (
                        <span className="grid size-11 place-items-center text-muted-foreground" title="Always shown"><Lock className="size-4" /></span>
                      ) : (
                        <Button variant="ghost" size="icon" aria-label={s.visible ? `Hide ${SECTION_LABELS[s.key]}` : `Show ${SECTION_LABELS[s.key]}`} aria-pressed={s.visible}
                          onClick={() => set({ sections: t.sections.map((x) => (x.key === s.key ? { ...x, visible: !x.visible } : x)) })}>
                          {s.visible ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                        </Button>
                      )}
                    </li>
                  )
                })}
              </ol>
            </Group>

            <Group title="Welcome letter">
              <textarea rows={5} className={area} value={t.intro} onChange={(e) => set({ intro: e.target.value })} aria-label="Welcome letter" />
            </Group>

            <Group title="Testimonials">
              <Field label="Review line" htmlFor="rv" hint="Shown with five stars, e.g. Rated 4.9 out of 5 from 312 reviews">
                <Input id="rv" value={t.reviewLine} onChange={(e) => set({ reviewLine: e.target.value })} />
              </Field>
              {t.testimonials.map((r, i) => (
                <Card key={r.id} className="grid gap-2 p-3 shadow-none">
                  <textarea rows={3} className={area} value={r.quote} aria-label={`Testimonial ${i + 1}`} onChange={(e) => set({ testimonials: edit(t.testimonials, r.id, { quote: e.target.value }) })} />
                  <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
                    <Input value={r.name} aria-label="Name" placeholder="Name" onChange={(e) => set({ testimonials: edit(t.testimonials, r.id, { name: e.target.value }) })} />
                    <Input value={r.place} aria-label="Town" placeholder="Town" onChange={(e) => set({ testimonials: edit(t.testimonials, r.id, { place: e.target.value }) })} />
                    <Button variant="ghost" size="icon" aria-label="Remove testimonial" onClick={() => set({ testimonials: t.testimonials.filter((x) => x.id !== r.id) })}><Trash2 className="size-4" /></Button>
                  </div>
                </Card>
              ))}
              <Button variant="outline" onClick={() => set({ testimonials: [...t.testimonials, { id: uid(), quote: "", name: "", place: "" } as Testimonial] })}><Plus className="size-4" /> Add testimonial</Button>
            </Group>

            <PointsEditor title="Why choose us" items={t.why} onChange={(why) => set({ why })} />
            <PointsEditor title="Our guarantees" items={t.guarantees} onChange={(guarantees) => set({ guarantees })} />
            <PointsEditor title="What happens next" items={t.steps} onChange={(steps) => set({ steps })} />

            <Group title="About us">
              <textarea rows={4} className={area} value={t.about} onChange={(e) => set({ about: e.target.value })} aria-label="About us" />
            </Group>

            <Group title="Terms and payment">
              <textarea rows={8} className={area} value={t.terms} onChange={(e) => set({ terms: e.target.value })} aria-label="Terms and conditions" />
              <div className="grid grid-cols-2 gap-3">
                <Field label="Deposit (%)" htmlFor="dep"><Input id="dep" type="number" min={0} max={100} value={t.depositPct} onChange={(e) => set({ depositPct: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })} /></Field>
                <Field label="Valid for (days)" htmlFor="val"><Input id="val" type="number" min={1} value={t.validDays} onChange={(e) => set({ validDays: Math.max(1, Number(e.target.value) || 30) })} /></Field>
              </div>
            </Group>
          </div>
        </aside>
        <section className="min-h-0 overflow-y-auto bg-muted/40 p-4 max-lg:hidden lg:p-6" aria-label="Preview">
          <p className="mb-3 text-eyebrow">Preview · {sample ? `using ${sample.customer.name || sample.number}` : "no quotes yet"}</p>
          {preview && (
            <div className="overflow-hidden rounded-2xl border bg-background shadow-card">
              <ProposalDoc s={preview} />
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

function confirmReset() {
  return window.confirm("Replace your template with the example content? Your saved template stays until you press Save.")
}

function edit<T extends { id: string }>(list: T[], id: string, patch: Partial<T>): T[] {
  return list.map((x) => (x.id === id ? { ...x, ...patch } : x))
}

function Group({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid min-w-0 gap-3">
      <legend className="mb-1 text-heading">{title}</legend>
      {hint && <p className="-mt-1 text-caption">{hint}</p>}
      {children}
    </fieldset>
  )
}

function PointsEditor({ title, items, onChange }: { title: string; items: Point[]; onChange: (p: Point[]) => void }) {
  return (
    <Group title={title}>
      {items.map((p, i) => (
        <Card key={p.id} className="grid gap-2 p-3 shadow-none">
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <Input value={p.title} aria-label={`${title} ${i + 1} title`} placeholder="Title" onChange={(e) => onChange(edit(items, p.id, { title: e.target.value }))} />
            <Button variant="ghost" size="icon" aria-label="Remove" onClick={() => onChange(items.filter((x) => x.id !== p.id))}><Trash2 className="size-4" /></Button>
          </div>
          <textarea rows={2} className={area} value={p.text} aria-label={`${title} ${i + 1} text`} onChange={(e) => onChange(edit(items, p.id, { text: e.target.value }))} />
        </Card>
      ))}
      <Button variant="outline" onClick={() => onChange([...items, { id: uid(), title: "", text: "" }])}><Plus className="size-4" /> Add</Button>
    </Group>
  )
}
