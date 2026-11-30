import * as React from "react"
import { useParams } from "react-router"
import { Printer, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { AcceptBlock, ProposalDoc, SignedBlock } from "@/proposal/proposal-doc"
import { decodeProposal, fingerprint, useProposals, type Proposal } from "@/proposal/store"
import { LanguageToggle } from "@/components/settings-menu"

/**
 * /p/:token — what the customer opens. Public: no login. The proposal comes
 * from this browser's store if the dealer sent it from here (so viewing and
 * signing flow straight back to the pricer), otherwise from the link itself.
 */
export function ProposalPage() {
  const { token = "" } = useParams()
  const stored = useProposals((s) => Object.values(s.proposals).find((p) => p.token === token))
  const { markViewed, sign, decline, adopt } = useProposals.getState()
  const [fromLink, setFromLink] = React.useState<Proposal | null | undefined>(undefined)

  React.useEffect(() => {
    document.documentElement.classList.remove("dark")
    if (stored) return
    const d = new URLSearchParams(window.location.hash.slice(1)).get("d")
    if (!d) return setFromLink(null)
    decodeProposal(d).then((o) => {
      if (!o || o.token !== token) return setFromLink(null)
      const p: Proposal = { id: crypto.randomUUID(), token, quoteId: "link", version: o.version, status: "sent", sentAt: o.snapshot.issuedAt, snapshot: o.snapshot }
      adopt(p)
      setFromLink(p)
    })
  }, [token]) // eslint-disable-line react-hooks/exhaustive-deps

  const p = stored ?? fromLink ?? undefined
  React.useEffect(() => {
    if (p) markViewed(token)
  }, [!!p]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!p) {
    return (
      <div className="grid min-h-dvh place-items-center bg-background p-6 text-center">
        {fromLink === null ? (
          <div>
            <p className="text-title">This proposal link isn't complete</p>
            <p className="mt-2 text-muted-foreground">Ask your designer to send it again.</p>
          </div>
        ) : (
          <p className="text-muted-foreground">Opening your proposal…</p>
        )}
      </div>
    )
  }

  const s = p.snapshot
  return (
    <div className="min-h-dvh bg-background">
      {/* the homeowner picks their language */}
      <div className="fixed top-3 right-3 z-50 sm:top-4 sm:right-4">
        <LanguageToggle dark />
      </div>
      <ProposalDoc s={s}>
        {p.status === "signed" ? (
          <>
            <SignedBlock p={p} />
            <div className="flex justify-center print:hidden">
              <Button variant="outline" size="lg" onClick={() => window.print()}>
                <Printer /> Print or save a copy
              </Button>
            </div>
          </>
        ) : p.status === "declined" ? (
          <section className="rounded-2xl border bg-card p-6 text-center">
            <X className="mx-auto size-6 text-muted-foreground" />
            <p className="mt-2 text-heading">You've let us know this isn't right for now</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Thanks for telling us. {s.template.dealer.rep} will be in touch in case we can help with a different design.
            </p>
          </section>
        ) : (
          <AcceptBlock
            total={s.total}
            deposit={s.deposit}
            onSign={async (name, image) => {
              sign(token, { name, image, signedAt: new Date().toISOString(), fingerprint: await fingerprint(s) })
              window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" })
            }}
            onDecline={() => decline(token)}
          />
        )}
      </ProposalDoc>
    </div>
  )
}
