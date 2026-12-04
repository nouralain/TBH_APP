/**
 * DEV ONLY: end-to-end smoke test of the API. Starts its own server on port 3999,
 * runs every flow against it, then deletes the data it created.
 *
 *   npm run smoke        (takes ~2 min, one step waits for the access token to expire)
 *
 * needs MongoDB (local only, enforced) and Redis. Sends no emails: the OTP is written to Redis.
 * Node 22.7+ (it imports frontend/src/lib/api.ts to test the session logic).
 */
import "../src/config.js"
import { spawn } from "node:child_process"
import mongoose from "mongoose"
import { createClient } from "redis"
import { DB_URI, REDIS_URL, IS_PRODUCTION } from "../src/config.js"
import { UserModel } from "../src/DB/model/user.model.js"
import { MessageModel } from "../src/DB/model/message.model.js"
import { hash } from "../src/pkg/security/hash.security.js"
import { EmailSubject } from "../src/lib/enum/subject.enum.js"

if (IS_PRODUCTION || !/\/\/([^@/]*@)?(127\.0\.0\.1|localhost)[:/]/.test(DB_URI)) {
  console.error("smoke test only runs in development against a local MongoDB")
  process.exit(1)
}

const PORT = "3999"
const B = `http://localhost:${PORT}`
const ORIGIN = "http://localhost:3001"
const run = "e2e" + Date.now().toString(36)
const mail = (name) => `${run}${name}@tbh.test`
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const server = spawn(process.execPath, ["main.js"], {
  env: { ...process.env, NODE_ENV: "development", PORT, ACCESS_TOKEN_EXPIRY: "45", TRUST_PROXY: "1" },
})
let log = ""
server.stdout.on("data", (d) => (log += d))
server.stderr.on("data", (d) => (log += d))

// each client has its own fake IP, so one run doesn't hit the per-IP rate limits
let ipCount = 0
const newIp = () => `10.${Date.now() % 200}.${++ipCount >> 8}.${ipCount % 256}`

/** the bits of a browser cookie jar the API relies on */
const cookieHeader = (jar, path) =>
  Object.entries(jar)
    .filter(([name]) => name !== "tbh_refresh" || path === "/api/users/rotate-token")
    .map(([name, value]) => `${name}=${value}`)
    .join("; ")
const storeCookies = (jar, res) => {
  for (const line of res.headers.getSetCookie()) {
    const [name, value] = line.split(";")[0].split("=")
    if (value) jar[name] = value
    else delete jar[name]
  }
}

class Client {
  jar = {}
  ip = newIp()
  async req(method, path, body, headers = {}) {
    const h = { Origin: ORIGIN, "X-Forwarded-For": this.ip, ...headers }
    if (body !== undefined) h["Content-Type"] = "application/json"
    const cookie = cookieHeader(this.jar, path)
    if (cookie) h.Cookie = cookie
    const res = await fetch(B + path, {
      method,
      headers: h,
      body: body === undefined || typeof body === "string" ? body : JSON.stringify(body),
    })
    storeCookies(this.jar, res)
    const text = await res.text()
    let json
    try { json = JSON.parse(text) } catch {}
    return { status: res.status, text, data: json?.data }
  }
}

let pass = 0
let fail = 0
const check = (name, ok, info = "") => {
  ok ? pass++ : fail++
  console.log(ok ? "PASS" : "FAIL", name, ok ? "" : info)
}
const is = async (name, request, status) => {
  const res = await request
  check(`${name} -> ${status}`, res.status === status, `got ${res.status} ${res.text.slice(0, 200)}`)
  return res
}

await mongoose.connect(DB_URI)
const redis = createClient({ url: REDIS_URL })
await redis.connect()

