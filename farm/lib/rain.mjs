// Rain gauges: your own gauges (and later, neighbours'), read by hand or sent in automatically.
// Readings follow the Bureau of Meteorology convention: the rain "for" a date is the 24 hours to
// 9 am that morning, so a gauge read at 7 am on the 12th is the 12th's rain.
import crypto from "node:crypto";
import { store, updateJSON } from "./store.mjs";
import { newId, farmToday } from "./records.mjs";

const GAUGES = "rain/gauges.json";
const SETTINGS = "rain/settings.json";
const readingsKey = (id) => `rain/readings/${id}.json`;
const sha = (s) => crypto.createHash("sha256").update(String(s)).digest("hex");
const str = (v, n = 200) => String(v ?? "").replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, n);
const isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ""));
const AU_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Sydney", year: "numeric", month: "2-digit", day: "2-digit" });
// rain day for a moment in time: anything after 9 am counts towards the next morning's reading
const rainDay = (t) => AU_DAY.format(new Date(t.getTime() + 15 * 3600e3));

export async function listGauges() {
  return (await (await store()).getJSON(GAUGES))?.data.gauges || [];
}

export async function saveGauge(g, user) {
  const clean = {
    id: g.id || newId("g"),
    name: str(g.name, 80),
    lat: Number(g.lat), lon: Number(g.lon),
    farm: str(g.farm, 60),
    externalId: str(g.externalId, 120) || null, // the gauge's own id/serial, for automatic readings
    notes: str(g.notes, 500),
  };
  if (!clean.name) throw new Error("Give the gauge a name");
  if (!(clean.lat > -45 && clean.lat < -9 && clean.lon > 110 && clean.lon < 155)) throw new Error("Put the gauge on the map first");
  return updateJSON(GAUGES, { gauges: [] }, (d) => {
    if (clean.externalId && d.gauges.some((x) => x.externalId === clean.externalId && x.id !== clean.id)) throw new Error("Another gauge already has that device id");
    const i = d.gauges.findIndex((x) => x.id === clean.id);
    if (i >= 0) d.gauges[i] = { ...d.gauges[i], ...clean, updatedBy: user.name, updatedAt: new Date().toISOString() };
    else d.gauges.push({ ...clean, createdBy: user.name, createdAt: new Date().toISOString() });
    return clean;
  });
}

export async function deleteGauge(id) {
  await updateJSON(GAUGES, { gauges: [] }, (d) => {
    const n = d.gauges.length;
    d.gauges = d.gauges.filter((x) => x.id !== id);
    if (d.gauges.length === n) throw new Error("Gauge not found");
  });
  await (await store()).delete(readingsKey(id)).catch(() => {});
}

export async function getReadings(id) {
  return (await (await store()).getJSON(readingsKey(id)))?.data.readings || [];
}

// One figure per gauge per rain day. By hand: the figure replaces what was there.
// Automatic feeds add each tip/report to the day's total unless they send a day total.
async function putReading(gaugeId, day, mm, how, by) {
  if (!isDay(day)) throw new Error("Pick a date");
  // by hand: up to this morning's reading. A gauge sending live tips after 9 am is already
  // filling tomorrow morning's total, so feeds may write one day ahead.
  const t = new Date(farmToday() + "T12:00:00Z");
  if (how !== "manual") t.setUTCDate(t.getUTCDate() + 1);
  if (day > t.toISOString().slice(0, 10)) throw new Error("That date hasn't happened yet");
  mm = Number(mm);
  if (!(mm >= 0 && mm < 1000)) throw new Error("Rain must be between 0 and 1000 mm");
  mm = Math.round(mm * 10) / 10;
  return updateJSON(readingsKey(gaugeId), { readings: [] }, (d) => {
    const i = d.readings.findIndex((r) => r.date === day);
    const old = i >= 0 ? d.readings[i] : null;
    const value = how === "add" && old ? Math.round((old.mm + mm) * 10) / 10 : mm;
    const r = { date: day, mm: value, by, at: new Date().toISOString(), source: how === "manual" ? "manual" : "auto" };
    if (i >= 0) d.readings[i] = r; else d.readings.push(r);
    d.readings.sort((a, b) => a.date.localeCompare(b.date));
    return r;
  });
}

