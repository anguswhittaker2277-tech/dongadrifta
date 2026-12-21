// Fields, seasons, records, proposals and uploaded files.
import crypto from "node:crypto";
import fieldsData from "../data/fields.json" with { type: "json" };
import { store, updateJSON } from "./store.mjs";

export const FIELDS = fieldsData.fields;
const FIELD_BY_ID = new Map(FIELDS.map((f) => [f.id, f]));
// fields that were combined (e.g. Killowen F15 + Triangle): old ids still find the combined field
for (const f of FIELDS) for (const old of f.mergedIds || []) FIELD_BY_ID.set(old, f);
export const fieldById = (id) => FIELD_BY_ID.get(id);
export const canonicalFieldId = (id) => FIELD_BY_ID.get(id)?.id || id;
const remapKeys = (obj) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [canonicalFieldId(k), v]));
export const fieldLabel = (f) => (f ? `${f.farm} ${f.name}` : "unknown field");

export const RECORD_TYPES = ["spray", "fertiliser", "planting", "note", "harvest", "document"];
export const DOC_CATEGORIES = ["laser levelling", "soil test", "water", "map or plan", "agronomy report", "contract or invoice", "other"];
// Record types staff (non-admin) may add; everything else needs the admin.
export const STAFF_TYPES = ["note", "document"];
export const newId = (p) => `${p}_${Date.now().toString(36)}${crypto.randomBytes(4).toString("hex")}`;
// today on the farm (NSW time, daylight saving included), not UTC
const FARM_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Sydney", year: "numeric", month: "2-digit", day: "2-digit" });
export const farmToday = () => FARM_DAY.format(new Date());
const today = farmToday;

// ---------- seasons ----------
// Agworld's own season names (from the Agworld export, 11 Dec 2026): winter crops run the
// calendar year, summer/cotton seasons July to June. An admin can rename or add seasons in the app.
const DEFAULT_SEASONS = [
  { id: "s2024w", name: "2024 Winter Crop", start: "2024-01-01", end: "2024-12-31" },
  { id: "s2024s", name: "24/25 Summer", start: "2024-07-01", end: "2025-06-30" },
  { id: "s2025w", name: "2025 Winter Crop", start: "2025-01-01", end: "2025-12-31" },
  { id: "s2025s", name: "25-26 Cotton Season", start: "2025-07-01", end: "2026-06-30" },
  { id: "s2026w", name: "2026 Winter Crop", start: "2026-01-01", end: "2026-12-31" },
  { id: "s2026s", name: "26/27 Summer Crop", start: "2026-07-01", end: "2027-06-30" },
  { id: "s2027w", name: "2027 Winter Crop", start: "2027-01-01", end: "2027-12-31" },
];

export async function getSeasons() {
  const s = await store();
  const r = await s.getJSON("seasons.json");
  return r ? r.data.seasons : DEFAULT_SEASONS;
}

export async function saveSeason(season) {
  const clean = {
    id: season.id || newId("s"),
    name: String(season.name || "").trim(),
    start: String(season.start || ""),
    end: String(season.end || ""),
  };
  if (!clean.name) throw new Error("Season needs a name");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean.start) || !/^\d{4}-\d{2}-\d{2}$/.test(clean.end)) throw new Error("Season needs start and end dates");
  return updateJSON("seasons.json", { seasons: DEFAULT_SEASONS }, (doc) => {
    const i = doc.seasons.findIndex((x) => x.id === clean.id);
    if (i >= 0) doc.seasons[i] = clean; else doc.seasons.push(clean);
    doc.seasons.sort((a, b) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name));
    return clean;
  });
}

// ---------- records ----------
const num = (v) => (v === "" || v === null || v === undefined || isNaN(Number(v)) ? null : Number(v));
const str = (v, max = 2000) => (v === null || v === undefined ? "" : String(v).slice(0, max).trim());
const date = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) ? String(v) : "");

function cleanProducts(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map((p) => ({ name: str(p.name, 200), rate: num(p.rate), unit: str(p.unit, 30), total: num(p.total), totalUnit: str(p.totalUnit, 30), cost: num(p.cost) }))
    .filter((p) => p.name);
}

