// Builds a self-contained copy of the site for a Claude artifact preview: node scripts/build-preview.mjs <outdir>
import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";
const out = path.resolve(process.argv[2] || "preview-out");
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(path.join(root, "public"), out, { recursive: true });
for (const f of ["sw.js", "_headers", "manifest.webmanifest"]) fs.rmSync(path.join(out, f), { force: true });
const swap = { "./auth.mjs": "auth.mjs", "./store.mjs": "store.mjs", "./chat.mjs": "chat.mjs", "./ndvi.mjs": "ndvi.mjs", "node:crypto": "crypto.mjs" };
await build({
  entryPoints: [path.join(root, "scripts/preview/entry.mjs")], bundle: true, format: "iife", minify: true, target: "safari15",
  outfile: path.join(out, "preview-api.js"),
  plugins: [{ name: "import-data", setup(b) {
    // PREVIEW_IMPORT=<file made by scripts/import_agworld.py> puts real records in the preview
    b.onResolve({ filter: /^preview-import-data$/ }, () => ({ path: "preview-import-data", namespace: "pvdata" }));
    b.onLoad({ filter: /.*/, namespace: "pvdata" }, () => ({ loader: "json",
      contents: process.env.PREVIEW_IMPORT ? fs.readFileSync(process.env.PREVIEW_IMPORT, "utf8") : "null" }));
  } }, { name: "swap", setup(b) {
    b.onResolve({ filter: /^(\.\/(auth|store|chat|ndvi)\.mjs|node:crypto)$/ }, (a) => {
      if (a.importer.includes("scripts/preview")) return; // the preview's own files import the real ones by other paths
      return { path: path.join(root, "scripts/preview", swap[a.path]) };
    });
  } }],
});
let html = fs.readFileSync(path.join(out, "index.html"), "utf8");
html = html.replace(/(href|src)="\/(?!\/)/g, '$1="').replace('<link rel="manifest" href="manifest.webmanifest">', "")
  .replace("</title>", '</title>\n  <meta name="claude:search" content="A phone-first farm records app: a map of farm fields coloured by crop, with spray recs, plantings, notes and draft recommendations kept behind each field by season. Tap a field to see and add records, review draft spray recs and recs picked up from email. Preview with sample data.">')
  .replace('<script src="app.js" type="module"></script>', '<script src="preview-api.js"></script>\n  <script src="app.js" type="module"></script>');
// PREVIEW_SATELLITE=<dir made by scripts/preview-satellite.mjs>: a satellite photo behind the map,
// since the preview can't load map tiles from outside
if (process.env.PREVIEW_SATELLITE) {
  const dir = process.env.PREVIEW_SATELLITE;
  const sat = JSON.parse(fs.readFileSync(path.join(dir, "satellite.json"), "utf8"))
    .map((m) => ({ ...m, url: "data:image/jpeg;base64," + fs.readFileSync(path.join(dir, m.file)).toString("base64") }));
  html = html.replace('<script src="preview-api.js"></script>', () => `<script>window.PREVIEW_SATELLITE=${JSON.stringify(sat)};</script>\n  <script src="preview-api.js"></script>`);
}
fs.writeFileSync(path.join(out, "index.html"), html);
// app.js registers a service worker, which a preview frame refuses (already caught); nothing else to change

// Single-file version (one HTML document with everything inlined): some phones' Claude viewers can't load
// an artifact's extra files, so this is the one that gets published.
const read = (f) => fs.readFileSync(path.join(out, f), "utf8");
const safeJs = (js) => js.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--");
let one = html
  .replace('<link rel="stylesheet" href="vendor/leaflet/leaflet.css">', () => `<style>${read("vendor/leaflet/leaflet.css").replace(/url\(images\/[^)]+\)/g, "none")}</style>`)
  .replace('<link rel="stylesheet" href="styles.css">', () => `<style>${read("styles.css")}</style>`)
  .replace('<script src="vendor/leaflet/leaflet.js"></script>', () => `<script>${safeJs(read("vendor/leaflet/leaflet.js"))}</script>`)
  .replace('<script src="preview-api.js"></script>', () => `<script>${safeJs(read("preview-api.js"))}</script>`)
  .replace('<script src="app.js" type="module"></script>', () => `<script type="module">${safeJs(read("app.js"))}</script>`)
  .replace(/<link rel="(icon|apple-touch-icon)"[^>]*>\n?/g, "");
fs.writeFileSync(path.join(out, "single.html"), one);
const left = one.match(/(src|href)="(?!https?:|#|data:|mailto:|tel:|\/api)[^"]+"/g) || [];
console.log("preview built in", out, "| single.html", Math.round(one.length / 1024), "KB | file references left:", left.join(" ") || "none");
