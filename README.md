<div align="center">

# TBH

**Honest messages, anonymous if you want.**

A full-stack anonymous messaging platform: share a personal link, receive messages from anyone, and stay in control of who can reach you.

![Node](https://img.shields.io/badge/Node.js-20%2B-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%209-47A248?logo=mongodb&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-6-DC382D?logo=redis&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=next.js&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white)
![License](https://img.shields.io/badge/license-ISC-blue)

</div>

---

## Table of contents

- [Overview](#overview)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [API reference](#api-reference)
- [Security](#security)
- [Project structure](#project-structure)
- [Scripts](#scripts)
- [Roadmap](#roadmap)
- [Author](#author)

## Overview

TBH lets people collect honest feedback. After signing up, every user gets a public link like `/u/nour_4821`. Anyone who opens it can send a message — **guests are always anonymous**, while logged-in users can choose to send anonymously or with their name. The receiver reads their inbox, and can delete, report, or block a sender **without ever learning who an anonymous sender is**.

The repository contains two apps:

| App | Location | Description |
|---|---|---|
| **API** | `backend/` | REST API built with Express 5, MongoDB and Redis |
| **Web** | [`frontend/`](frontend) | Next.js 15 (App Router) client with English / Arabic (RTL) support |

## Features

### Messaging
- **Public share link** — each user gets a unique, editable username and a link to share anywhere.
- **Anonymous or named** — logged-in users toggle between both; guests can message without an account.
- **True anonymity** — the server never returns sender information to the receiver of an anonymous message.
- **Inbox** — paginated, newest first, with full-text search over titles and content.
- **Sent messages** — a read-only history of everything you sent.
- **Message limits** — titles up to 100 and content up to 1000 characters, enforced in both the API and the database.

### Privacy & safety
- **Block by message** — block whoever sent a message without seeing who they are (works for registered users *and* guests).
- **Unblock all** with one click, and a blocked-count indicator that never reveals identities.
- **Disable anonymous messages** — accept only named messages if you prefer.
- **Report abusive messages** with an optional reason.
- **Content moderation** — anonymous messages are screened for links and inappropriate words (English & Arabic).
- **Guest IPs are never stored** — only a keyed HMAC hash, used for blocking and rate limiting.

### Authentication
- **Email + password sign-up** with a **6-digit OTP** sent by email (resend with countdown).
- **Google sign-in** (ID-token verification).
- **JWT access + refresh tokens** with automatic, multi-tab-safe refresh on the client.
- **Session control** — log out of this device or **all devices**; deleting an account revokes every token.
- **Account management** — update profile, change your public username, delete your account (received messages are removed, sent ones are anonymized).

### Abuse protection
- Redis-backed rate limiting on every route, with `429` + `Retry-After` headers.
- Login lockout after repeated failures, OTP brute-force protection, per-receiver send limits.
- See [Security](#security) for the full list.

### Internationalization
- Full **English and Arabic** UI with automatic **RTL** layout.
- API messages are translated based on the `Accept-Language` header.

## Tech stack

**Backend** — Node.js 20+, Express 5, Mongoose 9, Redis, Zod 4, JSON Web Tokens, bcrypt, Nodemailer, Helmet, CORS, `google-auth-library`

**Frontend** — Next.js 15, React 19, TypeScript, Tailwind CSS 4, `@react-oauth/google`

## Architecture

```
┌──────────────┐   HTTPS / JSON    ┌───────────────────────────┐
│  Next.js app │ ────────────────► │  Express 5 API  (:3000)   │
│   (:3001)    │ ◄──────────────── │  router → Zod → service   │
└──────────────┘                   └──────┬──────────────┬─────┘
                                          │              │
                                   ┌──────▼─────┐  ┌─────▼──────┐
                                   │  MongoDB   │  │   Redis    │
                                   │ users,     │  │ OTP, rate  │
                                   │ messages   │  │ limits,    │
                                   └────────────┘  │ token      │
                                                   │ denylist   │
                                                   └────────────┘
```

The API is organised in feature modules (`auth`, `user`, `message`), each with its own router, controller, service, validation schemas and translations.

## Getting started

### Prerequisites
- Node.js **20+**
- A running **MongoDB** instance
- A running **Redis** instance (the API refuses to start without both)
- *(optional)* A Gmail app password for sending OTP emails, and a Google OAuth web client ID for Google sign-in

### 1. Clone and install

```bash
git clone https://github.com/<your-username>/TBH.git
cd TBH
cd backend && npm install && cd ..
cd frontend && npm install && cd ..
```

### 2. Configure the API

```bash
cp backend/.env.example backend/.env.development   # then fill in the values
```

The env file is selected by `NODE_ENV` (`backend/.env.development` or `backend/.env.production`). See [Environment variables](#environment-variables).

### 3. Configure the frontend

```bash
cp frontend/.env.example frontend/.env.local
```

| Variable | Description |
|---|---|
| `NEXT_PUBLIC_API_URL` | URL of the API (default `http://localhost:3000`) |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Google OAuth web client ID (same as the API's `WEB_CLIENT_ID`). Leave empty to hide the Google button |

### 4. Run

```bash
# terminal 1 — API on :3000
cd backend
npm run dev

# terminal 2 — web app on :3001
cd frontend
npm run dev
```

Open <http://localhost:3001>.

### Try it without email setup

Seed two confirmed test accounts (development only — the script refuses to run in production):

```bash
cd backend
npm run seed:dev
```

| Email | Password | Share link |
|---|---|---|
| `alice@tbh.test` | `Test1234` | `/u/alice` |
| `bob@tbh.test` | `Test1234` | `/u/bob` |

### Production

```bash
cd backend && npm start                    # API, NODE_ENV=production
cd frontend && npm run build && npm start  # web app
```

When deploying behind a reverse proxy, set `TRUST_PROXY` (e.g. `1`) so rate limits and guest blocking see real client IPs, and set `CORS_ORIGINS` to your frontend origin(s).

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `PORT` | no (`3000`) | HTTP port |
| `APP_NAME` | yes | Sender name used in emails |
| `CORS_ORIGINS` | prod: yes | Comma-separated frontend origins allowed by CORS. Empty = `http://localhost:3001` in development, none in production (tools without an `Origin` header, like Postman, are always allowed) |
| `TRUST_PROXY` | when deployed | Number of proxies in front of the app (e.g. `1`) |
| `DB_URI` | yes | MongoDB connection string |
| `REDIS_URL` | yes | Redis connection string (OTP, signup sessions, rate limits, login lock, token denylist) |
| `ENC_ALGORITHM` | yes | Phone encryption cipher, e.g. `aes-256-cbc` |
| `IV_LENGTH` | yes | IV length in bytes (`16` for AES) |
| `ENC_KEY` | yes | Encryption key, 32 characters for AES-256. Changing it makes stored phones unreadable |
| `ACCESS_TOKEN_SIGNATURE` | yes | JWT secret for access tokens |
| `ACCESS_TOKEN_EXPIRY` | yes | Access token lifetime, in seconds |
| `REFRESH_TOKEN_SIGNATURE` | yes | JWT secret for refresh tokens (must differ from the access one) |
| `REFRESH_TOKEN_EXPIRY` | yes | Refresh token lifetime, in seconds |
| `IP_HASH_SECRET` | recommended | HMAC secret for guest IPs. Falls back to `ACCESS_TOKEN_SIGNATURE` |
| `MAILER_EMAIL` | yes | Gmail address that sends the OTP |
| `MAILER_PASSKEY` | yes | Gmail app password |
| `WEB_CLIENT_ID` | for Google login | Google OAuth web client ID (audience of the `idToken`) |

> Never commit `.env.development` or `.env.production` — both are git-ignored.

## API reference

Base URL: `http://localhost:3000/api`

- **Authentication:** `login` / `signup-with-google` set two `httpOnly`, `SameSite=Lax` cookies (`tbh_access`, `tbh_refresh`; `Secure` in production). Tokens are never in a response body and the `Authorization` header is not read. Browser clients must use `credentials: "include"` from an origin listed in `CORS_ORIGINS`.
- **Deployment:** the frontend and API must be on the same site (for example `app.example.com` and `api.example.com`).
- **Language:** `Accept-Language: en` or `ar`.
- **Success envelope:** `{ message, success, data }`.
- **Sessions:** the access and refresh token of one login share a session id. `POST /users/logout` ends it; `{ "allDevices": true }` ends every session; `POST /users/rotate-token` (uses the **refresh** cookie, once the access token has expired) sets a new pair and revokes the old one.

A ready-made **Postman collection** is included: import [`TBH app.postman_collection.json`](TBH%20app.postman_collection.json), set `baseUrl`, and run **login** — Postman keeps the cookies and sends them automatically.

### Auth — `/api/auth`

| Method | Path | Body |
|---|---|---|
| POST | `/register` | `userName` ("first last"), `email`, `password`, `confirmPassword`, `phone`, `age`, `gender` → emails an OTP |
| POST | `/confirm-otp` | `email`, `otp` → creates the account |
| POST | `/resend-otp` | `email` |
| POST | `/login` | `email`, `password` → sets the auth cookies |
| POST | `/forgot-password` | `email` → emails a reset code (same answer for unknown emails) |
| POST | `/reset-password` | `email`, `otp`, `password`, `confirmPassword` → new password, ends all sessions |
| POST | `/signup-with-google` | `idToken` → sets the auth cookies |
| POST | `/clear-session` | none → deletes the auth cookies |

### Users — `/api/users`

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/public/:username` | – | Public profile for the share page |
| GET | `/profile` | access | Own profile, phone decrypted |
| PATCH | `/` | access | Any of `userName`, `username`, `phone`, `age`, `gender`, `allowAnonymousMessages` |
| DELETE | `/` | access | Deletes the account and received messages; sent messages stay, anonymized. Body `{ password }`; Google accounts instead need a login from the last 5 minutes |
| DELETE | `/blocked` | access | Unblock everyone |
| POST | `/logout` | access | `{ allDevices?: boolean }` |
| POST | `/rotate-token` | refresh | New token pair |

### Messages — `/api/messages`

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/` | optional | `title`, `content`, `receiverId` **or** `receiverUsername`, `isAnonymous?` (guests are always anonymous) |
| GET | `/` | access | `type` 0 = all, 1 = sent, 2 = received; `page`, `limit` |
| GET | `/paginate-sort` | access | Inbox; `page`, `limit`, `search?` |
| GET | `/note-by-content` | access | `search`, `page`, `limit` |
| GET | `/:id` | access | Sender or receiver only |
| DELETE | `/:noteId` | access | Receiver only |
| POST / DELETE | `/:noteId/block-sender` | access | Block / unblock the sender without seeing who it is |
| POST | `/:noteId/report` | access | `{ reason? }`, receiver only |

List endpoints return `{ notes, total, page, pages }`.

### Errors

Every error has the shape `{ status: "fail" | "error", error, message }`:

| Code | Meaning |
|---|---|
| 400 | Validation failure / invalid id |
| 401 | Missing, invalid, expired or revoked token |
| 403 | Forbidden (blocked, anonymous not allowed, CORS) |
| 404 | Not found |
| 409 | Duplicate value / stale write |
| 413 | Request body too large (> 10 kb) |
| 429 | Rate limited (see `Retry-After` header) |
| 503 | Redis unavailable (auth routes) |

In production a `500` never exposes internal details.

## Security

| Area | What's in place |
|---|---|
| **Anonymity** | One serializer decides what each viewer may see; anonymous senders are never exposed to receivers. Block lists are never returned — only a count |
| **Passwords & PII** | bcrypt hashing; phone numbers encrypted with AES and only decrypted for their owner |
| **Tokens** | Short-lived access + refresh JWTs, per-session ids (`jti`), Redis denylist, log-out-everywhere, rotation, `httpOnly` cookies with an origin check |
| **Rate limiting** | 100 req/min/IP global · guests 5 msgs/10 min · users 20 msgs/10 min · 3 msgs/hour per sender→receiver · 5 sign-ups/OTP resends per hour · Google sign-up 20/15 min |
| **Brute force** | 5 failed logins per email + IP → 15-minute lock · 5 wrong OTP guesses invalidates the code |
| **Input** | Zod validation on every route, regex-escaped search, 10 kb body limit, length limits in Zod *and* Mongoose |
| **HTTP hardening** | Helmet headers, CORS allow-list, trusted-proxy aware IPs |
| **Privacy** | Guest IPs stored only as a keyed HMAC; secrets and tokens never logged; production errors are sanitized |
| **Availability** | Auth routes fail closed (503) if Redis is down; message routes fail open |

## Project structure

```
TBH/
├── backend/                 # Express API
│   ├── main.js              # App entry: middleware, routers, error handling
│   ├── src/
│   │   ├── config.js        # Env loading
│   │   ├── DB/              # Mongo connection + User / Message models
│   │   ├── cache/           # Redis connection
│   │   ├── modules/         # auth, user, message (router/controller/service/schema)
│   │   ├── lib/             # middlewares, utils, enums
│   │   └── pkg/             # errors, security (hash/encrypt/JWT), service wrappers
│   └── scripts/             # seed-dev-users, migrate-receiverId
├── frontend/                # Next.js 15 app
│   └── src/
│       ├── app/             # pages: landing, register, confirm-otp, login,
│       │                    #        u/[username], inbox, sent, messages/[id], settings
│       ├── components/      # Navbar, MessageCard, ShareLink, GoogleButton, ui kit
│       └── lib/             # API client, auth context, i18n (EN/AR), validation
├── TBH app.postman_collection.json
└── TICKETS.md               # Epic-by-epic development log
```

## Scripts

| Where | Command | Purpose |
|---|---|---|
| `backend/` | `npm run dev` | API in development mode with auto-reload |
| `backend/` | `npm start` | API in production mode |
| `backend/` | `npm run seed:dev` | Create `alice` / `bob` test accounts (dev only) |
| `backend/` | `npm run migrate:receiverId` | One-off migration for databases created before the `receiverId` rename |
| `frontend/` | `npm run dev` | Web app on port 3001 |
| `frontend/` | `npm run build` / `npm start` | Production build / server |
| `frontend/` | `npm run lint` | ESLint |

## Roadmap

- [x] Auth with OTP and Google sign-in
- [x] Anonymous / named messaging, share links
- [x] Field limits, search, pagination, moderation, reporting, blocking
- [x] Redis rate limiting and brute-force protection
- [x] Security hardening, session revocation, account deletion
- [x] Next.js frontend with EN/AR (RTL)
- [ ] Frontend redesign
- [ ] Automated test suite
- [ ] Admin view for reported messages
- [ ] Transactional email provider

Development history is tracked epic by epic in [TICKETS.md](TICKETS.md).

## Author

Built by **Nour Ahmed** as a back-end focused full-stack project.

---

<div align="center">
Screenshots will be added after the frontend redesign.
</div>