// Free-form numbers off a gin sheet, levelling plan, soil test etc: [{name, value, unit}]
function cleanMeasures(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, 60).map((m) => {
    const raw = m?.value;
    const n = typeof raw === "number" ? raw : (typeof raw === "string" && /^-?\d+(\.\d+)?$/.test(raw.trim()) ? Number(raw) : null);
    return { name: str(m?.name, 80), value: n !== null ? n : str(raw, 80), unit: str(m?.unit, 30) };
  }).filter((m) => m.name && m.value !== "");
}

function cleanActual(a) {
  if (!a) return null;
  return {
    date: date(a.date),
    areaHa: num(a.areaHa),
    operator: str(a.operator, 200),
    rig: str(a.rig, 200),
    waterRate: num(a.waterRate),
    products: cleanProducts(a.products),
    weather: str(a.weather, 500),
    notes: str(a.notes),
    source: str(a.source, 200),
  };
}

// Whitelists what a record may hold, from forms, chat proposals or imports.
export function cleanRecord(r) {
  const type = RECORD_TYPES.includes(r.type) ? r.type : null;
  if (!type) throw new Error(`Unknown record type "${r.type}"`);
  if (!fieldById(r.fieldId)) throw new Error(`Unknown field id "${r.fieldId}"`);
  if (!r.seasonId) throw new Error("Record needs a season");
  const status = type === "spray" && r.status === "draft" ? "draft" : "actual";
  return {
    type,
    status,
    fieldId: canonicalFieldId(r.fieldId),
    seasonId: String(r.seasonId),
    recId: str(r.recId, 80) || null,
    date: date(r.date) || today(),
    // planting
    crop: str(r.crop, 100),
    variety: str(r.variety, 100),
    rate: num(r.rate),
    rateUnit: str(r.rateUnit, 30),
    // spray / fertiliser
    products: cleanProducts(r.products),
    waterRate: num(r.waterRate),
    target: str(r.target, 300),
    agronomist: str(r.agronomist, 200),
    recNumber: str(r.recNumber, 100),
    method: str(r.method, 200),
    areaHa: num(r.areaHa),
    cost: num(r.cost), // AUD, as recorded (Agworld jobs often show $0 where no price was entered)
    operator: str(r.operator, 200),
    rig: str(r.rig, 200),
    weather: str(r.weather, 500),
    actual: status === "actual" && type === "spray" ? cleanActual(r.actual) : null,
    // harvest / gin results and filed documents
    title: str(r.title, 200),
    category: DOC_CATEGORIES.includes(r.category) ? r.category : (type === "document" ? "other" : ""),
    provider: str(r.provider, 200),
    measures: cleanMeasures(r.measures),
    notes: str(r.notes, 5000),
    files: Array.isArray(r.files) ? r.files.filter((f) => f && f.key).map((f) => ({ key: str(f.key, 200), name: str(f.name, 200) })) : [],
    source: { kind: str(r.source?.kind, 30) || "manual", detail: str(r.source?.detail, 300) },
  };
}

const seasonKey = (seasonId) => `records/${seasonId}.json`;

export async function getRecords(seasonId) {
  const s = await store();
  const r = await s.getJSON(seasonKey(seasonId));
  return r ? r.data.records.map((x) => (FIELD_BY_ID.get(x.fieldId) && FIELD_BY_ID.get(x.fieldId).id !== x.fieldId ? { ...x, fieldId: canonicalFieldId(x.fieldId) } : x)) : [];
}

export async function createRecords(list, user) {
  const now = new Date().toISOString();
  const cleaned = list.map((r) => ({ ...cleanRecord(r), id: newId("r"), createdBy: user.name, createdAt: now }));
  const bySeason = Map.groupBy ? Map.groupBy(cleaned, (r) => r.seasonId) : groupBy(cleaned, (r) => r.seasonId);
  for (const [seasonId, recs] of bySeason) {
    await updateJSON(seasonKey(seasonId), { records: [] }, (doc) => { doc.records.push(...recs); });
  }
  return cleaned;
}