try {
  for (let i = 0; i < 240 && !log.includes("Server running"); i++) await sleep(250)
  if (!log.includes("Server running")) throw new Error("server did not start:\n" + log)

  const password = await hash({ plainText: "Test1234" })
  const users = []
  for (const n of ["a", "b", "c", "d"]) {
    users.push(await UserModel.create({ firstName: "test", lastName: "user" + n, email: mail(n), username: run + n, password, provider: 0 }))
  }
  const [A, Bob, C, D] = users
  const a = new Client(), b = new Client(), c = new Client(), outsider = new Client(), guest = new Client()
  const login = (client, user, pw = "Test1234") => client.req("POST", "/api/auth/login", { email: user.email, password: pw })

  console.log("\n--- auth")
  const reg = { userName: "Test User", email: mail("r"), password: "Sup3r-Secret-pass", confirmPassword: "Sup3r-Secret-pass", phone: "01012345678", age: 22, gender: "male" }
  await is("register invalid body", guest.req("POST", "/api/auth/register", {}), 400)
  await is("register existing email", guest.req("POST", "/api/auth/register", { ...reg, email: A.email }), 409)
  await is("confirm-otp without signup session", guest.req("POST", "/api/auth/confirm-otp", { email: reg.email, otp: "123456" }), 400)
  await is("resend-otp without signup session", guest.req("POST", "/api/auth/resend-otp", { email: reg.email }), 400)
  await redis.set(`User::${reg.email}::Profile-data`, JSON.stringify({ userName: reg.userName, email: reg.email, password, age: 22, gender: 0 }), { EX: 300 })
  await redis.set(`User::${reg.email}::${EmailSubject.sentOtp}`, await hash({ plainText: "123456" }), { EX: 120 })
  await is("resend-otp while code still valid", guest.req("POST", "/api/auth/resend-otp", { email: reg.email }), 409)
  await is("confirm-otp wrong code", guest.req("POST", "/api/auth/confirm-otp", { email: reg.email, otp: "000000" }), 400)
  const confirmed = await is("confirm-otp right code", guest.req("POST", "/api/auth/confirm-otp", { email: reg.email, otp: "123456" }), 200)
  check("confirm-otp response has no password/phone", !/password|"phone"/.test(confirmed.text))
  await is("google sign-in with bad idToken", guest.req("POST", "/api/auth/signup-with-google", { idToken: "bad" }), 401)
  await is("login wrong password", login(new Client(), A, "Wrong-pass1"), 401)
  const loggedIn = await is("login", login(a, A), 200)
  check("login sets both cookies, no token in body", a.jar.tbh_access && a.jar.tbh_refresh && !/Token|eyJ/.test(loggedIn.text))
  await is("login b", login(b, Bob), 200)
  await is("login c", login(c, C), 200)
  const brute = new Client()
  let last
  for (let i = 0; i < 5; i++) last = await login(brute, D, "Wrong-pass1")
  check("5 bad logins -> locked 429", last.status === 429, last.status)

  console.log("\n--- users")
  await is("public profile", guest.req("GET", `/api/users/public/${Bob.username}`), 200)
  await is("public profile unknown", guest.req("GET", "/api/users/public/nobody_zzz"), 404)
  await is("profile without cookie", guest.req("GET", "/api/users/profile"), 401)
  await is("profile", a.req("GET", "/api/users/profile"), 200)
  await is("update profile", a.req("PATCH", "/api/users", { age: 30, phone: "01012345678" }), 200)
  const profile = await a.req("GET", "/api/users/profile")
  check("phone decrypted, age saved", profile.data.phone === "01012345678" && profile.data.age === 30)
  await is("update to taken username", a.req("PATCH", "/api/users", { username: Bob.username }), 409)
  await is("update empty body", a.req("PATCH", "/api/users", {}), 400)

  console.log("\n--- messages")
  const send = (client, to, extra = {}) =>
    client.req("POST", "/api/messages", { title: "hello", content: "a kind message", receiverUsername: to.username, ...extra })
  await is("guest send", send(guest, Bob), 201)
  await is("logged-in anonymous send", send(a, Bob), 201)
  await is("logged-in named send", send(c, Bob, { isAnonymous: false }), 201)
  await is("guest send with link", send(new Client(), Bob, { content: "see http://x.com" }), 400)
  await is("send missing receiver", a.req("POST", "/api/messages", { title: "t", content: "c" }), 400)
  const badCookie = new Client()
  badCookie.jar.tbh_access = "garbage"
  await is("bad cookie is not treated as guest", send(badCookie, Bob), 401)
  await is("guest list messages", guest.req("GET", "/api/messages"), 401)
  const list = await is("receiver list", b.req("GET", "/api/messages?type=2"), 200)
  const notes = list.data.notes
  check("3 received", notes.length === 3)
  check("anonymous messages hide sender", notes.filter((n) => n.isAnonymous).every((n) => n.sender === null) && !list.text.includes(String(A._id)) && !/senderId|senderIpHash/.test(list.text))
  check("named message shows sender", notes.some((n) => !n.isAnonymous && n.sender))
  await is("sent list", a.req("GET", "/api/messages?type=1"), 200)
  await is("paginate-sort", b.req("GET", "/api/messages/paginate-sort?page=1&limit=2&search=hello"), 200)
  await is("note-by-content", b.req("GET", "/api/messages/note-by-content?search=kind"), 200)
  const docs = await MessageModel.find({ receiverId: Bob._id })
  const fromA = docs.find((m) => String(m.senderId) === String(A._id))
  const fromGuest = docs.find((m) => !m.senderId)
  const fromC = docs.find((m) => String(m.senderId) === String(C._id))
  await is("get one", b.req("GET", `/api/messages/${fromA._id}`), 200)
  await is("get one logged out", outsider.req("GET", `/api/messages/${fromA._id}`), 401)
  await is("get one by non-participant", c.req("GET", `/api/messages/${fromA._id}`), 403)
  await is("report", b.req("POST", `/api/messages/${fromA._id}/report`, { reason: "spam" }), 200)
  await is("block sender", b.req("POST", `/api/messages/${fromA._id}/block-sender`), 200)
  await is("blocked user cannot send", send(a, Bob), 403)
  await is("unblock sender", b.req("DELETE", `/api/messages/${fromA._id}/block-sender`), 200)
  await is("unblocked user can send", send(a, Bob), 201)
  await is("block guest", b.req("POST", `/api/messages/${fromGuest._id}/block-sender`), 200)
  await is("blocked guest cannot send", send(guest, Bob), 403)
  await is("unblock all", b.req("DELETE", "/api/users/blocked"), 200)
  await is("delete by non-receiver", a.req("DELETE", `/api/messages/${fromC._id}`), 403)
  await is("delete by receiver", b.req("DELETE", `/api/messages/${fromC._id}`), 200)

  console.log("\n--- security / sessions")
  await is("foreign origin", b.req("PATCH", "/api/users", { age: 31 }, { Origin: "https://evil.example" }), 403)
  await is("null origin", b.req("PATCH", "/api/users", { age: 31 }, { Origin: "null" }), 403)
  await is("invalid JSON", b.req("PATCH", "/api/users", "{bad"), 400)
  await is("unknown route", b.req("GET", "/api/nope"), 404)
  const session = new Client()
  await login(session, C)
  const stolen = { ...session.jar }
  await is("logout", session.req("POST", "/api/users/logout", {}), 200)
  check("logout clears cookies", !session.jar.tbh_access && !session.jar.tbh_refresh)
  session.jar = { ...stolen }
  await is("replay after logout", session.req("GET", "/api/users/profile"), 401)
  await is("other session still works", c.req("GET", "/api/users/profile"), 200)
  const older = { ...c.jar }
  await is("logout all devices", c.req("POST", "/api/users/logout", { allDevices: true }), 200)
  c.jar = older
  await is("rotate after logout all", c.req("POST", "/api/users/rotate-token"), 401)
  const rotating = new Client()
  await login(rotating, A)
  await is("rotate while valid", rotating.req("POST", "/api/users/rotate-token"), 409)

  console.log("\n--- frontend api.ts (simulated browser)")
  const store = {}
  globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = v), removeItem: (k) => delete store[k] }
  globalThis.window = { addEventListener() {} }
  const browser = new Client()
  const calls = []
  const realFetch = fetch
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(input)
    if (url.port === PORT) return realFetch(input, init)
    // a call made by api.ts: send it to the test server, keeping cookies only with credentials "include"
    calls.push(url.pathname)
    const headers = { ...init.headers, Origin: ORIGIN, "X-Forwarded-For": browser.ip }
    const include = init.credentials === "include"
    const cookie = include && cookieHeader(browser.jar, url.pathname)
    if (cookie) headers.Cookie = cookie
    const res = await realFetch(B + url.pathname + url.search, { ...init, headers })
    if (include) storeCookies(browser.jar, res)
    return res
  }
  const web = await import("../../frontend/src/lib/api.ts")
  await web.api("/api/auth/login", { method: "POST", auth: false, body: { email: A.email, password: "Test1234" } })
  web.startSession()
  check("login then profile", (await web.api("/api/users/profile")).data.email === A.email)
  const before = browser.jar.tbh_access
  console.log("(waiting for the access token to expire)")
  await sleep(47_000)
  calls.length = 0
  await Promise.all([web.api("/api/users/profile"), web.api("/api/messages")])
  check("expired token refreshed transparently", browser.jar.tbh_access !== before)
  check("only one rotation for parallel requests", calls.filter((p) => p.endsWith("rotate-token")).length === 1, calls)
  await realFetch(`${B}/api/users/logout`, { method: "POST", headers: { Origin: ORIGIN, "Content-Type": "application/json", Cookie: `tbh_access=${browser.jar.tbh_access}` }, body: "{}" })
  const error = await web.api("/api/users/profile").catch((e) => e)
  check("revoked session signs out and clears cookies", error.status === 401 && !web.hasSession() && !browser.jar.tbh_access)
  globalThis.fetch = realFetch

  console.log("\n--- password reset")
  const owner = new Client()
  await login(owner, D)
  const forgetful = new Client()
  const newPassword = "N3w-Secret-pass"
  const reset = (otp) => forgetful.req("POST", "/api/auth/reset-password", { email: D.email, otp, password: newPassword, confirmPassword: newPassword })
  // only an unknown address here: a real account would be sent a real email
  await is("forgot-password unknown email", forgetful.req("POST", "/api/auth/forgot-password", { email: mail("nobody") }), 200)
  await is("reset without a code", reset("123456"), 400)
  await redis.set(`User::${D.email}::${EmailSubject.resetPassword}`, await hash({ plainText: "654321" }), { EX: 600 })
  await is("reset wrong code", reset("000000"), 400)
  await is("reset right code", reset("654321"), 200)
  await is("reset code works once", reset("654321"), 400)
  await is("old session revoked by reset", owner.req("GET", "/api/users/profile"), 401)
  await is("old password rejected", login(new Client(), D), 401)
  await is("new password works", login(new Client(), D, newPassword), 200)

  console.log("\n--- delete account")
  const leaving = new Client()
  await login(leaving, Bob)
  await is("delete without password", leaving.req("DELETE", "/api/users", {}), 403)
  await is("delete wrong password", leaving.req("DELETE", "/api/users", { password: "Wrong-pass1" }), 403)
  await is("delete account", leaving.req("DELETE", "/api/users", { password: "Test1234" }), 200)
  check("delete clears cookies", !leaving.jar.tbh_access)
  check("user and received messages gone", !(await UserModel.findById(Bob._id)) && !(await MessageModel.countDocuments({ receiverId: Bob._id })))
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
