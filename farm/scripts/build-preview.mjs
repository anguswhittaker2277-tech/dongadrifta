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
  plugins: [{ name: "swap", setup(b) {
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
fs.writeFileSync(path.join(out, "index.html"), html);
// app.js registers a service worker, which a preview frame refuses (already caught); nothing else to change
console.log("preview built in", out);