export async function addReading(gaugeId, day, mm, user) {
  if (!(await listGauges()).some((g) => g.id === gaugeId)) throw new Error("Gauge not found");
  return putReading(gaugeId, day, mm, "manual", user.name);
}

export async function deleteReading(gaugeId, day) {
  return updateJSON(readingsKey(gaugeId), { readings: [] }, (d) => {
    const n = d.readings.length;
    d.readings = d.readings.filter((r) => r.date !== day);
    if (d.readings.length === n) throw new Error("Reading not found");
  });
}

// Totals per gauge between two rain days (inclusive), for the map.
export async function summary(from, to) {
  if (!isDay(from) || !isDay(to)) throw new Error("from and to must be dates");
  const gauges = await listGauges();
  const out = [];
  for (const g of gauges) {
    const all = await getReadings(g.id);
    const rs = all.filter((r) => r.date >= from && r.date <= to);
    const last = all.at(-1) || null;
    out.push({ id: g.id, total: Math.round(rs.reduce((t, r) => t + r.mm, 0) * 10) / 10, days: rs.length, last });
  }
  return out;
}

// ---------- automatic readings ----------
export async function getFeedSettings() {
  const cur = (await (await store()).getJSON(SETTINGS))?.data || {};
  return { configured: !!cur.tokenHash, createdAt: cur.createdAt || null, createdBy: cur.createdBy || null, lastReceivedAt: cur.lastReceivedAt || null };
}

export async function newFeedToken(user) {
  const token = "rg_" + crypto.randomBytes(24).toString("base64url");
  await updateJSON(SETTINGS, {}, (d) => { d.tokenHash = sha(token); d.createdAt = new Date().toISOString(); d.createdBy = user.name; });
  return token;
}

async function tokenOk(token) {
  const cur = (await (await store()).getJSON(SETTINGS))?.data;
  if (!cur?.tokenHash || !token) return false;
  const a = Buffer.from(sha(token)), b = Buffer.from(cur.tokenHash);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// POST /api/rain/feed  header x-rain-token, JSON:
//   { "gauge": "<device id or gauge id>", "mm": 2.4, "time": "2026-12-12T06:40:00+11:00", "kind": "add" | "day" }
// or { "readings": [ ...the same, up to 100 ] }.  "add" (default) adds to that rain day's total;
// "day" sets the day's total (for a gauge that reports its own 9 am figure).
export async function receiveFeed(req) {
  if (!(await tokenOk(req.headers.get("x-rain-token")))) return { status: 401, body: { error: "Wrong gauge feed code" } };
  let d;
  try { d = await req.json(); } catch { return { status: 400, body: { error: "Send JSON" } }; }
  const list = Array.isArray(d.readings) ? d.readings.slice(0, 100) : [d];
  const gauges = await listGauges();
  const results = [];
  for (const r of list) {
    const key = str(r.gauge, 120);
    const g = gauges.find((x) => x.externalId === key) || gauges.find((x) => x.id === key);
    if (!g) { results.push({ gauge: key, error: "No gauge with that device id. Add it on the map first." }); continue; }
    const t = r.time ? new Date(r.time) : new Date();
    if (isNaN(t)) { results.push({ gauge: key, error: "Bad time" }); continue; }
    const day = r.kind === "day" && isDay(r.date) ? r.date : rainDay(t);
    try { results.push({ gauge: key, ...(await putReading(g.id, day, r.mm, r.kind === "day" ? "day" : "add", "Gauge feed")) }); }
    catch (e) { results.push({ gauge: key, error: e.message }); }
  }
  await updateJSON(SETTINGS, {}, (s) => { s.lastReceivedAt = new Date().toISOString(); });
  return { status: 200, body: { results } };
}
