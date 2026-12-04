---
name: perf-audit
description: Measure the portfolio's performance - repeated Lighthouse runs on desktop and mobile with medians and budgets, plus headless browser checks (no JavaScript, reduced motion, 375/768/1280px). Use when the user asks to audit, measure or compare performance, shares a Lighthouse result, or types /perf-audit. Also use before and after any change meant to improve speed.
argument-hint: "[url | before | after]"
---

# Performance audit

Argument: $ARGUMENTS

This skill measures. Don't change site code as part of it: report what you find, and ask before fixing anything.

## 1. Choose what to test

- A URL argument (the live site is `site.url` in `src/data/site.ts`, or a Vercel preview): skip step 3. First check it returns 200 and its HTML contains `site.title`.
- No URL: test a local production build. Never audit `npm run dev`.
- To compare before and after a change, audit both the same way (same machine, same kind of target), using `--label before` and `--label after`. If the change is already made, measure the base branch first: switch only with a clean `git status`, rebuild, and switch back afterwards. Local and live results can't be compared with each other.

## 2. Install the tools

Install them in a folder in the scratchpad, never in the project. `<tools>` is that folder.

```bash
mkdir -p "<tools>" && cd "<tools>" && { [ -f package.json ] || echo '{}' > package.json; } && npm install lighthouse@12 puppeteer-core --no-audit --no-fund
```

Use this instead of `npx lighthouse`, which has failed here with `npm error Lock compromised`. Chrome must be installed; set `CHROME_PATH` if it isn't in the usual Windows folder.

## 3. Start the production server (local only)

1. Check that port 3100 is free, in PowerShell: `Get-NetTCPConnection -LocalPort 3100 -State Listen -ErrorAction SilentlyContinue`. If something is listening, find out what it is before going on. A server left over from an earlier build serves broken files (500 errors) and makes every result wrong.
2. `npm run build`.
3. In a background command: `node node_modules/next/dist/bin/next start -p 3100`. Start it with `node`, not `npx`: stopping an `npx` task has left the server running.
4. Wait for it: `curl -s --retry 10 --retry-connrefused --retry-delay 2 -o /dev/null -w "%{http_code}" http://localhost:3100`. Also confirm the background command is still running.

Rebuild means restart: stop the server before building again.

## 4. Run both checks

From the project root, one after the other (running them together distorts the timings). Add `--url <url>` for a deployed site. `<out>` is a scratchpad folder.

```bash
node .claude/skills/perf-audit/scripts/audit.mjs --tools "<tools>" --out "<out>" --label before
node .claude/skills/perf-audit/scripts/browser-check.mjs --tools "<tools>" --out "<out>"
```

- The audit takes a few minutes: set a 10 minute timeout. `--runs 5` helps when scores jump around.
- Exit code 1 means a budget or check failed. That is a result to report, not a broken script. Exit code 2 means wrong arguments or missing tools.
- Budgets, using medians, on desktop and mobile: score at least 90, LCP under 2500 ms, TBT under 200 ms, CLS under 0.1. They live at the top of `audit.mjs`. Change them only if the user asks.
- The browser check depends on the page's markup (`data-intro-loader`, `#github`, `#skills`, `#mobile-menu`). If a section was renamed or removed on purpose, update the script. Don't weaken a check just to make it pass.

Open the screenshots with Read and look at them. Passing checks don't show that the page looks right.

## 5. Stop the server

Stop the background task, then check port 3100 again. If the server you started is still listening, stop that process only, after confirming its command line is `next start -p 3100` in this project.

## 6. Report

- What was tested: URL or local build, branch, and number of runs.
- A table of medians for desktop and mobile, with before and after columns when there are both. Include every run's score, and mark failed budgets.
- Failed browser checks, and what the screenshots showed.
- Likely causes, kept separate from measured facts. If you didn't measure a cause, say so. Lighthouse's LCP ignores whether something covers the element (such as the intro loader), so name the LCP element and don't treat LCP as proof the headline was readable.
- What wasn't tested: real phones, Safari, Firefox, the theme toggle, project hover previews.
- If the user shared their own Lighthouse report, check first whether it ran with browser extensions (`chrome-extension://` entries), on a different URL, or with warnings about stored data.
