import { FileSignature, Globe, Inbox, LogOut } from "lucide-react"
import { Link, useNavigate } from "react-router"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { useAuth, useSession } from "@/store/auth"
import { useInbox } from "@/configurator/inbox"
import { has } from "@/edition"

export function UserMenu() {
  const session = useSession()
  const signOut = useAuth((s) => s.signOut)
  const navigate = useNavigate()
  const unread = useInbox((s) => s.messages.filter((m) => !m.read).length)
  if (!session) return null
  const initials = session.name.split(" ").map((p) => p[0]).slice(0, 2).join("")
  return (
    <div className="flex items-center gap-1">
      {has.webwright && (
        <Button asChild variant="ghost" size="icon" title="Website demo" aria-label="Website demo">
          <Link to="/demo">
            <Globe className="size-4.5" />
          </Link>
        </Button>
      )}
      {has.price && (
        <Button asChild variant="ghost" size="icon" title="Proposal template" aria-label="Proposal template">
          <Link to="/proposal-template">
            <FileSignature className="size-4.5" />
          </Link>
        </Button>
      )}
      {has.webwright && (
        <Button asChild variant="ghost" size="icon" title="Website enquiries" aria-label={`Website enquiries${unread ? `, ${unread} new` : ""}`} className="relative">
          <Link to="/inbox">
            <Inbox className="size-4.5" />
            {unread > 0 && <span className="absolute top-1.5 right-1.5 size-2.5 rounded-full bg-season-magenta ring-2 ring-card" />}
          </Link>
        </Button>
      )}
      <span title={`${session.name} · ${session.email}`} className="grid size-9 place-items-center rounded-full bg-foreground text-xs font-semibold text-background">
        {initials}
      </span>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Sign out"
        title="Sign out"
        onClick={() => {
          signOut()
          toast("Signed out")
          navigate("/login", { replace: true })
        }}
      >
        <LogOut className="size-4.5" />
      </Button>
    </div>
  )
}
