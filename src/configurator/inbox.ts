import { create } from "zustand"
import { persist } from "zustand/middleware"

/**
 * DEMO INBOX
 * Every enquiry sent from the website is also kept here, in this browser,
 * so the dealer side of the demo works with no email set up.
 */
export type InboxMessage = {
  id: string
  receivedAt: string
  from: string
  subject: string
  html: string
  link: string | null
  /** What happened to the real email. */
  emailStatus: "sent" | "not-configured" | "failed" | "offline"
  read: boolean
}

type InboxState = {
  messages: InboxMessage[]
  add: (m: InboxMessage) => void
  markRead: (id: string) => void
  clear: () => void
  remove: (id: string) => void
}

export const useInbox = create<InboxState>()(
  persist(
    (set) => ({
      messages: [],
      add: (m) => set((s) => ({ messages: [m, ...s.messages].slice(0, 50) })),
      markRead: (id) => set((s) => ({ messages: s.messages.map((m) => (m.id === id ? { ...m, read: true } : m)) })),
      clear: () => set({ messages: [] }),
      remove: (id) => set((s) => ({ messages: s.messages.filter((m) => m.id !== id) })),
    }),
    { name: "fs-demo-inbox" },
  ),
)
