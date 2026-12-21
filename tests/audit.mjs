// Automated accessibility checks and optional product screenshots.
import { existsSync, mkdirSync } from "node:fs";
import { preview } from "vite";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";

const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const save = process.argv.includes("--screenshots");
const local = !process.env.APP;
const server = local
  ? await preview({
      preview: { host: "127.0.0.1", port: 4191, strictPort: true },
    })
  : null;
const target = process.env.APP || "http://127.0.0.1:4191/";
const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM_BIN || (existsSync(chrome) ? chrome : undefined),
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 960 },
  reducedMotion: "reduce",
  bypassCSP: true,
});
const page = await context.newPage();
page.setDefaultTimeout(10000);
const click = (name) => page.getByRole("button", { name, exact: true }).click();
if (save) mkdirSync("docs/screenshots", { recursive: true });
async function check(name, capture = true) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForLoadState("networkidle");
  if (save && capture)
    await page.screenshot({
      path: "docs/screenshots/" + name + ".jpg",
      quality: 92,
    });
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  console.log(name, violations.length, "axe violations");
  for (const rule of violations) {
    process.exitCode = 1;
    console.log(
      rule.id,
      rule.nodes.length,
      rule.nodes.slice(0, 3).map((n) => [n.target.join(" "), n.failureSummary]),
    );
  }
}
try {
  await page.goto(target);
  await page.locator(".landing h1").waitFor();
  await check("landing");
  await page.getByRole("link", { name: "Open formatter", exact: true }).click();
  await page.locator(".input .cm-editor").waitFor();
  await check("airship");
  await click("Tree");
  await check("tree", false);
  await click("Graph");
  await check("graph");
  await click("Code");
  await click("Use night theme");
  await check("night");
  await click("Customize");
  await check("settings", false);
  await click("Editorial");
  await click("Close");
  await check("editorial-night", false);
  await click("Use day theme");
  await check("editorial");
  await page.setViewportSize({ width: 360, height: 800 });
  await check("mobile", false);
  await page.keyboard.press("ControlOrMeta+k");
  await page.locator(".palette").waitFor();
  await check("commands", false);
} finally {
  await browser.close();
  await server?.close();
}
