// Run against a preview server, a deployed URL or a standalone file:// URL.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { preview } from "vite";
import { chromium } from "playwright";

const target = new URL(process.env.APP || "http://127.0.0.1:4173/");
const desktop = { width: 1440, height: 940 };
const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM_BIN || (existsSync(chrome) ? chrome : undefined),
});
const page = await browser.newPage({
  viewport: desktop,
  acceptDownloads: true,
});
const errors = [];
page.setDefaultTimeout(8000);
page.setDefaultNavigationTimeout(30000);
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (msg) => {
  if (["warning", "error"].includes(msg.type()))
    errors.push(msg.text().slice(0, 200));
});
page.on("response", (response) => {
  if (response.status() >= 400)
    errors.push(response.status() + " " + response.url());
});
page.on("requestfailed", (request) =>
  errors.push(request.failure().errorText + " " + request.url()),
);
page.on("request", (request) => {
  const url = new URL(request.url());
  if (
    url.protocol.startsWith("http") &&
    (url.origin !== target.origin || request.method() !== "GET")
  ) {
    errors.push(
      "Unexpected network request " + request.method() + " " + url.origin,
    );
  }
});

// A fresh, in-memory clipboard avoids reading or overwriting a real clipboard.
await page.addInitScript(() => {
  let clipboard = "";
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: {
      writeText: async (s) => {
        clipboard = s;
      },
      readText: async () => clipboard,
    },
  });
});
const clipboard = () => page.evaluate(() => navigator.clipboard.readText());
const press = (key) => page.keyboard.press(key);
const find = (selector) => page.locator(selector);
const button = (name) => page.getByRole("button", { name, exact: true });
const click = (name) => button(name).click();
const link = (name) => page.getByRole("link", { name, exact: true }).click();
const visible = (selector) => find(selector).first().waitFor();
const contains = (selector, text) =>
  find(selector).filter({ hasText: text }).first().waitFor();
const status = (text) => contains(".badge", text);
const input = find(".input .cm-content");
const output = find(".output .cm-content");
const dialog = find("dialog");
const app = find(".app");

async function replace(text) {
  await input.focus();
  await press("ControlOrMeta+a");
  await page.keyboard.insertText(text);
}
async function pasteInto(locator, text) {
  await locator.focus();
  await locator.evaluate((element, data) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", data);
    element.dispatchEvent(
      new ClipboardEvent("paste", {
        clipboardData,
        bubbles: true,
        cancelable: true,
      }),
    );
  }, text);
}
async function download(action, filename) {
  const ready = page.waitForEvent("download");
  await click(action);
  const file = await ready;
  assert.equal(file.suggestedFilename(), filename);
  return readFile(await file.path(), "utf8");
}
async function command(query) {
  await press("ControlOrMeta+k");
  await page.getByLabel("Command or search").fill(query);
  await press("Enter");
}
async function layout(selectors) {
  await page.evaluate(() => document.fonts.ready);
  const overflows = [];
  for (const width of [
    320, 360, 375, 390, 480, 600, 650, 651, 700, 730, 731, 768, 790, 800, 801,
    850, 925, 926, 950, 1024, 1081, 1120, 1200, 1440, 1920,
  ]) {
    await page.setViewportSize({ width, height: 860 });
    const issues = await find("body," + selectors).evaluateAll((elements) =>
      elements
        .filter((e) => e.clientWidth && e.scrollWidth > e.clientWidth + 2)
        .map((e) => [
          e.getAttribute("aria-label") || e.className || e.tagName,
          e.scrollWidth - e.clientWidth,
        ]),
    );
    if (issues.length) overflows.push({ width, issues });
  }
  await page.setViewportSize(desktop);
  assert.deepEqual(overflows, []);
}

