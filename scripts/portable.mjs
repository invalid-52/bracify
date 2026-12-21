// Inline the Vite production build, including the fonts and artwork.
// Run "npm run build" first. Keep this file outside dist so normal hosting stays lean.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from "node:fs";
import { join } from "node:path";
const get = (f) => readFileSync(join("dist", f), "utf8");
function url(f) {
  const mime = {
    webp: "image/webp",
    svg: "image/svg+xml",
    woff2: "font/woff2",
  }[f.split(".").pop()];
  if (!mime) throw new Error("Unknown media type " + f);
  return (
    "data:" +
    mime +
    ";base64," +
    readFileSync(join("dist", f)).toString("base64")
  );
}
const assets = readdirSync("dist/assets");
if (assets.length !== 2)
  throw new Error("Expected one CSS file and one JS entry in dist/assets.");
const svg = url("art/bracify.svg");
const css = get("assets/" + assets.find((f) => f.endsWith(".css"))).replace(
  /url\(["']?\.\.\/([^'")]+)["']?\)/g,
  (_, f) => "url(" + url(f) + ")",
);
const js = get("assets/" + assets.find((f) => f.endsWith(".js")))
  .replaceAll("./art/bracify.svg", svg)
  .replaceAll("./art/airship.svg", url("art/airship.svg"))
  .replace(/<\/script/gi, "<\\/script");
const notices = [
  "NOTICES.txt",
  ...readdirSync("dist/fonts")
    .filter((f) => f.endsWith(".txt"))
    .map((f) => "fonts/" + f),
]
  .map(get)
  .join("\n\n");
const html = get("index.html")
  .replace("./art/bracify.svg", svg)
  .replace(/<link rel="stylesheet"[^>]+>/, () => "<style>" + css + "</style>")
  .replace(
    /<script type="module"[^>]+><\/script>/,
    () => '<script type="module">' + js + "</script>",
  )
  .replace(
    "</body>",
    () =>
      '<script type="text/plain" id="notices">' +
      notices.replace(/<\/script/gi, "<\\/script") +
      "</script></body>",
  );
if (html.includes('src="./assets/') || html.includes('href="./assets/'))
  throw new Error("Failed to inline build entries.");
mkdirSync("release", { recursive: true });
writeFileSync("release/Bracify.html", html);
console.log("Wrote release/Bracify.html");
