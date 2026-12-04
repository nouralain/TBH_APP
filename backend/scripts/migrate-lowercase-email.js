/**
 * one-off: lowercases + trims stored emails.
 *   npm run migrate:emails              -> only reports what would change
 *   npm run migrate:emails -- --apply   -> writes the changes
 * two accounts that would end up with the same email are listed and left alone (decide by hand).
 */
import "../src/config.js"
import mongoose from "mongoose"
import { DB_URI } from "../src/config.js"
import { UserModel } from "../src/DB/model/user.model.js"
import { logger } from "../src/lib/utils/logger.js"

const apply = process.argv.includes("--apply")
await mongoose.connect(DB_URI)

const users = await UserModel.collection.find({}, { projection: { email: 1 } }).toArray()
const groups = Map.groupBy(users, (user) => user.email.trim().toLowerCase())
let changed = 0
const conflicts = []

for (const [email, group] of groups) {
  if (group.length > 1) { conflicts.push(group.map((user) => String(user._id))); continue }
  if (group[0].email === email) continue
  changed++
  if (apply) await UserModel.collection.updateOne({ _id: group[0]._id }, { $set: { email } })
}

process.stdout.write(`${apply ? "updated" : "would update"}: ${changed}, conflicting groups (user ids): ${JSON.stringify(conflicts)}\n`)
await mongoose.disconnect()
logger.debug("email migration finished")
