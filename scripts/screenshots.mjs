// Walks through the app on a phone-sized screen, checks the main flows (including
// offline), and saves README screenshots to docs/screenshots.
// Usage: npm run preview (in another terminal), then
//   node scripts/screenshots.mjs [baseUrl]
// Needs Google Chrome installed (or set CHROME_PATH).
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

const BASE = process.argv[2] ?? "http://localhost:8799";
const OUT = "docs/screenshots";
const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: CHROME });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1.5, // 585 px wide: sharp enough for the README, small in git
  isMobile: true,
  hasTouch: true,
  userAgent:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
});
await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const shot = async (name, opts = {}) => {
  // Toasts come and go; keep them out of the README pictures.
  await page.addStyleTag({ content: "[data-sonner-toaster]{display:none!important}" });
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${OUT}/${name}.png`, ...opts });
  console.log("saved", name);
};
const check = (cond, msg) => {
  if (!cond) throw new Error("FAILED: " + msg);
  console.log("ok:", msg);
};

// 1. Home
await page.goto(BASE + "/");
await page.evaluate(() => localStorage.clear());
await page.reload();
await page.getByText("No inspections yet").waitFor();
await shot("01-home");

// 2. New inspection: look up a demo address, suggestions arrive unconfirmed
await page.getByRole("button", { name: "New inspection" }).click();
await page.getByLabel("Inspector").fill("Sam Carter");
await page.getByRole("button", { name: /1420 Sample Palm Dr/ }).click();
await page.getByText(/^4 suggested values\. Check/).waitFor();
check((await page.getByRole("button", { name: /^Confirm/ }).count()) === 4, "4 suggestions waiting for confirmation");
await page.evaluate(() => window.scrollTo(0, 0));
await shot("02-lookup-suggested");
await page.locator("section[id^=section-]").first().evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 64));
await shot("02b-confirm-suggestions");

// 3. Confirm two, measure two by hand
const confirms = page.getByRole("button", { name: /^Confirm/ });
await confirms.first().click();
await confirms.first().click();
const main = page.locator("section[id^=section-]").first();
await main.locator("input[inputmode=decimal]").nth(2).fill("60");
await main.locator("input[inputmode=decimal]").nth(3).fill("38");
check((await page.getByRole("button", { name: /^Confirm/ }).count()) === 0, "every suggestion confirmed or replaced");

// 4. Add a garage with a bad peak: hard error, then a soft warning
await page.getByRole("button", { name: "Garage" }).click();
const garage = page.locator("section[id^=section-]").nth(1);
const g = garage.locator("input[inputmode=decimal]");
await g.nth(0).fill("9");
await g.nth(1).fill("8");
await g.nth(2).fill("24");
await g.nth(3).fill("22");
await garage.getByText("Peak can't be lower than the eave.").waitFor();
check(true, "peak below eave shows a hard error");
await garage.scrollIntoViewIfNeeded();
await shot("03-validation-error");
await g.nth(1).fill("28");
await garage.getByText(/Peak is 3.1x the eave/).waitFor();
check(true, "peak 3x eave shows a soft warning");
await g.nth(1).fill("14");

// 5. Duplicate and remove a section via the menu
await garage.getByRole("button", { name: /Options for Garage/ }).click();
await page.getByRole("menuitem", { name: "Duplicate" }).click();
await page.getByRole("textbox", { name: "Section name" }).nth(2).waitFor({ timeout: 4000 });
check((await page.locator("section[id^=section-]").count()) === 3, "duplicate adds a section");
await page.locator("section[id^=section-]").nth(2).getByRole("button", { name: /Options for/ }).click();
await page.getByRole("menuitem", { name: "Remove" }).click();
await page.getByRole("button", { name: "Remove section" }).click();
await page.getByRole("textbox", { name: "Section name" }).nth(2).waitFor({ state: "detached", timeout: 4000 });
check((await page.locator("section[id^=section-]").count()) === 2, "remove deletes it after confirming");

const totalText = await page.locator("p[aria-live=polite]").innerText();
// Main: eave 9.5, peak 19 -> 14.25 x 60 x 38 = 32,490. Garage: 11.5 x 24 x 22 = 6,072.
check(totalText.replace(/\D/g, "") === "38562", `running total is 38,562 (got ${totalText})`);
await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
await shot("04-sections-total");

// 6. Summary and finalize
await page.getByRole("button", { name: /Review/ }).click();
const blocked = page.getByText(/to fix before finalizing/);
if (await blocked.isVisible().catch(() => false)) console.log(await blocked.locator("..").innerText());
await page.getByRole("button", { name: /Finalize 38,562 cu ft/ }).click();
await page.getByText(/^Finalized/).first().waitFor();
await page.getByRole("button", { name: "Copy summary" }).click();
const clip = await page.evaluate(() => navigator.clipboard.readText());
check(clip.includes("TOTAL: 38,562 cu ft") && clip.includes("Measured by: Sam Carter"), "copied summary has total and inspector");
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(4500); // let the toast go
await shot("05-summary", { fullPage: true });

// 7. A finished job blocks finalizing while something is open
await page.goto(BASE + "/");
await page.getByRole("button", { name: "Try a sample job" }).click();
await page.getByText(/^4 suggested values\. Check/).waitFor();
await page.getByRole("button", { name: /Review/ }).click();
check(await page.getByRole("button", { name: /Finalize/ }).isDisabled(), "finalize is disabled while suggestions are unconfirmed");
await shot("06-blocked");

// 8. Aerial footprint stub
await page.goto(BASE + "/");
await page.getByRole("link", { name: /88 Example Oak/ }).click();
await page.getByRole("button", { name: "Aerial footprint (simulated)" }).click();
await page.getByText("No photo was used").waitFor();
await page.waitForTimeout(1800);
await shot("07-aerial");
await page.getByRole("button", { name: /Suggest for/ }).click();

// 9. History
await page.goto(BASE + "/");
await page.getByText("On this device").waitFor();
check((await page.locator("ul li").count()) === 2, "history lists both inspections");
await shot("08-history");

// 10. Offline: once the service worker has the app, it loads and saves with no network
await page.evaluate(async () => {
  const reg = await navigator.serviceWorker.ready;
  if (!navigator.serviceWorker.controller) await new Promise((r) => navigator.serviceWorker.addEventListener("controllerchange", r));
  return !!reg.active;
});
await page.reload();
await context.setOffline(true);
await page.reload();
await page.getByText("Offline · saved on device").waitFor();
await page.getByRole("button", { name: "New inspection" }).click();
await page.getByLabel("Inspector").waitFor();
await page.locator("section[id^=section-]").first().locator("input[inputmode=decimal]").first().fill("10");
await page.goto(BASE + "/inspection/summary?id=nope").catch(() => {});
await page.getByText("isn't on this device").waitFor();
check(true, "app loads, navigates and saves while offline");
await page.goto(BASE + "/");
check((await page.locator("ul li").count()) === 3, "offline inspection saved to history");
await context.setOffline(false);

check(errors.length === 0, `no page errors (${errors.join("; ")})`);
await browser.close();
