/**
 * DEV ONLY: creates two confirmed test accounts so the frontend can be tried
 * without going through the OTP email.
 *
 *   npm run seed:dev
 *
 * accounts (password for both: Test1234):
 *   alice@tbh.test  -> share link /u/alice
 *   bob@tbh.test    -> share link /u/bob
 *
 * running it again resets their passwords and settings. Refuses to run in production.
 */
import "../src/config.js"
import mongoose from "mongoose"
import { DB_URI, IS_PRODUCTION } from "../src/config.js"
import { UserModel } from "../src/DB/model/user.model.js"
import { hash } from "../src/pkg/security/hash.security.js"

if (IS_PRODUCTION) {
  console.error("seed-dev-users refuses to run with NODE_ENV=production")
  process.exit(1)
}

const PASSWORD = "Test1234"
const users = [
  { firstName: "alice", lastName: "tester", username: "alice", email: "alice@tbh.test", gender: 1, age: 25 },
  { firstName: "bob", lastName: "tester", username: "bob", email: "bob@tbh.test", gender: 0, age: 27 },
]

await mongoose.connect(DB_URI)
const password = await hash({ plainText: PASSWORD })

for (const user of users) {
  await UserModel.updateOne(
    { email: user.email },
    {
      $set: { ...user, password, provider: 0, allowAnonymousMessages: true, blockedUsers: [], blockedGuests: [] },
      $unset: { credentialsChangedAt: "" },
    },
    { upsert: true },
  )
  console.log(`ready: ${user.email} -> /u/${user.username}`)
}

await mongoose.disconnect()
