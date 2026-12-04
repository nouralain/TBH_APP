---
name: variant
description: Try a new design variation of the portfolio on its own git branch, verify it (lint, build, screenshot), commit it, and tell the user how to compare it with other versions. Use when the user asks to "try", "test", or "see" a different look for a section, or types /variant.
---

# Design variant

The user compares design options side by side and picks one later. Follow these steps in order.

## 1. Branch

- Run `git status --short`. If there are uncommitted changes, ask the user what to do with them before switching.
- Tweaks to the section being worked on: stay on (or create) that section's branch, e.g. `hero-edits`, and make the change as a new commit.
- A different look the user wants to compare with the current one: create a short-lived side branch from the section branch, e.g. `hero-alt-glow` (`git switch -c <name>`). Delete it once the user picks a version.

## 2. Make the change

- Follow CLAUDE.md: colors only via the CSS variable tokens, content in `src/data/`, one component per section.
- Keep the variant self-contained so it's easy to throw away.
- Respect `prefers-reduced-motion` and touch devices for anything that moves or reacts to the cursor.

## 3. Verify

1. `npm run lint` and `npm run build` must both pass.
2. Screenshot it with headless Chrome against the running dev server (http://localhost:3000). Check that the dev server is up first (`curl -s -o /dev/null -w "%{http_code}" http://localhost:3000`); if not, ask the user to run `npm run dev`.

   ```powershell
   $chrome = "C:\Program Files\Google\Chrome\Application\chrome.exe"; if (-not (Test-Path $chrome)) { $chrome = "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe" }
   $out = "<scratchpad dir>"
   Start-Process -FilePath $chrome -ArgumentList "--headless=new","--disable-gpu","--hide-scrollbars","--user-data-dir=$out\chrome-profile","--window-size=1280,900","--virtual-time-budget=10000","--screenshot=$out\<name>.png","http://localhost:3000/" -Wait
   ```

   Then open the PNG with Read and actually look at it.

   Known pitfalls:
   - Always pass a separate `--user-data-dir`, otherwise Chrome attaches to the user's open browser and writes no file.
   - A blank white or cream frame means the page was recompiling or the intro loader was still on screen: wait a few seconds and retake.
   - Loading a `#section` URL shows empty sections, because the scroll-in animations never fire in headless mode. To see sections below the hero, use a tall window instead (for example `--window-size=1280,3200`).
   - Headless Chrome won't make its window narrower than about 500px. A `--window-size=375,...` shot is laid out at roughly 500px and then cropped, so content looks cut off on the right even when the site is fine. An iframe wrapper doesn't help either, because the intro loader gets stuck inside it. Use 768px and 1280px shots, and ask the user to check phone width in Chrome DevTools' device toolbar (Ctrl + Shift + M).
3. If the effect is barely visible in the screenshot, strengthen it before showing the user. A change too subtle to notice reads as "nothing happened".

## 4. Commit (don't merge, don't push)

- Commit only on the variant branch, ending the message with the Co-Authored-By line.
- Never merge into `main` or push until the user explicitly says so (see CLAUDE.md, "Git workflow").

## 5. Report to the user

- What changed, in plain words, and what you saw in the screenshot.
- The settings they might want to tweak (CSS variables, sizes) and where they are.
- A table of all the design branches that exist and what each one shows, marking the current one.
- How to compare: `git switch <branch>`, then refresh Chrome with Ctrl + Shift + R.
- Ask which version they prefer. When they pick one: merge it into `main`, switch to `main`, push, then offer to delete the unused branches.