async function landing() {
  await page.goto(target.href);
  await visible(".landing");
  assert.equal(await app.isVisible(), false);
  await contains(".colophon", "Crafted by RHLIVERSE");
  await page.setViewportSize({ width: 390, height: 844 });
  await click("Toggle navigation");
  await link("FAQ");
  for (const question of await find(".answers button").all()) {
    await question.click();
    await visible("#" + (await question.getAttribute("aria-controls")));
    assert.equal(await question.getAttribute("aria-expanded"), "true");
  }
  await find(".answers button[aria-expanded=true]").click();
  await link("Back to top");
  await page.waitForFunction(() => scrollY === 0);
  await link("Try playground");
  assert.equal(new URL(page.url()).hash, "#playground");
  const example = find("#example");
  const result = find(".demo-result pre");
  const custom = '{"z":1,"a":9007199254740993}';
  await example.fill(custom);
  await click("Sort keys");
  assert.equal(
    await result.innerText(),
    '{\n  "a": 9007199254740993,\n  "z": 1\n}',
  );
  await click("Minify");
  await click("Copy playground output");
  assert.equal(await clipboard(), custom);
  const samples = page.getByLabel("Load playground example");
  await samples.selectOption("Broken JSON");
  await contains(".demo-result", "trailing comma");
  await samples.selectOption("API response");
  await contains(".demo-result", "9007199254740993");
  await samples.selectOption("Flight records");
  await contains(".demo-result", "Kyoto");
  await layout(
    ".mast,.headline,.feature-list,.demo-box,.answers,.demo-top,.demo-examples,.play-title,.hero-actions,.colophon",
  );
  await click("Return to draft");
  assert.equal(await example.inputValue(), custom);
  await pasteInto(example, "x".repeat(8001));
  await visible(".demo-alert");
  assert.equal(await example.inputValue(), custom);
  await click("Reset example");
  assert.notEqual(await example.inputValue(), custom);
  await example.fill(custom);
  await click("Sort keys");
  await click("Open in formatter");
  await visible(".app");
  assert.equal(await input.innerText(), custom);
  assert.equal(await output.innerText(), await result.textContent());
  await replace('{"draft":"unsaved"}');
  await link("Bracify home");
  const prompt = page.waitForEvent("dialog");
  page.once("dialog", (d) => d.dismiss());
  await click("Open in formatter");
  assert.equal((await prompt).type(), "confirm");
  await visible(".landing");
  await link("Launch app");
  await visible(".app");
  await page.goBack();
  await visible(".landing");
  await page.goForward();
  await visible(".app");
  assert.match(await input.innerText(), /unsaved/);
  await page.reload();
  await visible(".app");
  assert.doesNotMatch(await input.innerText(), /unsaved/);
  await page.goto(target.href);
  await link("Open formatter");
  await visible(".sky");
  await contains("footer", "Crafted by RHLIVERSE");
}

