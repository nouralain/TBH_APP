# CLAUDE.md — TBH

Project context for Claude Code. Read this before changing anything. For user-facing docs see [README.md](README.md).

## What this is

**TBH** is an anonymous-messages app (NGL / Sarahah style). A user signs up, gets a public share link `/u/<username>`, and anyone (guest or logged-in) can send them a message — anonymous or with their name. Only the receiver can read/delete/report/block.

Monorepo, two apps, **no shared package**:

| Part | Path | Stack | Port |
|---|---|---|---|
| API | `backend/` (`main.js`, `src/`) | Node 20+, Express 5, Mongoose 9 (MongoDB), Redis 6 client, Zod 4, JWT, bcrypt, nodemailer, helmet, cors. ES modules (`"type": "module"`), **plain JavaScript** | 3000 |
| Frontend | `frontend/` | Next.js 15 (App Router) + React 19 + TypeScript + Tailwind 4, `@react-oauth/google` | 3001 |

`FE_Angular/` was the old frontend. It is deleted from disk but still tracked in git (unstaged deletions). Ignore it; don't restore it.

## Commands

```bash
# API (cd backend)
npm install
npm run dev            # NODE_ENV=development, node --watch
npm start              # NODE_ENV=production
npm run seed:dev       # dev-only: alice@tbh.test / bob@tbh.test, password Test1234 (refuses in production)
npm run migrate:receiverId   # one-off migration for old DBs (reciverId -> receiverId)

# Frontend (cd frontend)
npm install
npm run dev            # http://localhost:3001
npm run build && npm start
npm run lint
```

- API needs **MongoDB and Redis running** — startup fails without either.
- Env file is chosen by `NODE_ENV`: `backend/.env.development` / `backend/.env.production` (git-ignored; resolved from the cwd, so run npm scripts inside `backend/`). Template: `backend/.env.example`. Frontend uses `frontend/.env.local` (template `frontend/.env.example`: `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_GOOGLE_CLIENT_ID`).
- `.claude/launch.json` defines `api` (3000) and `frontend` (3001) launch configs.
- Tests: `npm test` in `backend/` (`node:test`, pure logic only: moderation, validation rules). Everything else is untested: verify by running the app / Postman (`TBH app.postman_collection.json`) and `npm run lint` + `npm run build` in `frontend/`.
- `.claude/skills/` (perf-audit, release, variant) were copied from a different portfolio project and **do not apply here**. Don't invoke them.

## Backend architecture (paths relative to `backend/`)

```
main.js                      app wiring: helmet → cors → json(10kb) → DB connect → global rate limit → routers → 404 → error handler → listen
src/config.js                loads .env.<NODE_ENV>, exports all env vars (IS_PRODUCTION, CORS_ORIGINS, TRUST_PROXY ...)
src/DB/                      connections.db.js, model/user.model.js, model/message.model.js
src/cache/redis.connection.js
src/modules/<auth|user|message>/
    router/  controller/  service/  schema/ (Zod)  translations*.js  index.js
src/lib/middlewares/         authentication (+optionalAuthentication), validation, rateLimit, error
src/lib/utils/               logger, translate (t/tc), rateLimiter (Lua INCR+EXPIRE), moderation, ipHash, escapeRegex, generateUsername, email/...
src/lib/enum/                gender, provider, tokenType, languages, subject
src/pkg/errors/              exception classes (BadRequest, Forbidden, TooManyRequests ...) + translations
src/pkg/security/            hash (bcrypt), encrypt/decrypt (AES phone), token (JWT)
src/pkg/services/            thin mongoose.services.js / redis.services.js wrappers
```

Layering per module: **router → validation(Zod) → controller → service → model**. Controllers are thin and call `successResponse`; services hold the business rules and throw exception classes. Use the `pkg/services` wrappers (`findOne`, `createOne`, `find` ...) like the existing services do.

### Routes (all under `/api`)
- `auth`: `POST /register`, `/confirm-otp`, `/resend-otp`, `/login`, `/signup-with-google`, `/forgot-password`, `/reset-password`
- `users`: `GET /public/:username` (no auth), `GET /profile`, `PATCH /`, `DELETE /`, `DELETE /blocked`, `POST /logout`, `POST /rotate-token` (refresh token)
- `messages`: `POST /` (optional auth), `GET /`, `GET /paginate-sort`, `GET /note-by-content`, `GET /:id`, `DELETE /:noteId`, `POST|DELETE /:noteId/block-sender`, `POST /:noteId/report`
- **Static message routes must be declared before `/:id`** (Express matches in order).
- Success: `{ message, success, data }`. Errors: `{ status: "fail"|"error", error, message }`; 500s in production never leak details.

