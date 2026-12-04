/**
 * DEV ONLY: shared setup for testing single endpoints (see .claude/skills/api-test).
 * Starts its own server on port 3998, and deletes the data it created afterwards.
 *
 *   await withApi(async ({ createUser, login, guest, is, check }) => { ... })
 *
 * needs MongoDB (local only, enforced) and Redis. Run from backend/ with NODE_ENV=development.
 */
import "../src/config.js"
import { spawn } from "node:child_process"
import mongoose from "mongoose"
import { createClient } from "redis"
import { DB_URI, REDIS_URL, IS_PRODUCTION } from "../src/config.js"
import { UserModel } from "../src/DB/model/user.model.js"
import { MessageModel } from "../src/DB/model/message.model.js"
import { hash } from "../src/pkg/security/hash.security.js"

const PORT = "3998"
const BASE = `http://localhost:${PORT}`
const ORIGIN = "http://localhost:3001"
const PASSWORD = "Test1234"

// each client has its own fake IP, so runs don't hit the per-IP rate limits
let ipCount = 0
const newIp = () => `10.${Date.now() % 200}.${++ipCount >> 8}.${ipCount % 256}`

class Client {
  jar = {}
  ip = newIp()
  async req(method, path, body, headers = {}) {
    const h = { Origin: ORIGIN, "X-Forwarded-For": this.ip, ...headers }
    if (body !== undefined) h["Content-Type"] = "application/json"
    // like a browser, the refresh cookie only goes to the rotate route
    const cookie = Object.entries(this.jar)
      .filter(([name]) => name !== "tbh_refresh" || path === "/api/users/rotate-token")
      .map(([name, value]) => `${name}=${value}`)
      .join("; ")
    if (cookie) h.Cookie = cookie
    const res = await fetch(BASE + path, {
      method,
      headers: h,
      body: body === undefined || typeof body === "string" ? body : JSON.stringify(body),
    })
    for (const line of res.headers.getSetCookie()) {
      const [name, value] = line.split(";")[0].split("=")
      if (value) this.jar[name] = value
      else delete this.jar[name]
    }
    const text = await res.text()
    let json
    try { json = JSON.parse(text) } catch {}
    return { status: res.status, text, data: json?.data }
  }
}

export async function withApi(tests) {
  if (IS_PRODUCTION || !/\/\/([^@/]*@)?(127\.0\.0\.1|localhost)[:/]/.test(DB_URI)) {
    throw new Error("API tests only run in development against a local MongoDB")
  }

  const run = "t" + Date.now().toString(36)
  let pass = 0
  let fail = 0
  let log = ""

  const check = (name, ok, info = "") => {
    ok ? pass++ : fail++
    console.log(ok ? "PASS" : "FAIL", name, ok ? "" : info)
  }
  const is = async (name, request, status) => {
    const res = await request
    check(`${name} -> ${status}`, res.status === status, `got ${res.status} ${res.text.slice(0, 200)}`)
    return res
  }
  const createUser = async (name) =>
    UserModel.create({
      firstName: "test",
      lastName: "user" + name,
      email: `${run}${name}@tbh.test`,
      username: run + name,
      password: await hash({ plainText: PASSWORD }),
      provider: 0,
    })
  /** returns a new client already logged in as `user` */
  const login = async (user) => {
    const client = new Client()
    const res = await client.req("POST", "/api/auth/login", { email: user.email, password: PASSWORD })
    if (res.status !== 200) throw new Error(`login failed: ${res.status} ${res.text}`)
    return client
  }

  await mongoose.connect(DB_URI)
  const redis = createClient({ url: REDIS_URL })
  await redis.connect()
  const server = spawn(process.execPath, ["main.js"], {
    env: { ...process.env, NODE_ENV: "development", PORT, TRUST_PROXY: "1" },
  })
  server.stdout.on("data", (d) => (log += d))
  server.stderr.on("data", (d) => (log += d))

  try {
    for (let i = 0; i < 240 && !log.includes("Server running"); i++) await new Promise((r) => setTimeout(r, 250))
    if (!log.includes("Server running")) throw new Error("server did not start:\n" + log)
    await tests({ createUser, login, guest: new Client(), newClient: () => new Client(), is, check, redis, PASSWORD })
  } catch (error) {
    fail++
    console.log("CRASH", error)
  } finally {
    const ids = (await UserModel.find({ email: new RegExp("^" + run) })).map((u) => u._id)
    await MessageModel.deleteMany({ $or: [{ receiverId: { $in: ids } }, { senderId: { $in: ids } }] })
    await UserModel.deleteMany({ _id: { $in: ids } })
    for (const key of await redis.keys(`*${run}*`)) await redis.del(key)

    const serverErrors = log.split("\n").filter((line) => line.includes("[error]"))
    console.log(`\n${pass} passed, ${fail} failed, ${serverErrors.length} server errors`)
    serverErrors.slice(0, 5).forEach((line) => console.log(line))
    process.exitCode = fail || serverErrors.length ? 1 : 0

    await mongoose.disconnect()
    await redis.quit()
    server.kill()
  }
}
