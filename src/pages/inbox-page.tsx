import * as React from "react"
import { useNavigate } from "react-router"
import { Inbox, Mail, MailCheck, MailWarning, Trash2 } from "lucide-react"
import { AppHeader } from "@/components/pricer/app-header"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { useInbox, type InboxMessage } from "@/configurator/inbox"
import { cn } from "@/lib/utils"
import { DEMO_TOOLS, has } from "@/edition"
import { locale } from "@/i18n"

const status: Record<InboxMessage["emailStatus"], { label: string; Icon: typeof Mail }> = {
  sent: { label: "Also emailed", Icon: MailCheck },
  "not-configured": { label: "Email not set up yet", Icon: Mail },
  failed: { label: "Email failed to send", Icon: MailWarning },
  offline: { label: "Local preview, no email", Icon: Mail },
}

/** /inbox: the dealer side of the demo. Shows the exact email the dealer receives. */
export function InboxPage() {
  const messages = useInbox((s) => s.messages)
  const markRead = useInbox((s) => s.markRead)
  const remove = useInbox((s) => s.remove)
  const clear = useInbox((s) => s.clear)
  // demo tidy-up: a delete asks once before it removes anything
  const [arming, setArming] = React.useState<string | null>(null)
  React.useEffect(() => {
    if (!arming) return
    const t = setTimeout(() => setArming(null), 4000)
    return () => clearTimeout(t)
  }, [arming])
  const [selected, setSelected] = React.useState<string | null>(messages[0]?.id ?? null)
  const navigate = useNavigate()
  const msg = messages.find((m) => m.id === selected) ?? messages[0]

  React.useEffect(() => {
    if (msg && !msg.read) markRead(msg.id)
  }, [msg, markRead])

  // Links inside the email open the pricer in this tab.
  // (WebWright on its own: they open in the Design & Price site, in a new tab)
  const openLink = (href: string) => {
    const u = new URL(href)
    if (u.origin !== location.origin) return void window.open(href, "_blank", "noopener")
    navigate(u.pathname + u.hash)
  }

  return (
    <div className="flex h-dvh flex-col">
      <AppHeader />
      <main className="mx-auto grid min-h-0 w-full max-w-6xl flex-1 gap-6 px-4 py-8 md:px-8 lg:grid-cols-[320px_minmax(0,1fr)]">
        <section className="grid min-h-0 content-start gap-4">
          <div>
            <div className="flex h-7 items-center justify-between gap-3">
              <p className="text-eyebrow">Dealer</p>
              {DEMO_TOOLS && messages.length > 1 && (
                <button
                  onClick={() => (arming === "all" ? (clear(), setArming(null)) : setArming("all"))}
                  className={cn("flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-sm font-semibold transition-colors", arming === "all" ? "bg-destructive text-white" : "text-muted-foreground hover:bg-muted hover:text-foreground")}
                >
                  <Trash2 className="size-4" /> {arming === "all" ? "Yes, delete all" : "Delete all"}
                </button>
              )}
            </div>
            <h1 className="mt-0.5 text-title">Website enquiries</h1>
          </div>
          {messages.length === 0 ? (
            <Card className="grid justify-items-center gap-2 px-6 py-12 text-center">
              <Inbox className="size-6 text-muted-foreground" />
              <p className="text-heading">No enquiries yet</p>
              <p className="text-caption">Design a room on the demo website and send it. It will appear here.</p>
              <Button variant="outline" className="mt-2" onClick={() => navigate("/demo")}>
                Open the demo website
              </Button>
            </Card>
          ) : (
            <Card className="min-h-0 divide-y overflow-y-auto">
              {messages.map((m) => (
                <button
                  key={m.id}
                  onClick={() => setSelected(m.id)}
                  className={cn("grid w-full gap-0.5 px-4 py-3 text-left outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset", m.id === msg?.id && "bg-muted")}
                >
                  <span className="flex items-center gap-2">
                    {!m.read && <span className="size-2 rounded-full bg-season-magenta" aria-label="Unread" />}
                    <span className="truncate text-sm font-semibold">{m.from}</span>
                  </span>
                  <span className="truncate text-sm">{m.subject}</span>
                  <span className="text-caption">{new Date(m.receivedAt).toLocaleString(locale(), { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span>
                </button>
              ))}
            </Card>
          )}
        </section>
        {msg && (
          <section className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)] gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 text-caption">
                {React.createElement(status[msg.emailStatus].Icon, { className: "size-4" })}
                {status[msg.emailStatus].label}
              </span>
              <span className="flex flex-wrap items-center gap-2">
                {DEMO_TOOLS && (
                  <button
                    onMouseLeave={() => arming === msg.id && setArming(null)}
                    onClick={() => {
                      if (arming !== msg.id) return setArming(msg.id)
                      const i = messages.findIndex((m) => m.id === msg.id)
                      setSelected(messages[i + 1]?.id ?? messages[i - 1]?.id ?? null)
                      remove(msg.id)
                      setArming(null)
                    }}
                    title="Delete this enquiry"
                    className={cn("flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold transition-colors", arming === msg.id ? "bg-destructive text-white" : "text-muted-foreground hover:bg-muted hover:text-foreground")}
                  >
                    <Trash2 className="size-4" /> {arming === msg.id ? "Yes, delete it" : "Delete"}
                  </button>
                )}
                {msg.link && <Button onClick={() => openLink(msg.link!)}>{has.price ? "Open in Design & Price" : "Open as a quote"}</Button>}
              </span>
            </div>
            <iframe
              title={msg.subject}
              srcDoc={msg.html.replace("<html>", "<html><head><base target=\"_top\"></head>")}
              sandbox="allow-top-navigation-by-user-activation allow-popups"
              className="min-h-[640px] w-full rounded-2xl border bg-white"
            />
          </section>
        )}
      </main>
    </div>
  )
}
