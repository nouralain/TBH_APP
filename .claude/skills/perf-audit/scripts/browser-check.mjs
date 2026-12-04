// Checks in headless Chrome what Lighthouse doesn't: content without JavaScript,
// reduced motion, scrolling at three widths, and the interactive parts.
//
// node browser-check.mjs --tools <dir> --out <dir> [--url <url>]
import { existsSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";

const { values } = parseArgs({
  options: {
    tools: { type: "string" },
    out: { type: "string" },
    url: { type: "string", default: "http://localhost:3100" },
  },
});
if (!values.tools || !values.out) {
  console.error("Usage: node browser-check.mjs --tools <dir> --out <dir> [--url <url>]");
  process.exit(2);
}
// puppeteer-core is installed with Lighthouse, outside the project.
const puppeteer = createRequire(resolve(values.tools, "package.json"))("puppeteer-core");
const executablePath = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
].find((p) => p && existsSync(p));

const dir = resolve(values.out, `browser-${new Date().toISOString().replace(/[:.]/g, "-")}`);
mkdirSync(dir, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0;
const check = (pass, name, detail = "") => {
  if (!pass) failures++;
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};

const browser = await puppeteer.launch({ executablePath, headless: true });

/** Opens the page in a fresh profile (so it counts as a first visit) and runs `fn`. */
async function visit({ width = 1280, js = true, reduce = false }, fn) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.setViewport({ width, height: 800 });
  if (reduce) await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await page.setJavaScriptEnabled(js);
  try {
    await page.goto(values.url, { waitUntil: "load" });
    await fn(page);
  } catch (e) {
    check(false, `${width}px check didn't finish`, e.message);
  }
  check(errors.length === 0, `${width}px${js ? "" : " no JavaScript"}${reduce ? " reduced motion" : ""}: no console errors`, [...new Set(errors)].join(" | "));
  await context.close();
}

/** Text elements nobody can see because they, or a parent, have opacity 0. */
const invisibleText = (page) =>
  page.evaluate(
    () =>
      [...document.querySelectorAll("h1,h2,h3,p,li")].filter((el) => {
        for (let n = el; n; n = n.parentElement) if (getComputedStyle(n).opacity === "0") return true;
        return false;
      }).length,
  );

const loaderGone = (page) =>
  page.evaluate(() => {
    const el = document.querySelector("[data-intro-loader]");
    if (!el) return true;
    const s = getComputedStyle(el);
    return s.display === "none" || s.visibility === "hidden";
  });

await visit({ js: false }, async (page) => {
  await wait(3000);
  check(await loaderGone(page), "No JavaScript: the intro loader leaves");
  const n = await invisibleText(page);
  check(n === 0, "No JavaScript: no invisible text", `${n} hidden`);
  await page.screenshot({ path: join(dir, "no-js.png") });
});

await visit({ reduce: true }, async (page) => {
  await wait(1500);
  check(await loaderGone(page), "Reduced motion: no intro loader");
  const n = await invisibleText(page);
  check(n === 0, "Reduced motion: no invisible text", `${n} hidden`);
});

for (const width of [375, 768, 1280]) {
  await visit({ width }, async (page) => {
    await wait(6000);
    await page.screenshot({ path: join(dir, `hero-${width}.png`) });

    // Scroll the whole page the way a visitor would, so reveals can trigger.
    await page.evaluate(() => (document.documentElement.style.scrollBehavior = "auto"));
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y <= height; y += 300) {
      await page.evaluate((v) => window.scrollTo(0, v), y);
      await wait(120);
    }
    await wait(2000);
    const hidden = await invisibleText(page);
    check(hidden === 0, `${width}px: nothing stays hidden after scrolling`, `${hidden} hidden`);
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(extra <= 0, `${width}px: no horizontal scroll`, `${extra}px extra`);
    // The graph comes from an outside service, so a failure may not be the site's.
    const days = await page.evaluate(() => document.querySelectorAll("#github svg rect").length);
    check(days > 0, `${width}px: the GitHub graph loads`);

    await page.evaluate(() => document.querySelector("#skills").scrollIntoView());
    await wait(1000);
    await page.screenshot({ path: join(dir, `skills-${width}.png`) });
    const folder = () => page.evaluate(() => document.querySelector("#skills-cards ul")?.getAttribute("aria-label"));
    const before = await folder();
    await (await page.$$("#skills button"))[1].click();
    await wait(1200);
    check((await folder()) !== before, `${width}px: clicking a skills folder changes the cards`);

    if (width === 375) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await wait(500);
      await page.click('button[aria-controls="mobile-menu"]');
      await wait(700);
      const open = await page.evaluate(() => {
        const menu = document.querySelector("#mobile-menu");
        return !!menu && getComputedStyle(menu).opacity === "1" && menu.querySelectorAll("a").length > 0;
      });
      check(open, "375px: the mobile menu opens");
    }
    if (width === 1280) {
      await page.reload({ waitUntil: "load" });
      check(await loaderGone(page), "Repeat visit: the intro loader is skipped");
    }
  });
}

await browser.close();
console.log(`\nScreenshots: ${dir}`);
console.log(failures ? `${failures} check(s) failed` : "All checks passed");
process.exit(failures ? 1 : 0);