// Load an import file (made by scripts/import_agworld.py). Safe to run twice: a record whose
// source (e.g. "agworld" + activity id + field) is already there is skipped, and the crop plan
// only fills fields that have no crop set yet, so nothing typed in the app is overwritten.
export async function importData(doc, user) {
  if (!doc || doc.kind !== "farm-records-import") throw new Error("That isn't an import file from this site");
  const result = { seasons: 0, records: 0, skipped: 0, cropplan: 0, errors: [] };
  const known = new Set((await getSeasons()).map((x) => x.id));
  for (const season of doc.seasons || []) { await saveSeason(season); result.seasons++; known.add(season.id); }
  const now = new Date().toISOString();
  for (const [seasonId, list] of Object.entries(doc.records || {})) {
    if (!known.has(seasonId)) { result.errors.push(`Unknown season ${seasonId}`); continue; }
    const clean = [];
    for (const r of list) {
      try { clean.push({ ...cleanRecord({ ...r, seasonId }), id: newId("r"), createdBy: str(r.createdBy, 100) || user.name, createdAt: now, importedBy: user.name }); }
      catch (e) { result.errors.push(e.message); }
    }
    await updateJSON(seasonKey(seasonId), { records: [] }, (d) => {
      const have = new Set(d.records.filter((x) => x.source?.kind && x.source.kind !== "manual" && x.source.detail).map((x) => `${x.source.kind}|${x.source.detail}`));
      for (const r of clean) {
        const k = `${r.source.kind}|${r.source.detail}`;
        if (r.source.kind !== "manual" && r.source.detail && have.has(k)) { result.skipped++; continue; }
        have.add(k); d.records.push(r); result.records++;
      }
    });
  }
  for (const [seasonId, plan] of Object.entries(doc.cropplan || {})) {
    if (!known.has(seasonId)) continue;
    await updateJSON(`cropplan/${seasonId}.json`, { plan: {} }, (d) => {
      for (const [raw, v] of Object.entries(plan)) {
        const id = canonicalFieldId(raw);
        if (!fieldById(id) || d.plan[id] || !v?.crop) continue;
        d.plan[id] = { crop: str(v.crop, 60), variety: str(v.variety, 80) || null, by: "Agworld import", at: now };
        result.cropplan++;
      }
    });
  }
  result.errors = result.errors.slice(0, 20);
  return result;
}

function groupBy(list, fn) {
  const m = new Map();
  for (const x of list) { const k = fn(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); }
  return m;
}

export async function updateRecord(seasonId, id, changes, user) {
  return updateJSON(seasonKey(seasonId), { records: [] }, (doc) => {
    const i = doc.records.findIndex((r) => r.id === id);
    if (i < 0) throw new Error("Record not found");
    const old = doc.records[i];
    const merged = cleanRecord({ ...old, ...changes, seasonId: old.seasonId });
    // the edit form only has name/rate/unit: keep the total used and cost from the record it replaces
    for (const p of merged.products) {
      const was = (old.products || []).find((x) => x.name === p.name);
      if (was) for (const k of ["total", "totalUnit", "cost"]) if ((p[k] === null || p[k] === "") && was[k] != null) p[k] = was[k];
    }
    doc.records[i] = {
      ...old, ...merged, id: old.id, createdBy: old.createdBy, createdAt: old.createdAt,
      updatedBy: user.name, updatedAt: new Date().toISOString(),
      history: [...(old.history || []), { at: new Date().toISOString(), by: user.name, before: strip(old) }].slice(-20),
    };
    return doc.records[i];
  });
}

// Draft spray rec -> actual, using the numbers from the rig (or typed in).
export async function completeRecord(seasonId, id, actual, user) {
  return updateJSON(seasonKey(seasonId), { records: [] }, (doc) => {
    const r = doc.records.find((x) => x.id === id);
    if (!r) throw new Error("Record not found");
    if (r.type !== "spray" || r.status !== "draft") throw new Error("Only draft spray recs can be marked complete");
    const a = cleanActual(actual);
    if (!a.date) throw new Error("Enter the date it was sprayed");
    if (!a.products.length) a.products = r.products;
    if (a.waterRate === null) a.waterRate = r.waterRate;
    if (a.areaHa === null) a.areaHa = r.areaHa ?? fieldById(r.fieldId)?.areaHa ?? null;
    r.history = [...(r.history || []), { at: new Date().toISOString(), by: user.name, before: strip(r) }].slice(-20);
    r.status = "actual";
    r.actual = a;
    r.completedBy = user.name;
    r.completedAt = new Date().toISOString();
    return r;
  });
}

