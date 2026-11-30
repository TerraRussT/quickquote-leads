/**
 * USERS (proof of concept)
 * ------------------------
 * Passwords are never stored. Each user has a salted PBKDF2-SHA256 hash.
 * To add a user or change a password, run:
 *
 *   npm run hash-password -- "their password"
 *
 * and paste the printed salt, iterations and hash below.
 *
 * IMPORTANT: this list ships to the browser. It stops casual visitors,
 * not a determined one. Put real protection in front of the site
 * (Vercel Deployment Protection) before sharing the link.
 */
export type User = {
  email: string
  name: string
  role: "admin" | "rep"
  salt: string
  iterations: number
  hash: string
}

export const users: User[] = [
  {
    email: "russell.thomas@rpssoftware.co.uk",
    name: "Russell Thomas",
    role: "admin",
    salt: "bupCm0wJqz3ci9IEbPz6bw==",
    iterations: 210000,
    hash: "2rkswXkkSVS0SQo31cPyUgQn5OXke/ZvgZ4kdYIJ7Lk=",
  },
]
