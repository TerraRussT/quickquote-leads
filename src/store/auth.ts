import { create } from "zustand"
import { persist } from "zustand/middleware"
import { users } from "@/data/users"

export type Session = { email: string; name: string; role: "admin" | "rep"; expiresAt: number }

const SESSION_HOURS = 12

function fromBase64(b64: string) {
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
}

/** PBKDF2-SHA256 in the browser (Web Crypto). Same settings as scripts/hash-password.mjs. */
async function hashPassword(password: string, salt: string, iterations: number) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"])
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: fromBase64(salt), iterations }, key, 256)
  return btoa(String.fromCharCode(...new Uint8Array(bits)))
}

/** Constant-time comparison so the check doesn't leak how close a guess was. */
function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

type AuthState = {
  session: Session | null
  signIn: (email: string, password: string) => Promise<boolean>
  signOut: () => void
}

export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      session: null,
      signIn: async (email, password) => {
        const user = users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase())
        // Hash even when the email is unknown, so both cases take the same time.
        const hash = await hashPassword(password, user?.salt ?? "AAAAAAAAAAAAAAAAAAAAAA==", user?.iterations ?? 210000)
        if (!user || !safeEqual(hash, user.hash)) return false
        set({ session: { email: user.email, name: user.name, role: user.role, expiresAt: Date.now() + SESSION_HOURS * 3600_000 } })
        return true
      },
      signOut: () => set({ session: null }),
    }),
    { name: "fs-pricer-auth", version: 1 },
  ),
)

/** The current session, or null if signed out or expired. */
export function useSession() {
  const session = useAuth((s) => s.session)
  return session && session.expiresAt > Date.now() ? session : null
}
