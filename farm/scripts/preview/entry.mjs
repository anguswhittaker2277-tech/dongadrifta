// Claude-artifact preview: runs the real server code (lib/api.mjs) inside the page, with sample data
// kept in this browser. Loaded as a plain script before app.js; it answers every /api/* request.
import { Buffer } from "buffer";
globalThis.Buffer ||= Buffer;
import { handle } from "../../lib/api.mjs";
import { store, updateJSON, resetPreview } from "./store.mjs";
import { saveFile, createRecords, setCropPlan, importData } from "../../lib/records.mjs";
// the farm's real records when the preview is built with PREVIEW_IMPORT=<import file>, otherwise null
import REAL from "preview-import-data";
import { saveGauge, addReading } from "../../lib/rain.mjs";
const SEED_VERSION = REAL ? "real-3" : "sample-2";

const realFetch = window.fetch.bind(window);
const ME = { name: "Sample data", email: "angus@preview.local", role: "admin" };
const F = { F4: "4b6439de-0000-1000-4080-e1e1e1165f80", F6: "4b62134c-0000-1000-407c-e1e1e1165f80", F8: "3ab0d270-8203-4754-a556-29c77e6a63b7", F2: "4af15ff6-0000-1000-402d-e1e1e1165f80" };

function fakePdf(lines) {
  const text = lines.map((l, i) => `BT /F1 12 Tf 50 ${760 - i * 18} Td (${l.replace(/[()\\]/g, "")}) Tj ET`).join("\n");
  const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  let out = "%PDF-1.4\n"; const offs = [];
  objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const x = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`;
  return new TextEncoder().encode(out);
}

async function seed() {
  const s = await store();
  const done = await s.getJSON("preview/seeded.json");
  if (done && done.data.version === SEED_VERSION) return;
  if (done) resetPreview(); // built with different data: start again
  if (REAL) await importData(REAL, { name: "Agworld import" });
  else await setCropPlan("s2026s", [F.F4, F.F6, F.F8], "Cotton", "", ME);
  await createRecords([
    ...(REAL ? [] : [
      { type: "planting", seasonId: "s2026s", fieldId: F.F4, date: "2026-10-20", crop: "Cotton", variety: "Sample variety", rate: 12, rateUnit: "seeds/m", notes: "Sample record for the preview" },
      { type: "note", seasonId: "s2026s", fieldId: F.F6, date: "2026-12-08", notes: "Sample note: patchy emergence on the western end" },
    ]),
    ...[F.F4, F.F6, F.F8].map((fieldId) => ({ type: "spray", status: "draft", seasonId: "s2026s", fieldId, recId: "sample-1001", date: "2026-12-12", recNumber: "1001",
      agronomist: "Sample agronomist", target: "Sample target pest", waterRate: 100, products: [{ name: "Sample product A", rate: 0.5, unit: "L/ha" }, { name: "Sample wetter", rate: 0.2, unit: "L/100L" }], notes: "Sample draft rec" })),
  ], ME);
  const emails = [
    { subject: "Spray rec 1042 - Wingfield F2 (sample)", from: "Sample Agronomist <agronomist@example.com>", file: "Rec 1042.pdf", lines: ["SAMPLE SPRAY RECOMMENDATION 1042", "Farm: Wingfield   Field: F2", "Product: Sample herbicide 1.2 L/ha", "Water rate: 80 L/ha", "(preview sample, not a real rec)"] },
    { subject: "Paddock check notes (sample)", from: "Sample Agronomist <agronomist@example.com>", file: "Check notes.pdf", lines: ["SAMPLE CROP CHECK", "Wingfield F4, F6, F8", "Cotton at 6 nodes, beneficials present", "(preview sample)"] },
  ];
  for (const [i, e] of emails.entries()) {
    const f = await saveFile(e.file, "application/pdf", fakePdf(e.lines), { name: "Email pickup" });
    await updateJSON("inbox/index.json", { items: [] }, (d) => {
      d.items.unshift({ id: `m_preview${i}`, messageId: `preview-${i}`, from: e.from, subject: e.subject, sentAt: "", receivedAt: new Date(Date.now() - (i + 1) * 3600e3).toISOString(), files: [f], skipped: [], state: "new" });
    });
  }
  // one sample rain gauge so the rain map has something on it (clearly not a real gauge)
  const g = await saveGauge({ name: "Sample gauge", farm: "Wingfield", lat: -31.3445, lon: 147.8045, notes: "Preview sample, delete me" }, ME);
  const day = (n) => { const d = new Date(Date.now() + 10 * 3600e3); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
  for (const [n, mm] of [[0, 4.5], [2, 12], [5, 0.5]]) await addReading(g.id, day(n), mm, ME);
  await s.setJSON("preview/seeded.json", { at: new Date().toISOString(), version: SEED_VERSION });
}
const ready = seed().catch((e) => console.error("preview seed failed", e));

window.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === "string" ? input : input.url, location.href);
  const i = url.pathname.indexOf("/api/");
  if (i < 0) return realFetch(input, init);
  await ready;
  const r = new Request("https://preview.local" + url.pathname.slice(i) + url.search, { method: init.method || "GET", headers: init.headers, body: init.body });
  // browsers drop Cookie/Origin from scripted requests, so hand the real code a stand-in
  const req = { url: r.url, method: r.method, headers: { get: (n) => (/^(cookie|origin)$/i.test(n) ? null : r.headers.get(n)) },
    json: () => r.json(), formData: () => r.formData(), text: () => r.text(), arrayBuffer: () => r.arrayBuffer() };
  return handle(req);
};

// small banner: what this is, and a way to start again
function banner() {
  const b = document.createElement("div");
  b.id = "previewBanner";
  b.innerHTML = '<span>Preview · ' + (REAL ? 'your Agworld data' : 'sample data') + '</span><button type="button" id="pvReset">Reset</button><button type="button" id="pvHide" aria-label="Hide">✕</button>';
  b.title = "Nothing here reaches the farm site. Reset puts the starting data back.";
  b.style.cssText = "position:fixed;left:10px;top:calc(env(safe-area-inset-top) + 104px);white-space:nowrap;z-index:2000;background:#1f4d2b;color:#fff;font:13px/1.3 system-ui,sans-serif;padding:6px 8px 6px 12px;border-radius:18px;box-shadow:0 2px 8px rgba(0,0,0,.3);display:flex;gap:8px;align-items:center;max-width:calc(100vw - 24px)";
  for (const btn of b.querySelectorAll("button")) btn.style.cssText = "background:rgba(255,255,255,.18);color:#fff;border:0;border-radius:12px;padding:4px 10px;font:inherit;min-height:28px";
  document.body.appendChild(b);
  b.querySelector("#pvHide").onclick = () => b.remove();
  b.querySelector("#pvReset").onclick = () => { resetPreview(); try { localStorage.removeItem("conversationId"); } catch {} location.reload(); };
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", banner); else banner();
