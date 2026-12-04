---
name: release
description: Publish approved branches of the portfolio - lint, build, merge into main, push, then check the Vercel deployment and the live site. Only the user can start it, by typing /release with the branch names.
argument-hint: "[branch ...]"
disable-model-invocation: true
---

# Release

Branches requested: $ARGUMENTS

Pushing `main` updates the live site. Follow these steps in order, and stop at the first failure: say what failed, show the error, and say what state `main` is in (unchanged, merged but not pushed, or pushed).

## 1. Choose the branches

- Typing `/release <branch ...>` is the user's approval to merge and push exactly those branches.
- With no branch named: if on a branch other than `main`, propose it; otherwise list the branches from `git branch --no-merged main`. Ask the user to confirm, and wait for the answer.
- `git status --short` must be empty. If it isn't, ask what to do with the changes. Never commit, stash or discard them without being told to.
- `git fetch origin`. Each branch must exist and have commits that `main` doesn't (`git log main..<branch> --oneline`). Show those commits.
- If a branch also contains commits from another branch the user didn't name, ask before going on.

## 2. Check each branch

For each branch: `git switch <branch>`, then `npm run lint` and `npm run build`. All branches must pass before any merge.

## 3. Merge

1. `git switch main`, then `git pull --ff-only origin main`.
2. Record the starting commit: `git rev-parse HEAD`.
3. Merge one branch at a time: `git merge --no-ff <branch> -m "Merge branch '<branch>': <short summary>"`, ending the message with the attribution line if one is given.
4. On a conflict, run `git merge --abort`, explain which files clash, and ask. Say which branches are already merged locally.

## 4. Check main

Run `npm run lint` and `npm run build` again on the merged `main`. If either fails, don't push.

## 5. Push

`git push origin main`. Never force push.

## 6. Wait for the deployment

Vercel reports deployments to GitHub. Look up the one for the pushed commit:

```bash
sha=$(git rev-parse HEAD)
gh api "repos/{owner}/{repo}/deployments?sha=$sha" --jq '.[] | {id, environment}'
gh api "repos/{owner}/{repo}/deployments/<id>/statuses" --jq '.[0] | {state, environment_url, log_url}'
```

- Check about every 30 seconds, for up to 10 minutes, using a background command or Monitor.
- `success`: continue. `failure` or `error`: report it with the log link.
- If no deployment appears after 3 minutes, say so. The repo may not be connected to Vercel. Don't claim the release is live.

## 7. Check the live site

Use the production address in `site.url` (`src/data/site.ts`). First confirm it serves this project and not the old portfolio: the HTML should contain the title in `site.title` and the current hero headline. If it doesn't, ask the user for the new site's address.

With `curl -sL`, check:

- The home page returns 200.
- `site.cv` returns 200 with a PDF content type.
- The `og:image` URL in the page's HTML returns 200 with an image content type.
- Each `demo` and GitHub link in `src/data/projects.ts` responds. A failure here is a warning, since it isn't caused by this release.

A successful `curl` doesn't show that the new change looks or behaves correctly. If the change is visible, take a headless Chrome screenshot of the live page (see the `variant` skill for the command and its pitfalls) and look at it.

## 8. Report

- What was released, and the live URL.
- A pass or fail list of the checks, including any that were skipped.
- Ask the user to check the page on a real phone, in both themes.
- Offer to delete the merged branches. Delete only after a yes.

## If the live site is broken

Report it and recommend the fix. The fastest is Vercel's Instant Rollback to the previous deployment, which the user does in the dashboard. To fix the code, revert the merge on a new branch (`git revert -m 1 <merge commit>`) and release that branch. Don't revert, reset or push anything without the user's approval.
