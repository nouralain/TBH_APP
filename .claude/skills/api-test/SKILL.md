---
name: api-test
description: Test one specific TBH API endpoint (or a few related ones) against a real local server, not the whole API. Use when the user says "test this API / endpoint / route", names one such as "test POST /api/messages" or "test login", or types /api-test. For testing everything, use api-smoke instead.
---

# Test one endpoint

The target is the argument, e.g. `/api-test POST /api/messages` or `/api-test report`.
If it is missing or matches more than one route, ask which one.

1. Read the route's whole path: router (middlewares, order), Zod schema, controller, service.
2. List the cases before writing code. Take those that apply:
   - success: status, response shape, and the change in the database
   - validation: missing, wrong type, over the limit (400)
   - auth: no cookie (401), another user's resource (403), unknown id (404)
   - business rules in the service (blocked, privacy toggle, conflicts)
   - invariants in CLAUDE.md: no sender info on anonymous messages, no password / phone / blocked lists in the response
   - rate limit, if the route has one

   Expected statuses come from the requirements and CLAUDE.md, not from whatever the code returns now.
3. Write `backend/scripts/tmp-api-test.js` using the harness:

   ```js
   import { withApi } from "./api-harness.js"

   await withApi(async ({ createUser, login, guest, is, check }) => {
     const bob = await createUser("b")
     const b = await login(bob)
     await is("profile without cookie", guest.req("GET", "/api/users/profile"), 401)
     const res = await is("profile", b.req("GET", "/api/users/profile"), 200)
     check("no password in response", !res.text.includes("password"))
   })
   ```

   The harness also gives `newClient()`, `redis` and `PASSWORD`. Create any other data through the API.
4. Run in `backend/` (needs local MongoDB, Redis and `.env.development`):
   `npx cross-env NODE_ENV=development node scripts/tmp-api-test.js`
5. For each FAIL, decide from the code whether the code or the expectation is wrong.
   Report it; don't change app code or loosen an expectation unless asked.
6. Delete `tmp-api-test.js`.
7. Report: each case and its result, bugs found, and what was not covered.
   If a case is worth keeping, offer to add it to `backend/scripts/smoke-api.js`.

Don't commit as part of this skill.
