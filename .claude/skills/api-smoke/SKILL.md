---
name: api-smoke
description: End-to-end check of the TBH API (auth, users, messages, cookies, sessions, frontend token refresh) against a real running server. Use before committing or opening a PR that touches backend/ or frontend/src/lib/api.ts, when asked to "test all the APIs", or when the user types /api-smoke.
---

# API smoke test

1. In `backend/`: `npm test`, then `npm run smoke` (about 2 minutes; allow a 6 minute timeout).
   Needs local MongoDB, Redis and `.env.development`. It starts its own server on port 3999.
2. In `frontend/`: `npm run lint` and `npm run build`.
3. For each FAIL, read the route and service before deciding whether the code or the expectation is wrong.
   Never change an expectation only to make it pass: say which one changed and why.
4. If a route was added or changed, add its checks to `backend/scripts/smoke-api.js` first.
5. Report passed / failed / server errors, and what was not covered:
   real browser UI, real OTP emails, successful Google sign-in, the Postman collection.

Don't commit as part of this skill.