### Data model
- **User**: `firstName`, `lastName` (lowercased; `userName` is a *virtual* "first last"), `email` (unique), `username` (unique+sparse share handle, auto-generated like `nour_4821`), `password` (bcrypt, only for SYSTEM provider), `phone` (AES-encrypted), `age`, `gender` (0 male / 1 female), `provider` (0 system / 1 Google), `allowAnonymousMessages`, `blockedUsers[]`, `blockedGuests[]` (IP HMACs), `credentialsChangedAt`.
- **Message**: `title` (≤100), `content` (≤1000), `senderId` (set whenever sender is logged in, even if anonymous), `receiverId`, `senderIpHash` (guests, `select:false`), `isAnonymous` (default true), `report{reason,reportedAt}`. Indexes on `{receiverId,createdAt}`, `{senderId,createdAt}`, `report.reportedAt`.
- Limits live in `MESSAGE_LIMITS` (message.model.js); the frontend mirrors them in `frontend/src/lib/types.ts` (`LIMITS`). Change both together.

## Invariants — do NOT break these

1. **Anonymity.** `formatMessage(message, viewerId)` in `message.service.js` is the *only* serializer for messages. A receiver must never get `senderId`/sender info on an anonymous message. Every new message read path must go through it.
2. **`blockedUsers` / `blockedGuests` never leave the server** (they'd reveal who sent anonymous messages). The User schema `toJSON`/`toObject` transforms strip them and expose only `blockedCount`. Blocking is done *by message id* so the receiver never learns the sender.
3. **Guest IPs are never stored raw** — only `hashIp()` (HMAC-SHA256 with `IP_HASH_SECRET`). Rate-limit keys use the same hash.
4. **Guests are always anonymous**; guest messages are the only ones with `senderIpHash`. Anonymous messages are filtered for links + bad words (`moderation.js`); named ones are not.
5. **Messages are immutable** — no edit/replace endpoints (decision B5). Only the receiver can delete/report/block.
6. **Never log secrets** (tokens, idTokens, OTPs, user docs, DB URI). Use `logger` (`debug/info` silent in production), never `console.*`.
7. **Phone** is encrypted at rest; decrypted only in `GET /users/profile`. `ENC_KEY` must be 32 chars; changing it breaks stored phones.
8. **Tokens**: access + refresh of one login share a `jti`. Logout puts the `jti` in a Redis denylist; `allDevices` sets `credentialsChangedAt`. `rotate-token` only works **after** the access token expired (409 otherwise), claims the refresh token atomically (`SET NX`, one use even in parallel) and revokes the old pair. Tokens carry `issuedAt` (ms, checked against `credentialsChangedAt`) and `authTime` (real login time, kept across rotation).
12. **Delete account needs proof**: password (SYSTEM) or a login at most 5 minutes old (Google). Failures are 403, never 401 (the frontend treats 401 as an expired session).
13. **Login failures look identical** (unknown email, wrong password, Google account): same 401, bcrypt always runs. Emails are stored trimmed + lowercase.
14. **One-time or limited things are decided atomically** (OTP attempts are counted before comparing).
9. **Auth routes fail closed** (503) when Redis is down (`requireRedis`, `failClosed`); message/global limits fail open.
10. **User-facing strings are bilingual (EN/AR).** Add both languages via the module's `translations*.js` and `t()` / `tc()` helpers; language comes from `Accept-Language`. Don't hard-code English.
11. Search input is regex-escaped (`escapeRegex`) and capped at 100 chars.
15. **Tokens only travel in `httpOnly` cookies** (`lib/utils/authCookies.js`): never in a response body, never readable by JS.

## Security / limits cheat-sheet
- Account rules live in `backend/src/lib/utils/accountRules.js` (password 8–64 chars / 72 bytes, common-password and reserved-username lists), mirrored in `frontend/src/lib/validation.ts`. Delete account: 5 tries / 15 min. Send limit counts only requests that pass validation.
- Global 100 req/min/IP · send message: guest 5/10 min (IP), user 20/10 min · per sender→receiver 3/hour · register & resend-OTP 5/hour/IP · Google sign-up 20/15 min/IP
- Password reset: code lives 10 min, 5 guesses, 1 email/min and 3/hour per address (silent); forgot 5/hour/IP, reset 20/15 min/IP. Responses never reveal whether an account exists; success sets `credentialsChangedAt`.
- Login: 5 failures per email+IP → locked 15 min. OTP: 6 digits, TTL 120 s, 5 wrong guesses → OTP deleted; max 3 resends.
- Body limit 10 kb (413). helmet on. CORS allow-list from `CORS_ORIGINS` (empty = `http://localhost:3001` in dev, none in prod; it is also the CSRF check for cookie auth; no-Origin tools like Postman always pass). Set `TRUST_PROXY` behind a proxy.
- Validation errors: Mongoose `CastError`/`ValidationError` → 400, `VersionError`/duplicate key → 409.

## Frontend architecture (`frontend/src`)

```
app/
  page.tsx                  landing (full width; EN/AR)
  (app)/                    route group = every other page; its layout.tsx adds the narrow column (not part of the URL)
    register, confirm-otp, login, forgot-password
    u/[username]/page.tsx   public "send a message" page (guest or logged in)
    inbox, sent, messages/[id]
    settings                profile, share link, privacy toggle, unblock-all, logout all devices, delete account
  layout.tsx                fonts (next/font) + pre-paint script for language AND theme
  not-found.tsx, globals.css  design tokens (light + [data-theme="dark"]), shadow-letter / airmail utilities
components/                 Navbar (lang + theme toggle), MessageCard, Paper (Postmark, Stamp, StampLabel), Pagination, ShareLink, GoogleButton, RequireAuth, Providers, ui.tsx (Button, Input, Card, Alert, Toggle ...)
lib/
  api.ts                    fetch client: cookie credentials, Accept-Language, ApiError, automatic token rotation (one refresh at a time, multi-tab aware)
  auth.tsx                  auth context (tokens are httpOnly cookies; localStorage only holds the `tbh.session` marker)
  theme.tsx                 light/dark ThemeProvider (`tbh.theme`; follows the OS until the user picks)
  i18n.tsx + dictionary.ts  EN/AR dictionaries, `t(key)`, `errorText(err)`, RTL switching (`tbh.lang`)
  types.ts, validation.ts (mirrors backend Zod rules), otp.ts (resend countdown), useMessages.ts, format.ts
```

Conventions:
- All pages are client components (`"use client"`), path alias `@/` → `src/`.
- Every visible string goes through `t("key")` and must exist in **both** `en` and `ar` in `dictionary.ts` (typed `DictionaryKey`). Use logical Tailwind properties / respect `dir="rtl"`.
- All HTTP goes through `api()` in `lib/api.ts`; never call `fetch` directly in pages. Types of API payloads live in `lib/types.ts`.
- Client validation in `lib/validation.ts` must mirror `src/lib/utils/generalValidation.js` — the backend remains the source of truth.
- **Design: "Paper & Post"** (Epic G, branch `epic-g-redesign`): ruled-paper background, ink navy + stamp red, messages as letters with stamps/postmarks; dark = "night desk". Fonts: Fraunces + Noto Naskh Arabic (`font-display`), Instrument Sans + IBM Plex Sans Arabic (`font-sans`). Use the color tokens (`bg-surface`, `text-muted`, `text-accent` ...), never raw hex, so both themes work. Italic is for Latin only: add `rtl:not-italic`. Button variants: `primary` (ink), `stamp` (the page's main call to action), `secondary`, `ghost`, `danger`. Avoid generic "AI" UI tropes (purple accents, gradient washes, numbered feature cards).

## Git / workflow
- Work is organised in epics (see [TICKETS.md](TICKETS.md)); each epic = branch `epic-<letter>-<name>` → PR into `main`. Epics A–E (backend), F (Next.js frontend) and G ("Paper & Post" redesign) are done and merged. Sent is read-only because messages are immutable (B5).
- Commit style: `feat: Epic X - short description`. Don't commit `.env.*`. Don't commit or push unless asked.
- Update TICKETS.md notes when finishing a ticket (the project keeps a "decisions" blockquote per epic).
- `todo.txt` is the original assignment brief (historical; parts like edit endpoints were intentionally dropped).

## Known gaps / ideas
- Not done from the Dec 2026 security audit: script-src CSP, register still says when an email exists, `postcss` advisory inside Next (needs Next 16).
- Few automated tests — highest-value additions: service tests for `formatMessage`, block/anonymity rules, and rate limits.
- Email is sent via Gmail SMTP (app password) — fine for dev, use a transactional provider in production.
- Moderation is a small static word list + link regex.
- Guest messages from before C6 can't be blocked; users created before B4 have no `username` until they set one.