async function themes() {
  assert.equal(await app.getAttribute("data-accent"), "Violet");
  assert.ok(
    await page.evaluate(() =>
      [...document.images].every((img) => img.naturalWidth > 0),
    ),
  );
  await page.evaluate(() => document.fonts.ready);
  assert.ok(await page.evaluate(() => document.fonts.check("14px JB")));
  assert.ok(
    await find(".sky").evaluate((el) =>
      el
        .getAnimations({ subtree: true })
        .some((a) => a.playState === "running"),
    ),
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(
    await find(".star")
      .first()
      .evaluate((el) => getComputedStyle(el).animationName),
    "none",
  );
  const panes =
    ".pane-head,.toolbar,.header-in,.group,.indent select,.toolbar button,nav button,.status";
  await layout(panes);
  const original = await input.innerText();
  await replace('{"draft":"keep me"}');
  await click("Customize");
  await click("Editorial");
  await click("Close");
  await visible(".studio-title");
  assert.equal(await app.getAttribute("data-accent"), "Vermilion");
  assert.match(await input.innerText(), /keep me/);
  await input.focus();
  await press("ControlOrMeta+z");
  assert.equal(await input.innerText(), original);
  await press(process.platform === "darwin" ? "Meta+Shift+z" : "Control+y");
  assert.match(await input.innerText(), /keep me/);
  await click("Use night theme");
  await page.reload();
  await visible(".studio-title");
  assert.equal(await app.getAttribute("data-theme"), "night");
  await layout(panes);
  await click("Use day theme");
  await click("Customize");
  await click("Airship");
  await click("Ocean");
  await page.getByLabel("Code size").selectOption("16");
  await page.getByLabel("Highlight words").fill("author,settings");
  await click("Wrap long lines");
  await click("Animations");
  await click("Close");
  for (const pane of [input, output]) {
    assert.ok((await pane.locator(".word-hit").count()) >= 2);
    assert.equal(
      await pane.evaluate((el) => getComputedStyle(el).fontSize),
      "16px",
    );
  }
  assert.doesNotMatch(
    await page.evaluate(() => JSON.stringify(localStorage)),
    /author,settings/,
  );
  await page.reload();
  await visible(".sky");
  assert.equal(await app.getAttribute("data-accent"), "Ocean");
  assert.equal(await find(".word-hit").count(), 0);
  await click("Use night theme");
  assert.equal(await app.getAttribute("data-theme"), "night");
  await press("Alt+f");
  await visible(".app.focus");
  await press("Escape");
  await visible("header");
  await click("Expand output");
  await visible(".app.wide");
  await click("Show input");
  await input.waitFor();
}

async function editor() {
  const data = '{"z":9007199254740993,"a":"\\u0022\\n\\\\","b":true,"c":null}';
  await pasteInto(input, data);
  await status("Valid JSON");
  assert.equal(await input.innerText(), data);
  for (const token of ["key", "string", "number", "boolean", "null"]) {
    await visible(".output .tok-" + token);
  }
  await press("ControlOrMeta+Shift+Enter");
  assert.equal(await output.innerText(), data);
  await press("ControlOrMeta+Enter");
  assert.match(await output.innerText(), /^\{\n {2}"z": 9007199254740993,/);
  await click("Sort keys");
  assert.match(await output.innerText(), /^\{\n {2}"a":/);
  await click("Sort keys");
  for (const indent of ["    ", "\t", "  "]) {
    await page.getByLabel("Indentation").selectOption(indent);
    assert.ok((await output.innerText()).startsWith("{\n" + indent + '"z"'));
  }
  await click("Copy output");
  assert.equal(await clipboard(), await output.innerText());
  await click("Paste");
  assert.equal(await input.innerText(), await output.innerText());
  assert.equal(
    await download("Download JSON", "bracify.json"),
    await output.innerText(),
  );
  await click("Minify");
  assert.equal(await download("Download JSON", "bracify.min.json"), data);
  await click("Format JSON");
  await click("Search input");
  const search = find(".input .cm-search input[name=search]");
  await search.fill("9007199254740993");
  await search.press("Enter");
  await visible(".input .cm-searchMatch");
  await press("Escape");
  await input.focus();
  await press("ControlOrMeta+f");
  await visible(".cm-search");
  await press("Escape");
  await replace('{"x":1,"x":2}');
  await status("Duplicate");
  assert.equal(await output.innerText(), '{\n  "x": 1,\n  "x": 2\n}');
  for (const name of ["Tree", "Graph"])
    assert.ok(await button(name).isDisabled());
  await replace("[\n1,\n]");
  await status("Invalid");
  await visible(".input .error-line");
  await click("Jump to error");
  await contains(".input .status", "Ln 3, Col 1");
  assert.ok(await button("Copy output").isDisabled());
  await click("Clear input");
  await status("Empty");
  await click("Load sample");
  await click("Flight log");
  await contains(".output", "Kyoto");
}

async function filesAndConversion() {
  const upload = async (data) => {
    const chooser = page.waitForEvent("filechooser");
    await click("Upload JSON");
    await (
      await chooser
    ).setFiles({
      name: "data.json",
      mimeType: "application/json",
      buffer: Buffer.from(data),
    });
  };
  const rows = '[{"z":1,"a":true},{"z":2,"a":false}]';
  await upload(rows);
  await contains(".toast", "File loaded");
  assert.equal(await input.innerText(), rows);
  await upload([0x80]);
  await contains(".toast", "UTF-8");
  await upload(" ".repeat(1048577));
  await contains(".toast", "1 MiB");
  assert.equal(await input.innerText(), rows);
  await click("Compare");
  const second = page.getByLabel("Second document");
  await second.fill('[{"a":true,"z":1},{"z":2,"a":false}]');
  await contains("dialog", "Identical documents");
  await second.fill('[{"a":false,"z":1},{"z":2,"b":4}]');
  await contains("dialog", "3 differences");
  for (const pointer of ["/0/a", "/1/a", "/1/b"])
    await contains(".differences", pointer);
  await second.fill("[1,]");
  await contains("dialog", "trailing comma");
  await click("Close");
  await click("Convert");
  await contains(".preview", "export type Payload = Array");
  await click("CSV");
  assert.equal(
    await download("Download", "bracify.csv"),
    '"z","a"\r\n"1","true"\r\n"2","false"',
  );
  await click("JSON Lines");
  await click("Copy");
  assert.equal(await clipboard(), '{"z":1,"a":true}\n{"z":2,"a":false}');
  await click("Close");
  const dataTransfer = await page.evaluateHandle(() => {
    const data = new DataTransfer();
    data.items.add(
      new File(['{"user_name":"Luna","child":{"Token":"demo"}}'], "drop.json", {
        type: "application/json",
      }),
    );
    return data;
  });
  await app.dispatchEvent("dragover", { dataTransfer });
  await visible(".drop");
  await input.dispatchEvent("drop", { dataTransfer });
  await dataTransfer.dispose();
  await contains(".output", "Luna");
  assert.equal(await find(".drop").count(), 0);
}

async function transforms() {
  const change = async (action, from, to) => {
    await click("Transform");
    await dialog.getByLabel("Action").selectOption(action);
    if (from)
      await dialog
        .getByLabel(action === "mask" ? "Keys to mask" : "Find")
        .fill(from);
    if (to) await dialog.getByLabel("Replace with").fill(to);
    const preview = await find("dialog .preview").innerText();
    await click("Apply changes");
    assert.equal(await input.innerText(), preview);
    return JSON.parse(preview);
  };
  assert.equal((await change("camel")).userName, "Luna");
  assert.equal((await change("kebab"))["user-name"], "Luna");
  assert.equal((await change("snake")).user_name, "Luna");
  assert.equal((await change("strings", "Luna", "Kai")).user_name, "Kai");
  assert.equal((await change("keys", "user_", "first_")).first_name, "Kai");
  assert.equal((await change("mask", "token")).child.token, "[hidden]");
  await input.focus();
  await press("ControlOrMeta+z");
  assert.equal(JSON.parse(await input.innerText()).child.token, "demo");
  await click("Keyboard shortcuts");
  await click("Open command palette");
  await visible(".palette-input");
  await press("Escape");
  await command("rename first_name to name");
  await contains(".palette-paths", "/first_name");
  await click("Apply changes");
  assert.equal(JSON.parse(await input.innerText()).name, "Kai");
  await command("mask token");
  await contains(".palette-paths", "/child/token");
  await click("Apply changes");
  assert.equal(JSON.parse(await input.innerText()).child.token, "[hidden]");
  await command("theme day");
  assert.equal(await app.getAttribute("data-theme"), "day");
  await command("highlight token");
  await visible(".word-hit");
  await command("clear highlight");
  assert.equal(await find(".word-hit").count(), 0);
  await command("go /child/token");
  await contains(".input", "[hidden]");
  await visible(".input .range-hit");
  await command("mnfy");
  assert.equal(
    await output.innerText(),
    '{"name":"Kai","child":{"token":"[hidden]"}}',
  );
}

async function exploration() {
  await replace('{"items":[0,1,2,3,4,5,6,7,8],"a/b":{"~token":"sample"}}');
  await command("show graph");
  await visible(".graph-card");
  await find(".card-title").nth(1).click();
  await contains(".crumb", "/items");
  await click("Next");
  await contains(".field", "8");
  await click("Prev");
  await click("Parent");
  const zoom = find(".graph .explore-bar small");
  const scale = await zoom.innerText();
  await click("Zoom in");
  assert.notEqual(await zoom.innerText(), scale);
  await click("Zoom out");
  assert.equal(await zoom.innerText(), scale);
  await click("Reset view");
  await find(".field").filter({ hasText: "sample" }).click();
  const pointer = "/a~1b/~0token";
  await contains(".inspect-crumb", pointer);
  await click("Path");
  assert.equal(await clipboard(), pointer);
  await click("Value");
  assert.equal(await clipboard(), "sample");
  await click("Tree");
  const search = page.getByLabel("Find a key or value");
  await search.fill("SAMPLE");
  await contains(".leaf", pointer);
  await search.fill("missing");
  await contains(".scroll-tree", "No matching");
  await click("Reset tree");
  await page.setViewportSize({ width: 390, height: 844 });
  await find(".leaf")
    .filter({ hasText: "sample" })
    .locator("button")
    .first()
    .click();
  await click("Input");
  await visible(".input .range-hit");
  await page.waitForFunction(() =>
    getSelection().toString().includes("sample"),
  );
  await click("Back to Tree");
  await click("Clear input");
  await status("Empty");
  await page.setViewportSize(desktop);
}

async function limits() {
  const nested = (n) => "[".repeat(n) + "0" + "]".repeat(n);
  await replace(nested(128));
  await status("Valid JSON");
  await click("Minify");
  assert.equal(await output.innerText(), nested(128));
  await replace(nested(129));
  await status("Over limit");
  const large = JSON.stringify(
    Array.from({ length: 5000 }, (_, id) => ({ id, name: "test" })),
  );
  await replace(large);
  await status("Valid JSON");
  await click("Copy output");
  assert.ok(
    (await clipboard()) === large,
    "Large minified output should be complete",
  );
  await click("Format JSON");
  await contains(".output .status", "Live output");
  await click("Copy output");
  assert.ok(
    (await clipboard()) === JSON.stringify(JSON.parse(large), null, 2),
    "Large formatted output should be complete",
  );
  await replace(large.slice(0, -1));
  await status("Invalid JSON");
  await replace("[true]");
  await status("Valid JSON");
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  await click("Copy output");
  assert.equal(
    await page.getByLabel("Copy text").inputValue(),
    await output.innerText(),
  );
  await click("Close");
}

const server = process.env.APP
  ? null
  : await preview({
      preview: { host: "127.0.0.1", port: 4173, strictPort: true },
    });
try {
  for (const test of [
    landing,
    themes,
    editor,
    filesAndConversion,
    transforms,
    exploration,
    limits,
  ]) {
    await test();
    assert.deepEqual(errors, []);
    process.stdout.write("Passed " + test.name + "\n");
  }
} finally {
  await browser.close();
  await server?.close();
}