export async function deleteRecord(seasonId, id) {
  return updateJSON(seasonKey(seasonId), { records: [] }, (doc) => {
    const n = doc.records.length;
    doc.records = doc.records.filter((r) => r.id !== id);
    if (doc.records.length === n) throw new Error("Record not found");
  });
}

function strip(r) {
  const { history, ...rest } = r;
  return rest;
}

// ---------- proposals (what the chat wants to save, waiting for a tap) ----------
export async function saveProposal(p) {
  const s = await store();
  await s.setJSON(`proposals/${p.id}.json`, p);
  return p;
}

export async function getProposal(id) {
  const s = await store();
  const r = await s.getJSON(`proposals/${id}.json`);
  return r ? r.data : null;
}

// Which records in a proposal need an admin to accept them: only new spray drafts don't.
export function proposalNeedsAdmin(p) {
  if (p.kind === "update") return true;
  return p.records.some((r) => !(STAFF_TYPES.includes(r.type) || (r.type === "spray" && r.status === "draft")));
}

export async function acceptProposal(id, user) {
  const p = await getProposal(id);
  if (!p) throw new Error("Proposal not found");
  if (p.state !== "pending") throw new Error(`Already ${p.state}`);
  if (proposalNeedsAdmin(p) && user.role !== "admin") throw new Error("Only an admin can approve this");
  let result;
  if (p.kind === "update") {
    result = [];
    for (const u of p.updates) {
      result.push(u.complete
        ? await completeRecord(u.seasonId, u.recordId, u.complete, user)
        : await updateRecord(u.seasonId, u.recordId, u.changes, user));
    }
  } else {
    result = await createRecords(p.records, user);
  }
  p.state = "accepted";
  p.decidedBy = user.name;
  p.decidedAt = new Date().toISOString();
  await saveProposal(p);
  return { proposal: p, records: result };
}

export async function rejectProposal(id, user) {
  const p = await getProposal(id);
  if (!p) throw new Error("Proposal not found");
  if (p.state !== "pending") throw new Error(`Already ${p.state}`);
  p.state = "discarded";
  p.decidedBy = user.name;
  p.decidedAt = new Date().toISOString();
  await saveProposal(p);
  return p;
}

