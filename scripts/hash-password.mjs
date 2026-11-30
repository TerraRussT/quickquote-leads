// Usage: npm run hash-password -- "the password"
// Prints the salt, iterations and hash to paste into src/data/users.ts
import { pbkdf2Sync, randomBytes } from "node:crypto"

const password = process.argv[2]
if (!password) {
  console.error('Usage: npm run hash-password -- "the password"')
  process.exit(1)
}
const iterations = 210000
const salt = randomBytes(16).toString("base64")
const hash = pbkdf2Sync(password, Buffer.from(salt, "base64"), iterations, 32, "sha256").toString("base64")
console.log(JSON.stringify({ salt, iterations, hash }, null, 2))
