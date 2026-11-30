import * as React from "react"
import { Link, Navigate, useParams } from "react-router"
import { ArrowLeft, Check, Copy, ExternalLink, FileSignature, Pencil, Send, Settings2 } from "lucide-react"
import { toast } from "sonner"
import { AppHeader } from "@/components/pricer/app-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { money } from "@/lib/format"
import { priceQuote } from "@/lib/pricing"
import { ProposalDoc } from "@/proposal/proposal-doc"
import { buildSnapshot, encodeProposal, proposalLink, statusLabel, useProposals, type Proposal } from "@/proposal/store"
import { useProposalTemplate } from "@/proposal/template"
import { ForwardPanel } from "@/proposal/forward-panel"
import { useQuote, useQuotes } from "@/store/quote"
import { cn } from "@/lib/utils"
import { locale } from "@/i18n"

const when = (iso?: string) => (iso ? new Date(iso).toLocaleString(locale(), { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "")

/**
 * /quote/:id/proposal — preview the customer's proposal, send it (demo: a
 * link), and watch it go Sent → Viewed → Signed.
 */
export function SendProposalPage() {
  const { id } = useParams()
  const quote = useQuote(id)
  const template = useProposalTemplate((s) => s.template)
  const all = useProposals((s) => s.proposals)
  const send = useProposals((s) => s.send)
  const update = useQuotes((s) => s.update)
  const versions = React.useMemo(() => Object.values(all).filter((p) => p.quoteId === id).sort((a, b) => b.version - a.version), [all, id])
  const latest = versions[0]
  const [link, setLink] = React.useState<string>("")

  React.useEffect(() => {
    if (!latest) return setLink("")
    encodeProposal(latest).then((d) => setLink(proposalLink(window.location.origin, latest, d)))
  }, [latest?.token]) // eslint-disable-line react-hooks/exhaustive-deps

  // re-read status when the customer tab signs (same browser, other tab)
  React.useEffect(() => {
    const on = (e: StorageEvent) => e.key === "fs-proposals" && useProposals.persist.rehydrate()
    window.addEventListener("storage", on)
    return () => window.removeEventListener("storage", on)
  }, [])

  if (!quote || !id) return <Navigate to="/" replace />
  const preview = latest?.snapshot ?? buildSnapshot(quote, template)
  const changedSince = latest && priceQuote(quote).total !== latest.snapshot.total

  const doSend = () => {
    const p = send(quote, template)
    update(id, { status: "quoted" })
    toast.success(latest ? `Version ${p.version} sent` : "Proposal sent", { description: "Demo: copy the link or open it as the customer." })
  }

  return (
    <div className="flex h-dvh flex-col">
      <AppHeader />
      <div className="grid min-h-0 flex-1 lg:grid-cols-[400px_minmax(0,1fr)]">
        <aside className="min-h-0 overflow-y-auto border-r px-5 py-6">
          <Link to={`/quote/${id}/review`} className="inline-flex h-11 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" /> Back to the quote
          </Link>
          <p className="mt-2 text-eyebrow">{quote.number}</p>
          <h1 className="mt-1 text-title">Proposal for {quote.customer.name || "this customer"}</h1>
          <p className="mt-1 text-sm text-muted-foreground tabular">{money(priceQuote(quote).total)} · {quote.customer.email || "no email on the quote"}</p>

          {latest && <Timeline p={latest} />}

          <div className="mt-6 grid gap-3">
            {!latest || latest.status === "declined" || changedSince ? (
              <Button size="lg" onClick={doSend}>
                <Send /> {latest ? `Send version ${latest.version + 1} to the customer` : "Send to customer"}
              </Button>
            ) : null}
            {changedSince && <p className="text-caption">The quote has changed since version {latest.version} was sent. Send a new version so the customer signs the right price.</p>}
            {latest && link && (
              <>
                <Button size={latest.status === "signed" || changedSince ? "default" : "lg"} variant={changedSince ? "outline" : "default"} asChild>
                  <a href={link} target="_blank" rel="noreferrer">
                    <ExternalLink /> Open as the customer
                  </a>
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    navigator.clipboard?.writeText(link)
                    toast("Link copied", { description: "Paste it into an email or text to the customer." })
                  }}
                >
                  <Copy className="size-4" /> Copy customer link
                </Button>
                <p className="text-caption">
                  Demo: the link carries the whole proposal, so it opens on any device. Viewing and signing show up here when the customer opens it on this browser.
                </p>
              </>
            )}
          </div>

          <div className="mt-3">
            <ForwardPanel quote={quote} />
          </div>

          <div className="mt-8 grid gap-2">
            <Button variant="ghost" className="justify-start" asChild>
              <Link to="/proposal-template"><Settings2 className="size-4" /> Edit proposal template</Link>
            </Button>
            <Button variant="ghost" className="justify-start" asChild>
              <Link to={`/quote/${id}/review`}><Pencil className="size-4" /> Change the quote</Link>
            </Button>
          </div>

          {versions.length > 1 && (
            <div className="mt-8">
              <p className="text-eyebrow">Versions</p>
              <ul className="mt-2 divide-y rounded-xl border">
                {versions.map((v) => (
                  <li key={v.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                    <span>Version {v.version} · <span className="tabular">{money(v.snapshot.total)}</span></span>
                    <Badge status={v.status}>{statusLabel[v.status]}</Badge>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
        <section className="min-h-0 overflow-y-auto bg-muted/40 p-4 lg:p-6" aria-label="What the customer will see">
          <p className="mb-3 text-eyebrow">{latest ? `What the customer sees · version ${latest.version}` : "Preview · not sent yet"}</p>
          <div className="overflow-hidden rounded-2xl border bg-background shadow-card">
            <ProposalDoc s={preview} />
          </div>
        </section>
      </div>
    </div>
  )
}

function Timeline({ p }: { p: Proposal }) {
  const steps = [
    { k: "sent", label: "Sent", at: p.sentAt, done: true },
    { k: "viewed", label: "Viewed", at: p.viewedAt, done: !!p.viewedAt || p.status === "signed" },
    { k: "signed", label: p.status === "declined" ? "Declined" : "Signed", at: p.signature?.signedAt ?? p.declinedAt, done: p.status === "signed" || p.status === "declined" },
  ]
  return (
    <Card className="mt-6 p-4 shadow-none">
      <div className="flex items-center justify-between">
        <span className="text-heading">Version {p.version}</span>
        <Badge status={p.status}>{statusLabel[p.status]}</Badge>
      </div>
      <ol className="mt-4 grid gap-3">
        {steps.map((s, i) => (
          <li key={s.k} className="flex items-start gap-3">
            <span className={cn("grid size-6 shrink-0 place-items-center rounded-full border text-xs", s.done ? "border-foreground bg-foreground text-background" : "bg-card text-muted-foreground")}>
              {s.done ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
            </span>
            <span className="text-sm">
              <span className={cn("font-medium", !s.done && "text-muted-foreground")}>{s.label}</span>
              {s.at && <span className="block text-caption">{when(s.at)}</span>}
            </span>
          </li>
        ))}
      </ol>
      {p.signature && (
        <div className="mt-4 rounded-xl border bg-card p-3">
          <p className="flex items-center gap-1.5 text-sm font-medium"><FileSignature className="size-4" /> Signed by {p.signature.name}</p>
          <img src={p.signature.image} alt={`Signature of ${p.signature.name}`} className="mt-2 h-14" />
          <p className="font-mono text-[11px] text-muted-foreground">{p.signature.fingerprint}</p>
        </div>
      )}
    </Card>
  )
}