// ---------- files (recs, photos, gin sheets, levelling plans, anything) ----------
// Claude can read PDFs and photos directly, and text/CSV as text. Spreadsheets and Word files are
// turned into text in the browser and that text is kept alongside. Anything else (e.g. a levelling
// design file) is kept as-is so it can be downloaded, and filed by its name and what the user says.
const READABLE = ["application/pdf", "image/png", "image/jpeg", "image/webp", "image/gif"];
const TEXT_TYPES = ["text/csv", "text/plain", "text/tab-separated-values", "application/json"];
const EXT_TYPES = { csv: "text/csv", txt: "text/plain", tsv: "text/tab-separated-values", json: "application/json", pdf: "application/pdf",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif" };
const OFFICE = [EXT_TYPES.xlsx, EXT_TYPES.docx];
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_TEXT_CHARS = 300_000;

export function fileKind(type) {
  if (READABLE.includes(type)) return type === "application/pdf" ? "pdf" : "image";
  if (TEXT_TYPES.includes(type)) return "text";
  if (OFFICE.includes(type)) return "office";
  return "other";
}

function normaliseType(name, type) {
  const ext = String(name || "").toLowerCase().split(".").pop();
  if (READABLE.includes(type) || TEXT_TYPES.includes(type) || OFFICE.includes(type)) return type;
  return EXT_TYPES[ext] || "application/octet-stream";
}

async function gzip(buf, mode) {
  const stream = new Blob([buf]).stream().pipeThrough(mode === "in" ? new DecompressionStream("gzip") : new CompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function saveFile(name, type, buf, user, text) {
  if (buf.byteLength > MAX_FILE_BYTES) throw new Error("File is over 10 MB. For a big PDF, try saving it smaller or splitting it.");
  if (!buf.byteLength) throw new Error("That file is empty");
  type = normaliseType(name, type);
  const kind = fileKind(type);
  const key = `files/${newId("f")}`;
  const s = await store();
  // PDFs, photos and Office files are already compressed; text and unknown files usually shrink a lot
  const pack = kind === "text" || kind === "other";
  const data = pack ? await gzip(buf) : buf;
  const meta = { name: str(name, 200), type, size: buf.byteLength, uploadedBy: user.name, uploadedAt: new Date().toISOString() };
  if (pack) meta.gz = true;
  if (typeof text === "string" && text.trim() && kind === "office") {
    await s.setBinary(`filetext/${key.slice(6)}`, await gzip(new TextEncoder().encode(text.slice(0, MAX_TEXT_CHARS))), { gz: true });
    meta.hasText = true;
  }
  await s.setBinary(key, data, meta);
  return { key, name, type, kind };
}

export async function getFile(key) {
  if (!/^files\/f_[a-z0-9]+$/.test(key)) return null;
  const s = await store();
  const f = await s.getBinary(key);
  if (f && f.metadata.gz) f.data = await gzip(f.data, "in");
  return f;
}

// The text Claude reads for a file: text files as-is, spreadsheets/Word via the text saved at upload.
export async function getFileText(key, f) {
  f = f || await getFile(key);
  if (!f) return null;
  const kind = fileKind(f.metadata.type);
  if (kind === "text") return new TextDecoder().decode(f.data).slice(0, MAX_TEXT_CHARS);
  if (kind === "office" && f.metadata.hasText) {
    const s = await store();
    const t = await s.getBinary(`filetext/${key.slice(6)}`);
    if (t) return new TextDecoder().decode(await gzip(t.data, "in"));
  }
  return null;
}

// ---------- crop plan: which crop is in which field each season (drives the map colours, like Agworld) ----------
export async function getCropPlan(seasonId) {
  const s = await store();
  return remapKeys((await s.getJSON(`cropplan/${seasonId}.json`))?.data.plan || {});
}

export async function setCropPlan(seasonId, fieldIds, crop, variety, user) {
  const seasons = await getSeasons();
  if (!seasons.some((x) => x.id === seasonId)) throw new Error("Unknown season");
  if (!Array.isArray(fieldIds) || !fieldIds.length || fieldIds.some((id) => !fieldById(id))) throw new Error("Pick at least one field");
  crop = String(crop || "").trim().slice(0, 60);
  variety = String(variety || "").trim().slice(0, 80);
  return updateJSON(`cropplan/${seasonId}.json`, { plan: {} }, (d) => {
    for (const raw of fieldIds) {
      const id = canonicalFieldId(raw);
      for (const k of Object.keys(d.plan)) if (canonicalFieldId(k) === id && k !== id) delete d.plan[k];
      if (!crop) delete d.plan[id];
      else d.plan[id] = { crop, variety: variety || null, by: user.name, at: new Date().toISOString() };
    }
    return d.plan;
  });
}

export async function getCropColours() {
  const s = await store();
  return (await s.getJSON("cropcolours.json"))?.data.colours || {};
}

export async function setCropColours(colours) {
  const clean = {};
  for (const [k, v] of Object.entries(colours || {})) {
    const key = String(k).trim().toLowerCase().slice(0, 60);
    if (key && /^#[0-9a-f]{6}$/i.test(v)) clean[key] = v.toLowerCase();
  }
  const s = await store();
  await s.setJSON("cropcolours.json", { colours: clean });
  return clean;
}

// ---------- names shown on the map (admin can rename; default is the Agworld name) ----------
export async function getFieldNames() {
  const s = await store();
  return remapKeys((await s.getJSON("fieldnames.json"))?.data.names || {});
}

export async function setFieldName(fieldId, label) {
  if (!fieldById(fieldId)) throw new Error("Unknown field");
  label = String(label || "").trim().slice(0, 40);
  return updateJSON("fieldnames.json", { names: {} }, (d) => {
    const id = canonicalFieldId(fieldId);
    if (label) d.names[id] = label; else delete d.names[id];
    return d.names;
  });
}
