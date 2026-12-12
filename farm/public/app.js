// Whittaker Farm Records - front end. Plain JS, no build step.
const $ = (s, el = document) => el.querySelector(s);
// today's date on this device (not UTC: in NSW, UTC is still "yesterday" until 10 or 11 am)
function localDay(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const state = {
  user: null,
  fields: [],
  fieldById: new Map(),
  seasons: [],
  seasonId: localStorage.getItem("seasonId") || null,
  records: [],
  selectedFieldId: null,
  agg: "all",
  search: "",
  conversationId: localStorage.getItem("conversationId") || null,
  pendingFiles: [],
  inbox: [],
  chatBusy: false,
  labels: {},        // admin renames for map labels: fieldId -> name
  plan: {},          // crop plan for the season on screen: fieldId -> {crop, variety}
  cropColours: {},   // admin-chosen colours: crop (lower case) -> #rrggbb
};

// ---------- API ----------
const isPhone = () => matchMedia("(max-width: 860px)").matches;

async function api(path, opts = {}) {
  let res;
  try {
    res = await fetch(`/api/${path}`, {
      ...opts,
      headers: opts.body && !(opts.body instanceof FormData) ? { "content-type": "application/json", ...(opts.headers || {}) } : opts.headers,
      body: opts.body && !(opts.body instanceof FormData) ? JSON.stringify(opts.body) : opts.body,
    });
  } catch {
    setOffline(true);
    throw new Error(navigator.onLine ? "Couldn't reach the server. Try again in a moment." : "No signal. Saving works again once you're back in range.");
  }
  setOffline(res.headers.get("x-offline-copy") === "1");
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== "login" && path !== "setup") { showAuth(false); throw new Error(data.error || "Please log in"); }
  if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
  return data;
}

function toast(msg, ms = 3000) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.remove("hidden");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.add("hidden"), ms);
}

// ---------- formatting ----------
// soft, Agworld-style defaults; an admin can change any of them (More → Crop colours)
const CROP_COLOURS = {
  cotton: "#f06fa8", wheat: "#7fdcc6", barley: "#a8e6cf", chickpea: "#b8d98a", chickpeas: "#b8d98a",
  faba: "#6cc48a", "faba bean": "#6cc48a", "faba beans": "#6cc48a", canola: "#ffe873", sorghum: "#e8927c",
  corn: "#ffb37a", maize: "#ffb37a", mungbean: "#5fc9b8", mungbeans: "#5fc9b8", oats: "#cfe8b8",
  sunflower: "#ffd25c", fallow: "#e9ddb0", pasture: "#9ccc65",
};
function cropColour(crop) {
  if (!crop) return null;
  const k = crop.trim().toLowerCase();
  if (state.cropColours[k]) return state.cropColours[k];
  if (CROP_COLOURS[k]) return CROP_COLOURS[k];
  for (const [name, col] of Object.entries(CROP_COLOURS)) if (k.includes(name)) return col;
  let h = 0; for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return `hsl(${h} 60% 60%)`;
}
const TYPE_LABEL = { spray: "Spray", fertiliser: "Fertiliser", planting: "Planting", note: "Note", harvest: "Harvest / gin", document: "Document" };
const TYPE_ICON = { spray: "💧", fertiliser: "🌱", planting: "🌾", note: "📝", harvest: "🧺", document: "📁" };
const DOC_CATEGORIES = ["laser levelling", "soil test", "water", "map or plan", "agronomy report", "contract or invoice", "other"];
const measureText = (m) => `${esc(m.name)} <b>${esc(typeof m.value === "number" ? fmtNum(m.value) : m.value)}</b>${m.unit ? " " + esc(m.unit) : ""}`;
function fmtDate(d) {
  if (!d) return "";
  const dt = new Date(d + "T00:00:00");
  return dt.toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });
}
const fmtNum = (n) => (n === null || n === undefined || n === "" ? "" : Number(n).toLocaleString("en-AU", { maximumFractionDigits: 2 }));
// map name: an admin's rename, else the Agworld name, else the short name
const shortLabel = (f) => state.labels[f.id] || f.agworldNames?.[0] || f.name;
const fieldName = (f) => (f ? `${f.farm} ${shortLabel(f)}` : "Unknown field");
// fields that share one Agworld name (e.g. House + House 2) get one label, on the bigger piece
function sharedLabelHidden(f) {
  if (state.labels[f.id] || !f.agworldNames?.[0]) return false;
  const same = state.fields.filter((g) => !state.labels[g.id] && g.aggregation === f.aggregation && g.agworldNames?.[0] === f.agworldNames[0]);
  return same.length > 1 && same.reduce((a, b) => ((b.areaHa || 0) > (a.areaHa || 0) ? b : a)).id !== f.id;
}
const prodLine = (p) => `${esc(p.name)}${p.rate !== null && p.rate !== undefined ? ` <b>${fmtNum(p.rate)}</b> ${esc(p.unit || "")}` : ""}`;

// the crop in a field this season: the latest planting record, otherwise the crop plan
function seasonCrop(fieldId) {
  const plantings = state.records.filter((r) => r.fieldId === fieldId && r.type === "planting" && r.crop);
  plantings.sort((a, b) => b.date.localeCompare(a.date));
  if (plantings[0]) return plantings[0];
  const pl = state.plan[fieldId];
  return pl ? { crop: pl.crop, variety: pl.variety, planned: true } : null;
}
function lighten(hex, k) {
  const n = parseInt(hex.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (255 - v) * k));
  return `rgb(${c.join(",")})`;
}
const draftsFor = (fieldId) => state.records.filter((r) => r.type === "spray" && r.status === "draft" && (!fieldId || r.fieldId === fieldId));

// ---------- auth ----------
// Passwords are stretched here on the phone (PBKDF2, 210,000 rounds, salted with the email) and only
// the result is sent. The server stores a salted hash of that. Keep these numbers in step with lib/auth.mjs.
async function passwordKey(email, password, isNew) {
  password = String(password || "");
  if (isNew && password.length < 8) throw new Error("Password must be at least 8 characters");
  if (!crypto.subtle) throw new Error("This page needs a secure (https) connection");
  const enc = new TextEncoder();
  const base = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const salt = enc.encode("whittaker-farm-records:" + String(email || "").trim().toLowerCase());
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 210000 }, base, 256));
  return btoa(String.fromCharCode(...bits)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

let setupMode = false;
function showAuth(setup) {
  setupMode = setup;
  $("#app").classList.add("hidden");
  $("#auth").classList.remove("hidden");
  $("#setupCodeRow").classList.toggle("hidden", !setup);
  $("#setupNameRow").classList.toggle("hidden", !setup);
  $("#authIntro").textContent = setup ? "First-time setup: create the admin login. You need the setup code you were given." : "Log in to see the farm maps and records.";
  $("#authBtn").textContent = setup ? "Create admin login" : "Log in";
  $("#authForm [name=password]").autocomplete = setup ? "new-password" : "current-password";
}

$("#authForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  $("#authError").textContent = "";
  try {
    const d = setupMode
      ? await api("setup", { method: "POST", body: { code: f.get("code"), name: f.get("name"), email: f.get("email"), passwordKey: await passwordKey(f.get("email"), f.get("password"), true) } })
      : await api("login", { method: "POST", body: { email: f.get("email"), passwordKey: await passwordKey(f.get("email"), f.get("password")) } });
    state.user = d.user;
    e.target.reset();
    await start();
  } catch (err) {
    $("#authError").textContent = err.message;
  }
});

// ---------- map ----------
let map, layerById = new Map(), labelById = new Map();

function initMap() {
  map = L.map("map", { zoomControl: true, attributionControl: true, preferCanvas: false });
  L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
    maxZoom: 19, maxNativeZoom: 18,
    attribution: "Imagery © Esri, Maxar, Earthstar Geographics",
  }).addTo(map);
  // the Claude preview can't load map tiles, so it carries its own satellite photo of each farm
  for (const s of window.PREVIEW_SATELLITE || []) {
    L.imageOverlay(s.url, s.bounds, { attribution: `Copernicus Sentinel-2, ${s.date}` }).addTo(map);
  }

  for (const f of state.fields) {
    const layer = L.geoJSON(f.geometry, { style: () => fieldStyle(f) });
    layer.on("click", (e) => { if (rainMapTap(e.latlng)) return; selectField(f.id, { pan: false }); if (ndvi.on) ndviTapValue(e.latlng, f); });
    layer.addTo(map);
    layerById.set(f.id, layer);
    const label = L.tooltip({ permanent: true, direction: "center", className: "field-label", interactive: false })
      .setLatLng(f.centroid).setContent(labelHtml(f));
    label.addTo(map);
    labelById.set(f.id, label);
  }

  const tools = document.createElement("div");
  tools.className = "map-tools";
  tools.innerHTML = `<button class="btn small" data-zoom="Wingfield" title="Wingfield Aggregation">Wingfield</button><button class="btn small" data-zoom="Killowen" title="Killowen Aggregation">Killowen</button>`;
  $(".map-wrap").appendChild(tools);
  tools.addEventListener("click", (e) => {
    const z = e.target.closest("button")?.dataset.zoom;
    if (!z) return;
    if (z === "me") return locateMe();
    zoomTo(state.fields.filter((f) => f.aggregation === z));
  });

  // names show at every normal zoom; smaller when zoomed out, hidden only when the whole district is in view
  const setFar = () => { const z = map.getZoom(); $(".map-wrap").classList.toggle("far", z < 12); $(".map-wrap").classList.toggle("mid", z >= 12 && z < 14); };
  map.on("zoomend", setFar);
  map.on("click", (e) => rainMapTap(e.latlng));
  map.on("moveend", () => { const c = map.getCenter(); localStorage.setItem("mapView", JSON.stringify([c.lat, c.lng, map.getZoom()])); });
  const saved = JSON.parse(localStorage.getItem("mapView") || "null");
  if (saved) map.setView([saved[0], saved[1]], saved[2]);
  else zoomTo(state.fields.filter((f) => f.aggregation === "Wingfield"));
  setFar();
}

function zoomTo(fields) {
  const b = L.latLngBounds([]);
  for (const f of fields) b.extend(layerById.get(f.id).getBounds());
  if (b.isValid()) map.fitBounds(b, { padding: [30, 30] });
}

let meMarker;
// ray casting on [lng, lat] rings
function inRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function inPolygon(x, y, rings) { return inRing(x, y, rings[0]) && !rings.slice(1).some((h) => inRing(x, y, h)); }
function fieldAt(lat, lng) {
  for (const f of state.fields) {
    if (f.placeholder || !f.geometry) continue;
    const g = f.geometry;
    const polys = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
    if (polys.some((rings) => inPolygon(lng, lat, rings))) return f;
  }
  return null;
}

$("#locateBtn").addEventListener("click", () => locateMe());
function locateMe() {
  if (!navigator.geolocation) return toast("This device can't share its location");
  toast("Finding you…", 8000);
  navigator.geolocation.getCurrentPosition((pos) => {
    const { latitude: lat, longitude: lng } = pos.coords;
    const ll = [lat, lng];
    if (meMarker) meMarker.setLatLng(ll); else meMarker = L.circleMarker(ll, { radius: 9, color: "#fff", weight: 3, fillColor: "#1e88e5", fillOpacity: 1, interactive: false }).addTo(map);
    $("#locateBtn").classList.add("active");
    const f = fieldAt(lat, lng);
    if (f) {
      toast(`You're in ${fieldName(f)}`);
      selectField(f.id, { pan: false });
    } else {
      toast("You're not inside any field boundary");
    }
    map.setView(ll, Math.max(map.getZoom(), 15), { animate: false });
    keepVisible(L.latLng(ll));
  }, (err) => toast(err.code === 1 ? "Location is turned off for this site. iPhone: Settings → Privacy → Location Services → Safari Websites." : "Couldn't get your location"),
  { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 });
}

function fieldStyle(f) {
  const p = seasonCrop(f.id);
  const col = cropColour(p?.crop);
  const selected = state.selectedFieldId === f.id;
  if (ndvi.on) return { color: selected ? "#ffeb3b" : "#000000", weight: selected ? 4 : 3, opacity: 1, dashArray: f.placeholder ? "5 5" : null, fillOpacity: 0, fillColor: "#000" };
  return {
    color: selected ? "#ffeb3b" : col ? lighten(col, 0.55) : "rgba(255,255,255,.85)",
    weight: selected ? 4 : 1.5,
    opacity: 1,
    dashArray: f.placeholder ? "5 5" : null,
    fillColor: col || "#ffffff",
    fillOpacity: col ? 0.55 : 0.06,
  };
}

function labelHtml(f) {
  if (sharedLabelHidden(f)) return "";
  if (ndvi.on) { const v = ndviMean(f.id); return `${esc(shortLabel(f))}${v !== null ? `<small>${v.toFixed(2)}</small>` : ""}`; }
  // a draft rec waiting: a small drop after the name (an outline made the fields look messy)
  return esc(shortLabel(f)) + (draftsFor(f.id).length ? ' <span class="draft-dot" title="Draft rec waiting">💧</span>' : "");
}

function refreshMap() {
  for (const f of state.fields) {
    layerById.get(f.id).setStyle(fieldStyle(f));
    labelById.get(f.id).setContent(labelHtml(f));
  }
  // if nothing has a crop this season, say so (otherwise the fields just look blank)
  const none = !ndvi.on && !state.fields.some((f) => seasonCrop(f.id));
  const tip = $("#noCropTip");
  tip.classList.toggle("hidden", !none);
  if (none) {
    const season = state.seasons.find((s) => s.id === state.seasonId);
    tip.innerHTML = `No crops set for ${esc(season?.name || "this season")} yet, so fields aren't coloured.${state.user?.role === "admin" ? ' <button class="link-btn" data-act="setcrops">Set crops</button>' : ""}`;
  }
}

// ---------- sidebar ----------
function fieldMatches(f) {
  if (state.agg !== "all" && f.aggregation !== state.agg) return false;
  const q = state.search.trim().toLowerCase();
  if (!q) return true;
  const hay = [f.name, shortLabel(f), f.farm, f.opsName, ...(f.agworldNames || []), ...(f.formerNames || []), seasonCrop(f.id)?.crop || ""].join(" ").toLowerCase();
  return q.split(/\s+/).every((w) => hay.includes(w));
}

function renderSidebar() {
  const list = $("#fieldList");
  const byFarm = new Map();
  for (const f of state.fields.filter(fieldMatches)) {
    if (!byFarm.has(f.farm)) byFarm.set(f.farm, []);
    byFarm.get(f.farm).push(f);
  }
  let html = "", lastAgg = null;
  for (const [farm, fields] of byFarm) {
    const agg = fields[0].aggregation;
    if (agg !== lastAgg) {
      const aggHa = state.fields.filter((f) => f.aggregation === agg && !f.placeholder).reduce((t, f) => t + (f.areaHa || 0), 0);
      html += `<div class="agg-head"><span>${esc(agg)} Aggregation</span><span>${fmtNum(Math.round(aggHa))} ha</span></div>`;
      lastAgg = agg;
    }
    const ha = fields.reduce((s, f) => s + (f.placeholder ? 0 : f.areaHa || 0), 0);
    html += `<div class="farm-head"><span>${esc(farm)}</span><span>${ha ? fmtNum(Math.round(ha)) + " ha" : ""}</span></div>`;
    for (const f of fields) {
      const p = seasonCrop(f.id);
      const col = cropColour(p?.crop);
      html += `<div class="field-row ${state.selectedFieldId === f.id ? "on" : ""}" data-id="${esc(f.id)}">
        <span class="swatch" style="background:${col || "transparent"}"></span>
        <span class="name">${esc(shortLabel(f))}</span>
        <span class="crop">${p ? esc(p.crop + (p.variety ? " · " + p.variety : "")) : f.placeholder ? "placeholder" : ""}</span>
        ${draftsFor(f.id).length ? '<span class="draft-dot" title="Draft spray rec waiting"></span>' : ""}
        <span class="ha">${fmtNum(f.areaHa)} ha</span>
      </div>`;
    }
  }
  list.innerHTML = html || '<p class="empty" style="padding:12px">No fields match.</p>';

  // legend: crops this season with their hectares, like Agworld's crop summary
  const haByCrop = new Map();
  for (const f of state.fields) {
    const p = seasonCrop(f.id);
    if (p) haByCrop.set(p.crop, (haByCrop.get(p.crop) || 0) + (f.areaHa || 0));
  }
  const crops = [...haByCrop.entries()].sort((a, b) => b[1] - a[1]);
  const edit = state.user.role === "admin" ? '<button class="link-btn" data-legend="plan">Edit crops</button>' : "";
  $("#legend").innerHTML = crops.length
    ? crops.map(([c, ha]) => `<span><i class="swatch" style="background:${cropColour(c)}"></i>${esc(c)} <b>${fmtNum(Math.round(ha))} ha</b></span>`).join("") + '<span>💧 draft rec</span>' + edit
    : `<span>No crops set for this season yet.</span>${edit}`;

  const n = draftsFor().length + state.inbox.length;
  $("#draftCount").textContent = n;
  $("#draftCount").classList.toggle("zero", n === 0);
  $("#tabDraftCount").textContent = n;
  $("#tabDraftCount").classList.toggle("hidden", n === 0);
}

$("#fieldList").addEventListener("click", (e) => {
  const row = e.target.closest(".field-row");
  if (row) { if (isPhone()) setTab("map"); selectField(row.dataset.id, { pan: true }); }
});
$("#fieldSearch").addEventListener("input", (e) => { state.search = e.target.value; renderSidebar(); });
$("#aggTabs").addEventListener("click", (e) => {
  const agg = e.target.dataset.agg;
  if (!agg) return;
  state.agg = agg;
  $$("#aggTabs button").forEach((b) => b.classList.toggle("on", b.dataset.agg === agg));
  renderSidebar();
  if (agg !== "all") zoomTo(state.fields.filter((f) => f.aggregation === agg));
});

// ---------- field panel ----------
function selectField(id, { pan }) {
  const prev = state.selectedFieldId;
  state.selectedFieldId = id;
  if (prev && layerById.get(prev)) layerById.get(prev).setStyle(fieldStyle(state.fieldById.get(prev)));
  const f = state.fieldById.get(id);
  layerById.get(id).setStyle(fieldStyle(f));
  layerById.get(id).bringToFront();
  renderSidebar();
  renderPanel();
  map.invalidateSize();
  const bounds = layerById.get(id).getBounds();
  if (pan) {
    if (isPhone()) map.fitBounds(bounds, { paddingTopLeft: [20, 70], paddingBottomRight: [20, sheetPx() + 20], maxZoom: 16 });
    else map.fitBounds(bounds, { padding: [60, 60], maxZoom: 16 });
  } else keepVisible(bounds.getCenter());
}

// on a phone, nudge the map so a point isn't hidden under the sheet
function keepVisible(latlng) {
  if (!isPhone()) return;
  const pt = map.latLngToContainerPoint(latlng);
  const h = map.getSize().y;
  const visibleBottom = h - sheetPx();
  if (pt.y > visibleBottom - 30 || pt.y < 60) map.panBy([0, pt.y - (60 + visibleBottom) / 2]);
}

function closePanel() {
  const prev = state.selectedFieldId;
  state.selectedFieldId = null;
  if (prev) layerById.get(prev).setStyle(fieldStyle(state.fieldById.get(prev)));
  $("#panel").classList.add("hidden");
  $("#panel").dataset.field = "";
  liftCornerButtons(0);
  renderSidebar();
  map?.invalidateSize();
}

function recordHtml(r) {
  const isDraft = r.status === "draft";
  const admin = state.user.role === "admin";
  let title = TYPE_LABEL[r.type];
  if (r.type === "spray") title = isDraft ? "Spray rec" : "Sprayed";
  const date = isDraft ? r.date : (r.actual?.date || r.date);
  const lines = [];
  if (r.type === "planting") {
    lines.push(`<b>${esc(r.crop)}</b>${r.variety ? " · " + esc(r.variety) : ""}`);
    if (r.rate !== null) lines.push(`<span class="k">Rate</span> ${fmtNum(r.rate)} ${esc(r.rateUnit)}`);
  }
  if (r.type === "harvest" || r.type === "document") {
    if (r.title) lines.push(`<b>${esc(r.title)}</b>`);
    const bits = [r.type === "document" && r.category, r.crop && `${r.crop}${r.variety ? " · " + r.variety : ""}`, r.provider, r.areaHa !== null && r.areaHa !== undefined && `${fmtNum(r.areaHa)} ha`].filter(Boolean).map(esc);
    if (bits.length) lines.push(bits.join(" · "));
    if (r.measures?.length) lines.push(`<span class="measures">${r.measures.map((m) => `<span>${measureText(m)}</span>`).join("")}</span>`);
  }
  if (r.type === "spray" && !isDraft && r.actual) {
    for (const p of r.actual.products) lines.push(`<span class="prod">${prodLine(p)}</span>`);
    const bits = [];
    if (r.actual.waterRate !== null) bits.push(`${fmtNum(r.actual.waterRate)} L/ha water`);
    if (r.actual.areaHa !== null) bits.push(`${fmtNum(r.actual.areaHa)} ha`);
    if (r.actual.operator) bits.push(esc(r.actual.operator));
    if (r.actual.rig) bits.push(esc(r.actual.rig));
    if (bits.length) lines.push(bits.join(" · "));
    if (r.actual.weather) lines.push(`<span class="k">Weather</span> ${esc(r.actual.weather)}`);
    if (r.target) lines.push(`<span class="k">Target</span> ${esc(r.target)}`);
    lines.push(`<span class="planned">Rec ${fmtDate(r.date)}${r.agronomist ? " by " + esc(r.agronomist) : ""}${r.recNumber ? " (#" + esc(r.recNumber) + ")" : ""}</span>`);
  } else if (r.type === "spray" || r.type === "fertiliser") {
    for (const p of r.products) lines.push(`<span class="prod">${prodLine(p)}</span>`);
    const bits = [];
    if (r.waterRate !== null) bits.push(`${fmtNum(r.waterRate)} L/ha water`);
    if (r.method) bits.push(esc(r.method));
    if (r.areaHa !== null) bits.push(`${fmtNum(r.areaHa)} ha`);
    if (r.operator) bits.push(esc(r.operator));
    if (r.cost) bits.push(`$${r.cost.toLocaleString("en-AU", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
    if (bits.length) lines.push(bits.join(" · "));
    if (r.target) lines.push(`<span class="k">Target</span> ${esc(r.target)}`);
    if (r.agronomist || r.recNumber) lines.push(`<span class="k">Rec</span> ${esc(r.agronomist)}${r.recNumber ? " #" + esc(r.recNumber) : ""}`);
  }
  if (r.notes) lines.push(esc(r.notes));
  if (r.actual?.notes) lines.push(esc(r.actual.notes));
  const files = (r.files || []).map((f) => `<a class="file" href="/api/${esc(f.key)}" target="_blank" rel="noopener">📄 ${esc(f.name)}</a>`).join(" ");
  const meta = [
    r.createdBy ? `Added by ${esc(r.createdBy)}` : "",
    r.completedBy ? `marked done by ${esc(r.completedBy)}` : "",
    r.source?.kind === "pdf" || r.source?.kind === "chat" ? '<span class="badge viachat">via chat</span>' : "",
    r.source?.kind === "agworld" ? '<span class="badge agworld">from Agworld</span>' : "",
  ].filter(Boolean).join(" · ");
  const btns = [];
  if (isDraft && admin) btns.push(`<button class="btn small primary" data-act="complete" data-id="${r.id}">Mark sprayed</button>`);
  if (admin) btns.push(`<button class="btn small" data-act="edit" data-id="${r.id}">Edit</button>`, `<button class="btn small danger" data-act="delete" data-id="${r.id}">Delete</button>`);
  return `<div class="rec ${isDraft ? "draft" : ""}">
    <div class="rec-top"><span>${TYPE_ICON[r.type]}</span><span class="rec-type">${title}</span>${isDraft ? '<span class="badge draft">Draft</span>' : ""}<span class="rec-date">${fmtDate(date)}</span></div>
    <div class="rec-body">${lines.join("<br>")}</div>
    ${files ? `<div class="rec-meta">${files}</div>` : ""}
    ${meta ? `<div class="rec-meta">${meta}</div>` : ""}
    ${btns.length ? `<div class="rec-btns">${btns.join("")}</div>` : ""}
  </div>`;
}

function renderPanel() {
  const f = state.fieldById.get(state.selectedFieldId);
  if (!f) return;
  const panel = $("#panel");
  const recs = state.records.filter((r) => r.fieldId === f.id && r.type !== "document");
  const drafts = recs.filter((r) => r.status === "draft");
  const done = recs.filter((r) => r.status !== "draft").sort((a, b) => (b.actual?.date || b.date).localeCompare(a.actual?.date || a.date));
  const p = seasonCrop(f.id);
  const admin = state.user.role === "admin";
  const lbl = shortLabel(f);
  const aliases = [lbl !== f.name && `Site: ${f.name}`, f.opsName && `Ops: ${f.opsName}`, f.agworldNames?.length && !(f.agworldNames.length === 1 && f.agworldNames[0] === lbl) && `Agworld: ${f.agworldNames.join(", ")}`, f.formerNames?.length && `includes old ${f.formerNames.join(", ")}`].filter(Boolean).join(" · ");
  const season = state.seasons.find((s) => s.id === state.seasonId);
  const scrollTop = panel.dataset.field === f.id ? ($(".panel-scroll", panel)?.scrollTop || 0) : 0;
  const wasOpen = !panel.classList.contains("hidden");
  panel.innerHTML = `
    <div class="sheet-grab" aria-hidden="true"></div>
    <div class="panel-head">
      <button class="icon-btn close" data-act="close" aria-label="Close">✕</button>
      <h2><span class="swatch" style="background:${cropColour(p?.crop) || "transparent"}"></span>${esc(fieldName(f))}</h2>
      <div class="sub">${fmtNum(f.areaHa)} ha${f.placeholder ? " · placeholder, no real boundary" : ""}${aliases ? " · " + esc(aliases) : ""}${admin ? ' · <button class="link-btn" data-act="rename">Rename</button>' : ""}</div>
      <div class="crop-line">${p ? `<b>${esc(p.crop)}</b>${p.variety ? " · " + esc(p.variety) : ""}${p.planned ? ' <span class="muted">· crop plan</span>' : ` · planted ${fmtDate(p.date)}`}` : `<span class="muted">No crop set for ${esc(season?.name || "this season")}</span>`}${admin ? ` <button class="link-btn" data-act="setcrop">${p ? "Change" : "Set crop"}</button>` : ""}</div>
    </div>
    <div class="panel-scroll">
    <div class="actions">
      <button class="btn small" data-act="add" data-type="spray-draft">+ Spray rec</button>
      ${admin ? `<button class="btn small" data-act="add" data-type="spray-actual">+ Spray done</button>
      <button class="btn small" data-act="add" data-type="fertiliser">+ Fertiliser</button>
      <button class="btn small" data-act="add" data-type="planting">+ Planting</button>` : ""}
      <button class="btn small" data-act="add" data-type="note">+ Note</button>
      <button class="btn small" data-act="add" data-type="document">+ Document</button>
      ${admin ? '<button class="btn small" data-act="add" data-type="harvest">+ Harvest / gin</button>' : ""}
      <button class="btn small" data-act="ask">💬 Ask about ${esc(shortLabel(f))}</button>
    </div>
    <div class="section" id="healthSection" hidden></div>
    <div class="section">
      <h3>Draft recs waiting (${drafts.length})</h3>
      ${drafts.length ? drafts.map(recordHtml).join("") : '<div class="empty">None.</div>'}
    </div>
    <div class="section">
      <h3>${esc(season?.name || "Season")} records (${done.length})</h3>
      ${done.length ? done.map(recordHtml).join("") : '<div class="empty">Nothing recorded yet this season.</div>'}
    </div>
    <div class="section" id="docSection">
      <h3>Documents and plans (all seasons)</h3>
      <div class="empty">Loading…</div>
    </div>
    </div>`;
  panel.classList.remove("hidden");
  $(".panel-scroll", panel).scrollTop = scrollTop;
  if (!wasOpen) setSheet("half");
  else if (panel.dataset.field !== f.id && panel.classList.contains("peek")) setSheet("half");
  panel.dataset.field = f.id;
  renderHealth(f);
  renderDocs(f);
}

// documents (levelling plans, soil tests…) belong to the field more than the season, so list every season's
async function renderDocs(f) {
  const el = () => (state.selectedFieldId === f.id ? $("#docSection") : null);
  let recs;
  try { ({ records: recs } = await api(`fields/${encodeURIComponent(f.id)}/documents`)); }
  catch { recs = state.records.filter((r) => r.fieldId === f.id && r.type === "document"); }
  state.fieldDocs = recs;
  const box = el();
  if (!box) return;
  const seasonName = (id) => state.seasons.find((s) => s.id === id)?.name || "";
  box.innerHTML = `<h3>Documents and plans (all seasons, ${recs.length})</h3>${recs.length
    ? recs.map((r) => recordHtml(r).replace('<span class="rec-date">', `<span class="rec-season">${esc(seasonName(r.seasonId))}</span><span class="rec-date">`)).join("")
    : '<div class="empty">None yet. Add one with <b>+ Document</b>, or drop it in the chat.</div>'}`;
}

// keep the locate/NDVI buttons just above the field sheet on phones (hidden when the sheet is full)
function liftCornerButtons(px) {
  const el = $("#cornerBtns"), lg = $("#ndviLegend");
  if (!isPhone() || px === 0) { el.style.bottom = lg.style.bottom = lg.style.right = ""; el.classList.remove("hidden", "row"); lg.classList.remove("lifted-off"); return; }
  if (px < 0) { el.classList.add("hidden"); lg.classList.add("lifted-off"); return; }
  el.classList.remove("hidden"); lg.classList.remove("lifted-off");
  el.classList.add("row"); // side by side, so they stay clear of the NDVI date strip
  el.style.bottom = lg.style.bottom = px + 12 + "px";
  lg.style.right = "146px";
}

// ---------- bottom sheet (phones) ----------
let sheetState = "half";
function sheetHeights() {
  const H = $(".main").clientHeight;
  const head = $("#panel .panel-head");
  const peek = Math.min(H * 0.4, (head ? head.offsetHeight : 90) + 22);
  return { peek, half: Math.round(H * 0.5), full: H - 8, H };
}
function sheetPx() {
  if (!isPhone() || $("#panel").classList.contains("hidden")) return 0;
  return $("#panel").getBoundingClientRect().height;
}
function setSheet(which) {
  const panel = $("#panel");
  if (!isPhone()) { panel.style.removeProperty("--sheet-h"); return; }
  sheetState = which;
  panel.style.setProperty("--sheet-h", sheetHeights()[which] + "px");
  liftCornerButtons(which === "full" ? -1 : sheetHeights()[which]);
  panel.classList.toggle("peek", which === "peek");
}
(function sheetDrag() {
  const panel = $("#panel");
  let startY = 0, startH = 0, lastY = 0, lastT = 0, v = 0, dragging = false, moved = false;
  panel.addEventListener("pointerdown", (e) => {
    if (!isPhone() || !e.target.closest(".sheet-grab, .panel-head") || e.target.closest("button")) return;
    dragging = true; moved = false;
    startY = lastY = e.clientY; lastT = e.timeStamp; v = 0;
    startH = panel.getBoundingClientRect().height;
    panel.setPointerCapture(e.pointerId);
  });
  panel.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dy = e.clientY - startY;
    if (Math.abs(dy) > 4) { moved = true; panel.classList.add("dragging"); }
    if (!moved) return;
    const { full } = sheetHeights();
    panel.style.setProperty("--sheet-h", Math.max(60, Math.min(full, startH - dy)) + "px");
    const dt = e.timeStamp - lastT;
    if (dt > 0) v = (e.clientY - lastY) / dt; // px/ms, + is downwards
    lastY = e.clientY; lastT = e.timeStamp;
  });
  const end = () => {
    if (!dragging) return;
    dragging = false;
    panel.classList.remove("dragging");
    if (!moved) { // a tap on the handle/header cycles peek -> half -> full
      setSheet(sheetState === "peek" ? "half" : sheetState === "half" ? "full" : "half");
      return;
    }
    const h = panel.getBoundingClientRect().height;
    const hs = sheetHeights();
    if (h < hs.peek - 40 || (v > 1.2 && sheetState === "peek")) return closePanel();
    let target;
    if (v > 0.6) target = h > hs.half ? "half" : "peek";
    else if (v < -0.6) target = h < hs.half ? "half" : "full";
    else target = ["peek", "half", "full"].reduce((a, b) => (Math.abs(hs[b] - h) < Math.abs(hs[a] - h) ? b : a));
    setSheet(target);
  };
  panel.addEventListener("pointerup", end);
  panel.addEventListener("pointercancel", end);
})();

$("#panel").addEventListener("click", async (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const act = b.dataset.act;
  const rec = state.records.find((r) => r.id === b.dataset.id) || (state.fieldDocs || []).find((r) => r.id === b.dataset.id);
  if (act === "close") return closePanel();
  if (act === "setcrop") return openCropPlan([state.selectedFieldId]);
  if (act === "rename") return openRename(state.fieldById.get(state.selectedFieldId));
  if (act === "add") return openRecordForm({ kind: b.dataset.type, fieldIds: [state.selectedFieldId] });
  if (act === "ask") { openChat(); $("#chatText").value = `What's been done on ${fieldName(state.fieldById.get(state.selectedFieldId))} this season?`; return; }
  if (act === "complete" && rec) return openCompleteForm(rec);
  if (act === "edit" && rec) return openRecordForm({ record: rec });
  if (act === "delete" && rec) {
    if (!confirm(`Delete this ${TYPE_LABEL[rec.type].toLowerCase()} record on ${fieldName(state.fieldById.get(rec.fieldId))}? This can't be undone.`)) return;
    try { await api(`records/${rec.id}?season=${encodeURIComponent(rec.seasonId)}`, { method: "DELETE" }); toast("Deleted"); await loadRecords(); }
    catch (err) { toast(err.message); }
  }
});

// ---------- modal forms ----------
const modal = $("#modal");
const modalForm = $("#modalForm");
function openModal(html, onSubmit) {
  modalForm.innerHTML = html;
  modalForm.onsubmit = async (e) => {
    e.preventDefault();
    if (e.submitter?.value === "cancel") return modal.close();
    const errEl = $(".error", modalForm);
    if (errEl) errEl.textContent = "";
    const btn = e.submitter;
    if (btn) btn.disabled = true;
    try { const keep = await onSubmit(new FormData(modalForm), e.submitter?.value); if (!keep) modal.close(); }
    catch (err) { if (errEl) errEl.textContent = err.message; else toast(err.message); }
    finally { if (btn) btn.disabled = false; }
  };
  modal.showModal();
}

function productRows(products, n = 3) {
  const list = [...(products || [])];
  while (list.length < n) list.push({ name: "", rate: "", unit: "L/ha" });
  return list.map((p, i) => `<div class="row3">
    <label>${i === 0 ? "Product" : ""}<input name="p_name" value="${esc(p.name)}" list="productList"></label>
    <label>${i === 0 ? "Rate" : ""}<input name="p_rate" type="number" step="any" inputmode="decimal" value="${esc(p.rate ?? "")}"></label>
    <label>${i === 0 ? "Unit" : ""}<input name="p_unit" value="${esc(p.unit || "")}" list="unitList"></label>
    <span></span></div>`).join("") + `<button type="button" class="btn small" data-addprod>+ Another product</button>`;
}
function measureRows(list, n = 3) {
  const rows = [...(list || [])];
  while (rows.length < n) rows.push({ name: "", value: "", unit: "" });
  return `<label>Figures</label>` + rows.map((m) => `<div class="row3">
    <input name="m_name" value="${esc(m.name)}" placeholder="e.g. Micronaire" aria-label="Figure">
    <input name="m_value" value="${esc(m.value ?? "")}" aria-label="Value">
    <input name="m_unit" value="${esc(m.unit || "")}" placeholder="unit" aria-label="Unit">
    <span></span></div>`).join("") + `<button type="button" class="btn small" data-addmeasure>+ Another figure</button>`;
}
function readMeasures(fd) {
  const n = fd.getAll("m_name"), v = fd.getAll("m_value"), u = fd.getAll("m_unit");
  return n.map((name, i) => ({ name: name.trim(), value: v[i].trim(), unit: u[i].trim() })).filter((m) => m.name && m.value);
}
function readProducts(fd) {
  const names = fd.getAll("p_name"), rates = fd.getAll("p_rate"), units = fd.getAll("p_unit");
  return names.map((name, i) => ({ name: name.trim(), rate: rates[i] === "" ? null : Number(rates[i]), unit: units[i].trim() })).filter((p) => p.name);
}
modalForm.addEventListener("click", (e) => {
  if (e.target.matches("[data-addmeasure]")) {
    const tmp = document.createElement("div");
    tmp.innerHTML = measureRows([{ name: "", value: "", unit: "" }], 1).replace(/^<label>Figures<\/label>/, "");
    e.target.before(tmp.firstElementChild);
  }
  if (e.target.matches("[data-addprod]")) {
    const tmp = document.createElement("div");
    tmp.innerHTML = productRows([{ name: "", rate: "", unit: "" }], 1);
    e.target.before(tmp.firstElementChild);
  }
});

function knownProducts() {
  const s = new Set();
  for (const r of state.records) for (const p of [...(r.products || []), ...(r.actual?.products || [])]) s.add(p.name);
  return [...s].sort();
}
const datalists = () => `
  <datalist id="productList">${knownProducts().map((p) => `<option value="${esc(p)}">`).join("")}</datalist>
  <datalist id="unitList"><option value="L/ha"><option value="mL/ha"><option value="g/ha"><option value="kg/ha"><option value="% v/v"></datalist>
  <datalist id="cropList">${["Cotton", "Wheat", "Barley", "Chickpea", "Faba bean", "Canola", "Sorghum", "Corn", "Mungbean", "Fallow"].map((c) => `<option value="${c}">`).join("")}</datalist>`;

function fieldPicker(selected) {
  return `<label>Field(s)</label><div class="field-picks">${state.fields.map((f) =>
    `<label><input type="checkbox" name="fieldIds" value="${esc(f.id)}" ${selected.includes(f.id) ? "checked" : ""}>${esc(fieldName(f))}</label>`).join("")}</div>`;
}

function openRecordForm({ kind, fieldIds = [], record }) {
  const editing = !!record;
  if (editing) kind = record.type === "spray" ? (record.status === "draft" ? "spray-draft" : "spray-actual") : record.type;
  const r = record || {};
  const today = localDay();
  const titles = { "spray-draft": "Spray rec (draft)", "spray-actual": "Spray done", fertiliser: "Fertiliser", planting: "Planting", note: "Note", harvest: "Harvest / gin result", document: "Document" };
  const a = r.actual || {};
  let body = "";
  if (kind === "planting") body = `
    <div class="row"><label>Crop<input name="crop" value="${esc(r.crop)}" list="cropList" required></label><label>Variety<input name="variety" value="${esc(r.variety)}"></label></div>
    <div class="row"><label>Date planted<input name="date" type="date" value="${esc(r.date || today)}" required></label><label>Seeding rate<input name="rate" type="number" step="any" value="${esc(r.rate ?? "")}"></label></div>
    <label>Rate unit<input name="rateUnit" value="${esc(r.rateUnit || "kg/ha")}"></label>`;
  if (kind === "spray-draft") body = `
    <div class="row"><label>Rec date<input name="date" type="date" value="${esc(r.date || today)}" required></label><label>Agronomist<input name="agronomist" value="${esc(r.agronomist)}"></label></div>
    <div class="row"><label>Rec number<input name="recNumber" value="${esc(r.recNumber)}"></label><label>Water rate (L/ha)<input name="waterRate" type="number" step="any" value="${esc(r.waterRate ?? "")}"></label></div>
    <label>Target<input name="target" value="${esc(r.target)}" placeholder="e.g. fleabane, aphids, defoliation"></label>
    ${productRows(r.products)}`;
  if (kind === "spray-actual") body = `
    <div class="row"><label>Date sprayed<input name="a_date" type="date" value="${esc(a.date || r.date || today)}" required></label><label>Area (ha)<input name="a_areaHa" type="number" step="any" value="${esc(a.areaHa ?? "")}"></label></div>
    <div class="row"><label>Operator<input name="a_operator" value="${esc(a.operator)}"></label><label>Rig<input name="a_rig" value="${esc(a.rig)}"></label></div>
    <div class="row"><label>Water rate (L/ha)<input name="a_waterRate" type="number" step="any" value="${esc(a.waterRate ?? "")}"></label><label>Weather<input name="a_weather" value="${esc(a.weather)}" placeholder="wind, temp, delta T"></label></div>
    <label>Target<input name="target" value="${esc(r.target)}"></label>
    ${productRows(a.products?.length ? a.products : r.products)}`;
  if (kind === "fertiliser") body = `
    <div class="row"><label>Date<input name="date" type="date" value="${esc(r.date || today)}" required></label><label>Method<input name="method" value="${esc(r.method)}" placeholder="e.g. water-run, side-dress"></label></div>
    <label>Area (ha)<input name="areaHa" type="number" step="any" value="${esc(r.areaHa ?? "")}"></label>
    ${productRows(r.products?.length ? r.products : [{ name: "", rate: "", unit: "kg/ha" }])}`;
  if (kind === "note") body = `<label>Date<input name="date" type="date" value="${esc(r.date || today)}" required></label>`;
  if (kind === "document") body = `
    <label>Title<input name="title" value="${esc(r.title)}" placeholder="e.g. Laser levelling design" required></label>
    <div class="row"><label>Type<select name="category">${DOC_CATEGORIES.map((c) => `<option ${c === (r.category || "other") ? "selected" : ""}>${c}</option>`).join("")}</select></label><label>Date on it<input name="date" type="date" value="${esc(r.date || today)}" required></label></div>
    <label>From (surveyor, lab, company)<input name="provider" value="${esc(r.provider)}"></label>
    ${measureRows(r.measures)}`;
  if (kind === "harvest") body = `
    <div class="row"><label>Crop<input name="crop" value="${esc(r.crop)}" list="cropList" required></label><label>Variety<input name="variety" value="${esc(r.variety)}"></label></div>
    <div class="row"><label>Date (ginned / delivered)<input name="date" type="date" value="${esc(r.date || today)}" required></label><label>Area (ha)<input name="areaHa" type="number" step="any" value="${esc(r.areaHa ?? "")}"></label></div>
    <label>Gin or buyer<input name="provider" value="${esc(r.provider)}"></label>
    ${measureRows(r.measures?.length ? r.measures : [{ name: "Yield", value: "", unit: "bales/ha" }, { name: "Bales", value: "", unit: "" }, { name: "Lint turnout", value: "", unit: "%" }])}`;

  openModal(`
    <h2>${editing ? "Edit " : "New "}${titles[kind]}</h2>
    ${editing ? `<p class="muted">${esc(fieldName(state.fieldById.get(r.fieldId)))}</p>` : fieldPicker(fieldIds)}
    ${body}
    <label>${kind === "note" ? "Note" : kind === "document" ? "What's in it" : "Notes"}<textarea name="notes" rows="${kind === "note" ? 4 : 2}" ${kind === "note" ? "required" : ""}>${esc(r.notes)}</textarea></label>
    ${!editing ? `<label>${kind === "document" ? "File" : "Attach a file (optional)"}<input type="file" name="file" ${kind === "document" ? "required" : ""}></label>` : ""}
    ${datalists()}
    <p class="error"></p>
    <div class="btns"><button class="btn" value="cancel" formnovalidate>Cancel</button><button class="btn primary" value="save">Save</button></div>`,
  async (fd) => {
    const type = kind.startsWith("spray") ? "spray" : kind;
    const data = { type, status: kind === "spray-draft" ? "draft" : "actual", seasonId: r.seasonId || state.seasonId, notes: fd.get("notes") || "" };
    for (const k of ["date", "crop", "variety", "rate", "rateUnit", "agronomist", "recNumber", "waterRate", "target", "method", "areaHa", "title", "category", "provider"]) if (fd.has(k)) data[k] = fd.get(k);
    if (["spray-draft", "spray-actual", "fertiliser"].includes(kind)) data.products = readProducts(fd);
    if (kind === "harvest" || kind === "document") data.measures = readMeasures(fd);
    if (kind === "spray-actual") {
      data.actual = { date: fd.get("a_date"), areaHa: fd.get("a_areaHa"), operator: fd.get("a_operator"), rig: fd.get("a_rig"), waterRate: fd.get("a_waterRate"), weather: fd.get("a_weather"), products: data.products };
      data.date = data.date || fd.get("a_date");
    }
    if (editing) {
      await api(`records/${r.id}`, { method: "PUT", body: { seasonId: r.seasonId, changes: data } });
      toast("Saved");
    } else {
      const ids = fd.getAll("fieldIds");
      if (!ids.length) throw new Error("Tick at least one field");
      const file = fd.get("file");
      if (file && file.size) {
        const saved = await uploadFile(file);
        data.files = [{ key: saved.key, name: saved.name }];
      }
      const recId = ids.length > 1 && kind === "spray-draft" ? `rec_${Date.now().toString(36)}` : null;
      await api("records", { method: "POST", body: { records: ids.map((fieldId) => ({ ...data, fieldId, recId })) } });
      toast(ids.length > 1 ? `Saved on ${ids.length} fields` : "Saved");
    }
    await loadRecords();
  });
}

function openCompleteForm(rec) {
  const f = state.fieldById.get(rec.fieldId);
  const today = localDay();
  openModal(`
    <h2>Mark sprayed: ${esc(fieldName(f))}</h2>
    <p class="muted">Rec from ${fmtDate(rec.date)}${rec.agronomist ? " by " + esc(rec.agronomist) : ""}. Change anything the rig did differently.</p>
    <div class="row"><label>Date sprayed<input name="date" type="date" value="${today}" required></label><label>Area sprayed (ha)<input name="areaHa" type="number" step="any" value="${esc(rec.areaHa ?? f.areaHa ?? "")}"></label></div>
    <div class="row"><label>Operator<input name="operator"></label><label>Rig<input name="rig"></label></div>
    <div class="row"><label>Water rate (L/ha)<input name="waterRate" type="number" step="any" value="${esc(rec.waterRate ?? "")}"></label><label>Weather<input name="weather" placeholder="wind, temp, delta T"></label></div>
    ${productRows(rec.products, rec.products.length || 1)}
    <label>Notes<textarea name="notes" rows="2"></textarea></label>
    ${datalists()}
    <p class="error"></p>
    <div class="btns"><button class="btn" value="cancel" formnovalidate>Cancel</button><button class="btn primary" value="save">Save as sprayed</button></div>`,
  async (fd) => {
    const actual = { date: fd.get("date"), areaHa: fd.get("areaHa"), operator: fd.get("operator"), rig: fd.get("rig"), waterRate: fd.get("waterRate"), weather: fd.get("weather"), notes: fd.get("notes"), products: readProducts(fd), source: "manual" };
    await api(`records/${rec.id}/complete`, { method: "POST", body: { seasonId: rec.seasonId, actual } });
    toast("Marked as sprayed");
    await loadRecords();
  });
}

// ---------- drafts list ----------
$("#draftsBtn").addEventListener("click", () => openDrafts());
function openDrafts() {
  const drafts = draftsFor().sort((a, b) => a.date.localeCompare(b.date));
  const groups = new Map();
  for (const d of drafts) { const k = d.recId || d.id; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(d); }
  const season = state.seasons.find((s) => s.id === state.seasonId);
  let html = "";
  if (state.inbox.length) {
    html += `<h2>📧 From email (${state.inbox.length})</h2><p class="muted">Picked up from Gmail. Tap <b>Read &amp; draft</b>: the chat reads it and shows what it found, and nothing is saved until you tap Save.</p>`;
    for (const m of state.inbox) {
      html += `<div class="rec mail"><div class="rec-top"><span class="rec-type">${esc(m.subject || "(no subject)")}</span></div>
        <div class="rec-body"><span class="k">From</span> ${esc(m.from)}<br><span class="k">Received</span> ${esc(new Date(m.receivedAt).toLocaleString())}<br>${m.files.map((f) => `<a href="/api/${esc(f.key)}" target="_blank" rel="noopener">📄 ${esc(f.name)}</a>`).join("<br>")}</div>
        <div class="rec-btns"><button type="button" class="btn small primary" data-mailread="${esc(m.id)}">Read &amp; draft</button>${state.user.role === "admin" ? `<button type="button" class="btn small" data-maildismiss="${esc(m.id)}">Not a rec</button>` : ""}</div></div>`;
    }
  }
  html += `<h2>Draft spray recs, ${esc(season?.name || "")}</h2>`;
  if (!drafts.length) html += '<p class="muted">No drafts waiting. Drop a rec PDF into the chat, or add one from a field.</p>';
  for (const recs of groups.values()) {
    const r0 = recs[0];
    html += `<div class="rec draft"><div class="rec-top"><span class="rec-type">${fmtDate(r0.date)}${r0.agronomist ? " · " + esc(r0.agronomist) : ""}${r0.recNumber ? " #" + esc(r0.recNumber) : ""}</span></div>
      <div class="rec-body">${r0.products.map((p) => `<span class="prod">${prodLine(p)}</span>`).join("")}${r0.target ? `<span class="k">Target</span> ${esc(r0.target)}` : ""}</div>
      <div class="rec-btns">${recs.map((r) => `<button type="button" class="btn small" data-goto="${esc(r.fieldId)}">${esc(fieldName(state.fieldById.get(r.fieldId)))}</button>`).join("")}</div></div>`;
  }
  html += `<div class="btns"><button class="btn" value="cancel">Close</button></div>`;
  openModal(html, async () => {});
}
modalForm.addEventListener("click", async (e) => {
  const read = e.target.dataset?.mailread, dismiss = e.target.dataset?.maildismiss;
  if (read) return readEmailRec(read);
  if (dismiss) {
    try { await api(`inbox/${encodeURIComponent(dismiss)}/state`, { method: "POST", body: { state: "dismissed" } }); } catch (err) { return toast(err.message); }
    state.inbox = state.inbox.filter((x) => x.id !== dismiss); renderSidebar(); openDrafts(); return;
  }
  const id = e.target.dataset?.goto;
  if (id) { modal.close(); if (isPhone()) setTab("map"); selectField(id, { pan: true }); }
});

// ---------- menu, admin ----------
$("#menuBtn").addEventListener("click", (e) => { e.stopPropagation(); $("#menuList").classList.toggle("hidden"); });
document.addEventListener("click", () => $("#menuList").classList.add("hidden"));
$("#menuList").addEventListener("click", (e) => menuAction(e.target.dataset.action));
async function menuAction(act) {
  if (act === "logout") {
    await api("logout", { method: "POST" }).catch(() => {});
    localStorage.removeItem("conversationId");
    if (window.caches) await caches.delete("farm-v1").catch(() => {});
    location.reload();
  }
  if (act === "password") openModal(`<h2>Change password</h2><label>New password<input name="password" type="password" minlength="8" required autocomplete="new-password"></label><p class="error"></p><div class="btns"><button class="btn" value="cancel" formnovalidate>Cancel</button><button class="btn primary">Save</button></div>`,
    async (fd) => { await api("password", { method: "POST", body: { passwordKey: await passwordKey(state.user.email, fd.get("password"), true) } }); toast("Password changed"); });
  if (act === "users") openUsers();
  if (act === "seasons") openSeasons();
  if (act === "cropplan") openCropPlan([]);
  if (act === "cropcolours") openCropColours();
  if (act === "install") $("#installTip").classList.remove("hidden");
  if (act === "backup") downloadBackup();
  if (act === "import") openImport();
  if (act === "rain") openRainEntry();
  if (act === "rainfeed") openRainFeed();
  if (act === "email") openEmailSetup();
}

function openMore() {
  const admin = state.user.role === "admin";
  openModal(`<div class="action-sheet">
    <p class="muted">${esc(state.user.name)} · ${admin ? "admin" : "staff"}</p>
    ${admin ? `<button value="cropplan">🌾 Crop plan (map colours)</button><button value="cropcolours">🎨 Crop colours</button><button value="users">👥 Logins</button><button value="seasons">📅 Seasons</button><button value="email">📧 Gmail rec pickup</button><button value="backup">💾 Download backup</button><button value="import">📥 Import data file</button><button value="rainfeed">📡 Automatic gauge readings</button>` : ""}
    <button value="rain">🌧️ Enter rain</button>
    <button value="password">🔑 Change password</button>
    ${!navigator.standalone ? `<button value="install">📲 Add to Home Screen</button>` : ""}
    <button value="logout">↩︎ Log out</button>
  </div>
  <div class="btns"><button class="btn" value="cancel" formnovalidate>Close</button></div>`,
  async (fd, v) => { setTimeout(() => menuAction(v), 0); });
}

async function openUsers() {
  const { users } = await api("users");
  openModal(`<h2>Logins</h2>
    <table class="list-table"><tr><th>Name</th><th>Email</th><th>Role</th><th></th></tr>
    ${users.map((u) => `<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>${u.role === "admin" ? "Admin (approves)" : "Staff (view, notes, draft recs)"}</td><td>${u.email !== state.user.email ? `<button class="btn small danger" value="del:${esc(u.email)}" formnovalidate>Remove</button>` : ""}</td></tr>`).join("")}</table>
    <h2>Add a login</h2>
    <div class="row"><label>Name<input name="name"></label><label>Email<input name="email" type="email"></label></div>
    <div class="row"><label>Temporary password<input name="password" minlength="8" autocomplete="new-password"></label><label>Role<select name="role"><option value="staff">Staff</option><option value="admin">Admin</option></select></label></div>
    <p class="muted">Give them the password in person; they can change it from the menu.</p>
    <p class="error"></p>
    <div class="btns"><button class="btn" value="cancel" formnovalidate>Close</button><button class="btn primary" value="add">Add login</button></div>`,
  async (fd, v) => {
    if (v?.startsWith("del:")) {
      const email = v.slice(4);
      if (!confirm(`Remove ${email}? They'll be logged out straight away.`)) return true;
      await api(`users/${encodeURIComponent(email)}`, { method: "DELETE" });
    } else {
      await api("users", { method: "POST", body: { name: fd.get("name"), email: fd.get("email"), passwordKey: await passwordKey(fd.get("email"), fd.get("password"), true), role: fd.get("role") } });
      toast("Login added");
    }
    setTimeout(openUsers, 0);
  });
}

// ---------- import: an import file such as the Agworld history (made by scripts/import_agworld.py) ----------
function openImport() {
  state.importDoc = null;
  openModal(`<h2>Import data file</h2>
    <p>Loads an import file, e.g. your Agworld history. Safe to run twice: records already here are skipped, and crops you've set aren't overwritten.</p>
    <label>Import file (.json)<input name="file" type="file" accept=".json,application/json" required></label>
    <div id="importSummary" class="muted"></div>
    <p class="error"></p>
    <div class="btns"><button class="btn" value="cancel" formnovalidate>Close</button><button class="btn primary" value="go" id="importGo" disabled>Import</button></div>`,
  async () => {
    const doc = state.importDoc;
    if (!doc) throw new Error("Choose a file first");
    const sum = $("#importSummary");
    const total = { seasons: 0, records: 0, skipped: 0, cropplan: 0, errors: [] };
    const add = (r) => { for (const k of ["seasons", "records", "skipped", "cropplan"]) total[k] += r[k]; total.errors.push(...r.errors); };
    const base = { kind: doc.kind, version: doc.version };
    // small pieces so each request stays well inside the server's time limit
    sum.textContent = "Adding seasons…";
    add(await api("import", { method: "POST", body: { ...base, seasons: doc.seasons || [] } }));
    const jobs = [];
    for (const [sid, list] of Object.entries(doc.records || {})) for (let i = 0; i < list.length; i += 40) jobs.push({ sid, list: list.slice(i, i + 40) });
    const all = jobs.reduce((t, x) => t + x.list.length, 0);
    let done = 0;
    for (const j of jobs) {
      sum.textContent = `Adding records… ${done} of ${all}`;
      add(await api("import", { method: "POST", body: { ...base, records: { [j.sid]: j.list } } }));
      done += j.list.length;
    }
    sum.textContent = "Adding crop plan…";
    for (const [sid, plan] of Object.entries(doc.cropplan || {})) {
      add(await api("import", { method: "POST", body: { ...base, cropplan: { [sid]: plan } } }));
    }
    state.importDoc = null;
    await loadSeasons();
    await loadRecords();
    toast(`Imported ${total.records} records`);
    setTimeout(() => openModal(`<h2>Import finished</h2>
      <ul><li>${total.records} records added</li><li>${total.skipped} skipped (already here)</li><li>Crop plan filled for ${total.cropplan} field-seasons</li><li>${total.seasons} seasons added or renamed</li></ul>
      ${total.errors.length ? `<p class="error">Problems:<br>${total.errors.slice(0, 10).map(esc).join("<br>")}</p>` : ""}
      <div class="btns"><button class="btn primary" value="cancel">Done</button></div>`, async () => {}), 0);
  });
  $("input[name=file]", modalForm).addEventListener("change", async (e) => {
    const f = e.target.files[0];
    const sum = $("#importSummary");
    state.importDoc = null;
    $("#importGo").disabled = true;
    if (!f) { sum.textContent = ""; return; }
    try {
      const doc = JSON.parse(await f.text());
      if (doc.kind !== "farm-records-import") throw new Error("That isn't an import file from this site");
      const n = Object.values(doc.records || {}).reduce((t, l) => t + l.length, 0);
      const names = new Map((doc.seasons || []).map((s) => [s.id, s.name]));
      sum.innerHTML = `<b>${n} records</b> from ${esc(doc.source || "the file")}<br>` +
        Object.entries(doc.records || {}).map(([sid, l]) => `${esc(names.get(sid) || sid)}: ${l.length}`).join(" · ");
      state.importDoc = doc;
      $("#importGo").disabled = false;
    } catch (err) { sum.innerHTML = `<span class="error">${esc(err.message)}</span>`; }
  });
}

// ---------- backup: every record, season, crop plan, rec PDF and photo in one ZIP, built on this device ----------
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b) { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC_T[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function zipStore(entries) { // [{name, data: Uint8Array}] -> Blob (no compression; PDFs and photos are compressed already)
  const enc = new TextEncoder(), parts = [], central = [];
  let off = 0;
  const now = new Date(), dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  for (const e of entries) {
    const name = enc.encode(e.name), crc = crc32(e.data), n = e.data.length;
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(10, dosTime, true); h.setUint16(12, dosDate, true);
    h.setUint32(14, crc, true); h.setUint32(18, n, true); h.setUint32(22, n, true); h.setUint16(26, name.length, true);
    parts.push(h.buffer, name, e.data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(12, dosTime, true); c.setUint16(14, dosDate, true);
    c.setUint32(16, crc, true); c.setUint32(20, n, true); c.setUint32(24, n, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
    central.push(c.buffer, name);
    off += 30 + name.length + n;
  }
  const cSize = central.reduce((t, x) => t + x.byteLength, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true); end.setUint32(12, cSize, true); end.setUint32(16, off, true);
  return new Blob([...parts, ...central, end.buffer], { type: "application/zip" });
}
const safeName = (s) => String(s || "file").replace(/[^\w.\- ]+/g, "_").slice(0, 80);
async function downloadBackup() {
  const enc = new TextEncoder(), entries = [];
  try {
    toast("Gathering records…");
    const res = await fetch("/api/backup/data", { cache: "no-store" });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Backup failed");
    const data = await res.json();
    const day = localDay();
    entries.push({ name: "README.txt", data: enc.encode(`Whittaker farm records backup\nMade ${new Date().toLocaleString()} by ${data.exportedBy}\n\n` +
      `data/   every season, record, crop plan, chat proposal and setting, as JSON (open in any text editor)\n` +
      `files/  rec PDFs and photos, named <file id> <original name>\nall.json  the same data in one file\n\nLogin passwords are not included. NDVI images are not included (they rebuild from the free satellite data).\n`) });
    entries.push({ name: "all.json", data: enc.encode(JSON.stringify(data, null, 1)) });
    entries.push({ name: "data/users.json", data: enc.encode(JSON.stringify(data.users, null, 1)) });
    for (const [key, doc] of Object.entries(data.docs)) entries.push({ name: "data/" + key, data: enc.encode(JSON.stringify(doc, null, 1)) });
    const { files } = await api("backup/files");
    let i = 0;
    for (const f of files) {
      toast(`Adding files ${++i} of ${files.length}…`);
      const r = await fetch("/api/" + f.key);
      if (!r.ok) continue;
      entries.push({ name: `files/${f.key.split("/").pop()} ${safeName(f.name)}`, data: new Uint8Array(await r.arrayBuffer()) });
    }
    const blob = zipStore(entries);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `farm-records-backup-${day}.zip`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    toast(`Backup ready: ${Object.keys(data.docs).length} data files, ${files.length} PDFs/photos (${(blob.size / 1048576).toFixed(1)} MB)`);
  } catch (err) { toast(err.message || "Backup failed"); }
}

function openSeasons() {
  openModal(`<h2>Seasons</h2>
    <p class="muted">Rename these to match Agworld. Dates decide which season a new record falls in by default.</p>
    <table class="list-table"><tr><th>Name</th><th>Start</th><th>End</th></tr>
    ${state.seasons.map((s) => `<tr><td><input name="name_${esc(s.id)}" value="${esc(s.name)}"></td><td><input type="date" name="start_${esc(s.id)}" value="${esc(s.start)}"></td><td><input type="date" name="end_${esc(s.id)}" value="${esc(s.end)}"></td></tr>`).join("")}
    <tr><td><input name="name_new" placeholder="New season name"></td><td><input type="date" name="start_new"></td><td><input type="date" name="end_new"></td></tr></table>
    <p class="error"></p>
    <div class="btns"><button class="btn" value="cancel" formnovalidate>Close</button><button class="btn primary">Save</button></div>`,
  async (fd) => {
    for (const s of state.seasons) {
      const ns = { id: s.id, name: fd.get(`name_${s.id}`), start: fd.get(`start_${s.id}`), end: fd.get(`end_${s.id}`) };
      if (ns.name !== s.name || ns.start !== s.start || ns.end !== s.end) await api("seasons", { method: "POST", body: ns });
    }
    if (fd.get("name_new")) await api("seasons", { method: "POST", body: { name: fd.get("name_new"), start: fd.get("start_new"), end: fd.get("end_new") } });
    await loadSeasons();
    toast("Seasons saved");
  });
}

function openRename(f) {
  const def = f.agworldNames?.[0] || f.name;
  openModal(`<h2>Rename ${esc(fieldName(f))}</h2>
    <p class="muted">The name shown on the map and in lists. Leave blank to go back to <b>${esc(def)}</b>${f.agworldNames?.[0] ? " (the Agworld name)" : ""}. Ops (${esc(f.opsName || "-")}) and Agworld names still work in search and chat.</p>
    <label>Name<input name="label" value="${esc(state.labels[f.id] || "")}" placeholder="${esc(def)}" maxlength="40"></label>
    <p class="error"></p><div class="btns"><button class="btn" value="cancel" formnovalidate>Cancel</button><button class="btn primary" value="save">Save</button></div>`,
  async (fd) => {
    state.labels = (await api("fieldnames", { method: "PUT", body: { fieldId: f.id, label: fd.get("label") } })).names;
    refreshMap(); renderSidebar(); renderPanel();
    toast("Renamed");
  });
}

// ---------- crop plan (which crop is in which field; colours the map) ----------
$("#noCropTip").addEventListener("click", (e) => { if (e.target.dataset.act === "setcrops") openCropPlan([]); });
$("#legend").addEventListener("click", (e) => { if (e.target.dataset.legend === "plan") openCropPlan([]); });

function openCropPlan(preselect) {
  const season = state.seasons.find((s) => s.id === state.seasonId);
  let html = `<h2>Crop plan, ${esc(season?.name || "")}</h2>
    <p class="muted">Tick fields, type the crop, tap Apply. This colours the map. A planting record, once entered, takes over.</p>
    <div class="row"><label>Crop<input name="crop" list="cropList" placeholder="e.g. Cotton, Wheat, Fallow"></label><label>Variety (optional)<input name="variety"></label></div>
    <div class="plan-tools"><button type="button" class="btn small" data-plan="all">Tick all</button><button type="button" class="btn small" data-plan="none">Untick all</button><button type="button" class="btn small" data-plan="blank">Tick fields with no crop</button></div>
    <div class="plan-list">`;
  let lastAgg = null, lastFarm = null;
  for (const f of state.fields) {
    if (f.aggregation !== lastAgg) { html += `<div class="agg-head"><span>${esc(f.aggregation)} Aggregation</span></div>`; lastAgg = f.aggregation; lastFarm = null; }
    if (f.farm !== lastFarm) { html += `<div class="farm-head"><span>${esc(f.farm)}</span></div>`; lastFarm = f.farm; }
    const p = seasonCrop(f.id);
    html += `<label class="plan-row"><input type="checkbox" name="fieldIds" value="${esc(f.id)}" ${preselect.includes(f.id) ? "checked" : ""}>
      <span class="swatch" style="background:${cropColour(p?.crop) || "transparent"}"></span><span class="name">${esc(shortLabel(f))}</span>
      <span class="crop">${p ? esc(p.crop + (p.variety ? " · " + p.variety : "")) + (p.planned ? "" : " (planted)") : "-"}</span><span class="ha">${fmtNum(f.areaHa)} ha</span></label>`;
  }
  html += `</div>${datalists()}<p class="error"></p>
    <div class="btns"><button class="btn" value="cancel" formnovalidate>Close</button><button class="btn" value="clear" formnovalidate>Clear crop</button><button class="btn primary" value="apply">Apply</button></div>`;
  openModal(html, async (fd, v) => {
    const fieldIds = fd.getAll("fieldIds");
    if (!fieldIds.length) throw new Error("Tick at least one field");
    const crop = v === "clear" ? "" : String(fd.get("crop") || "").trim();
    if (v !== "clear" && !crop) throw new Error("Type a crop first");
    const { plan } = await api("cropplan", { method: "PUT", body: { seasonId: state.seasonId, fieldIds, crop, variety: v === "clear" ? "" : fd.get("variety") } });
    state.plan = plan;
    refreshMap(); renderSidebar(); if (state.selectedFieldId) renderPanel();
    toast(v === "clear" ? `Cleared ${fieldIds.length} field${fieldIds.length > 1 ? "s" : ""}` : `${crop} set on ${fieldIds.length} field${fieldIds.length > 1 ? "s" : ""}`);
    // keep the window open for the next crop, with ticks cleared
    setTimeout(() => openCropPlan([]), 0);
  });
  if (preselect.length) { const p = seasonCrop(preselect[0]); if (p) { modalForm.crop.value = p.crop; modalForm.variety.value = p.variety || ""; } }
}
modalForm.addEventListener("click", (e) => {
  const act = e.target.dataset?.plan;
  if (!act) return;
  for (const cb of $$("input[name=fieldIds]", modalForm)) {
    if (act === "all") cb.checked = true;
    if (act === "none") cb.checked = false;
    if (act === "blank") cb.checked = !seasonCrop(cb.value);
  }
});

function openCropColours() {
  const names = new Set(["Cotton", "Wheat", "Barley", "Chickpea", "Faba bean", "Canola", "Sorghum", "Corn", "Mungbean", "Fallow"]);
  for (const f of state.fields) { const p = seasonCrop(f.id); if (p) names.add(p.crop); }
  const hex = (c) => { if (/^#[0-9a-f]{6}$/i.test(c)) return c; const m = String(c).match(/\d+/g); return m ? "#" + m.slice(0, 3).map((x) => Number(x).toString(16).padStart(2, "0")).join("") : "#cccccc"; };
  openModal(`<h2>Crop colours</h2><p class="muted">Pick the colour for each crop on the map. Match these to Agworld if you like.</p>
    <div class="colour-list">${[...names].map((n) => `<label class="colour-row"><input type="color" name="c:${esc(n)}" value="${hex(cropColour(n))}"><span>${esc(n)}</span></label>`).join("")}</div>
    <p class="error"></p><div class="btns"><button class="btn" value="cancel" formnovalidate>Cancel</button><button class="btn" value="reset" formnovalidate>Reset to defaults</button><button class="btn primary" value="save">Save</button></div>`,
  async (fd, v) => {
    const colours = {};
    if (v !== "reset") for (const [k, val] of fd.entries()) if (k.startsWith("c:")) colours[k.slice(2).toLowerCase()] = val;
    state.cropColours = (await api("cropcolours", { method: "PUT", body: { colours } })).colours;
    refreshMap(); renderSidebar(); if (state.selectedFieldId) renderPanel();
    toast("Colours saved");
  });
}

// ---------- seasons & records ----------
async function loadSeasons() {
  state.seasons = (await api("seasons")).seasons;
  const t = localDay();
  if (!state.seasons.some((s) => s.id === state.seasonId)) {
    const current = state.seasons.filter((s) => s.start <= t && t <= s.end).sort((a, b) => b.start.localeCompare(a.start))[0];
    state.seasonId = (current || state.seasons[state.seasons.length - 1])?.id;
  }
  $("#seasonSelect").innerHTML = state.seasons.map((s) => `<option value="${esc(s.id)}" ${s.id === state.seasonId ? "selected" : ""}>${esc(s.name)}</option>`).join("");
}

$("#seasonSelect").addEventListener("change", async (e) => {
  state.seasonId = e.target.value;
  localStorage.setItem("seasonId", state.seasonId);
  await loadRecords();
  if (ndvi.on) ndviLoad();
  if (rain.on && rain.period === "season") rainLoad().catch(() => {});
});

// ---------- recs picked up from Gmail ----------
async function loadInbox() {
  try { state.inbox = (await api("inbox")).items; } catch { return; }
  renderSidebar();
}
async function readEmailRec(id) {
  const m = state.inbox.find((x) => x.id === id);
  if (!m) return;
  if (state.chatBusy) return toast("Wait for the chat to finish");
  modal.close();
  openChat();
  state.pendingFiles = m.files.map((f) => ({ key: f.key, name: f.name, type: f.type }));
  renderFiles();
  chatText.value = `This came by email from ${m.from}, subject "${m.subject}". If it's a spray rec, read it and propose draft spray recs for the right fields and season. If it isn't a spray rec, tell me what it is.`;
  // only take it off the list once the chat has actually read it (not if the chat failed)
  state.chatOnDone = async (ok) => {
    if (!ok) return toast("That email is still waiting under Drafts");
    try { await api(`inbox/${encodeURIComponent(id)}/state`, { method: "POST", body: { state: "drafted" } }); } catch {}
    state.inbox = state.inbox.filter((x) => x.id !== id);
    renderSidebar();
  };
  $("#chatForm").requestSubmit();
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && state.user) loadInbox(); });

async function openEmailSetup() {
  const st = await api("inbox/settings");
  openModal(`<h2>📧 Pick up recs from Gmail</h2>
    <p>A small script in your Gmail sends recs here every 15 minutes. They wait under <b>Drafts → From email</b> until someone taps <b>Read &amp; draft</b>, and nothing is saved until you tap Save.</p>
    <p class="muted">${st.configured ? `Set up ${esc(new Date(st.createdAt).toLocaleDateString())} by ${esc(st.createdBy)}. ${st.lastReceivedAt ? "Last email received " + esc(new Date(st.lastReceivedAt).toLocaleString()) + "." : "No emails received yet."}` : "Not set up yet."}</p>
    <ol class="steps">
      <li><b>Gmail filter:</b> in Gmail (on a computer) search <code>from:your agronomist's address has:attachment</code>, then <i>Create filter → Apply the label</i> → new label <code>Farm recs</code>. You can also add that label to any email by hand.</li>
      <li><b>Script:</b> go to <code>script.google.com</code> → New project, delete what's there, and paste the script from the button below.</li>
      <li>Choose <code>setup</code> in the function list and press <b>Run</b>. Approve the Gmail access it asks for (it's your own script). It then checks every 15 minutes, and labels emails it has sent <code>Farm recs/sent</code>.</li>
    </ol>
    <p class="muted">Making a new script code switches the old one off straight away.</p>
    <pre id="scriptBox" class="script-box hidden"></pre>
    <p class="error"></p>
    <div class="btns"><button class="btn" value="cancel" formnovalidate>Close</button><button class="btn" value="copy" type="submit" id="copyScript" disabled>Copy script</button><button class="btn primary" value="make">${st.configured ? "Make a new script" : "Make the script"}</button></div>`,
  async (fd, v) => {
    if (v === "copy") {
      try { await navigator.clipboard.writeText($("#scriptBox").textContent); toast("Script copied"); } catch { toast("Couldn't copy: select the text and copy it"); }
      return true;
    }
    if (st.configured && !confirm("Make a new script? The one already in Gmail will stop working until you paste the new one.")) return true;
    const { token } = await api("inbox/token", { method: "POST" });
    $("#scriptBox").textContent = gmailScript(location.origin + "/api/inbox", token);
    $("#scriptBox").classList.remove("hidden");
    $("#copyScript").disabled = false;
    return true;
  });
}
function gmailScript(url, token) {
  return `// Whittaker farm records: sends spray rec PDFs from Gmail to the farm site.
// Emails labelled "Farm recs" are sent once, then labelled "Farm recs/sent".
const SITE = ${JSON.stringify(url)};
const CODE = ${JSON.stringify(token)}; // keep this private
const LABEL = "Farm recs", DONE = "Farm recs/sent";

function setup() {
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("checkRecs").timeBased().everyMinutes(15).create();
  GmailApp.getUserLabelByName(LABEL) || GmailApp.createLabel(LABEL);
  checkRecs();
}

function checkRecs() {
  const label = GmailApp.getUserLabelByName(LABEL);
  if (!label) return;
  const done = GmailApp.getUserLabelByName(DONE) || GmailApp.createLabel(DONE);
  for (const thread of label.getThreads(0, 30)) {
    if (thread.getLabels().some((l) => l.getName() === DONE)) continue;
    let ok = true;
    for (const msg of thread.getMessages()) {
      const files = msg.getAttachments({ includeInlineImages: false })
        .filter((a) => /^(application\\/pdf|image\\/(png|jpeg|webp|gif))$/.test(a.getContentType()));
      if (!files.length) continue;
      const payload = { from: msg.getFrom(), subject: msg.getSubject(), date: msg.getDate().toISOString(), messageId: msg.getId() };
      files.forEach((a, i) => { payload["file" + i] = a.copyBlob().setName(a.getName()); });
      const res = UrlFetchApp.fetch(SITE, { method: "post", payload, headers: { "x-inbox-token": CODE }, muteHttpExceptions: true });
      if (res.getResponseCode() !== 200) { ok = false; console.log(res.getResponseCode() + " " + res.getContentText()); }
    }
    if (ok) thread.addLabel(done);
  }
}
`;
}

async function loadRecords() {
  const [r, pl] = await Promise.all([api(`records?season=${encodeURIComponent(state.seasonId)}`), api(`cropplan?season=${encodeURIComponent(state.seasonId)}`)]);
  state.records = r.records;
  state.plan = pl.plan;
  refreshMap();
  renderSidebar();
  if (state.selectedFieldId) renderPanel();
}

// ---------- chat ----------
function openChat() {
  $("#chat").classList.remove("hidden");
  markTab("chat");
  // on a phone, don't pop the keyboard up over everything straight away
  if (!isPhone()) setTimeout(() => $("#chatText").focus(), 50);
  $("#chatLog").scrollTop = $("#chatLog").scrollHeight;
}
function closeChat() { $("#chat").classList.add("hidden"); markTab(baseTab); }
$("#chatBtn").addEventListener("click", () => $("#chat").classList.contains("hidden") ? openChat() : closeChat());
$("#chatClose").addEventListener("click", closeChat);
$("#newChatBtn").addEventListener("click", () => {
  state.conversationId = null;
  localStorage.removeItem("conversationId");
  $$("#chatLog > :not(.chat-hint)").forEach((el) => el.remove());
});

function renderFiles() {
  $("#chatFiles").innerHTML = state.pendingFiles.map((f, i) => `<span>${f.uploading ? "⏳" : "📄"} ${esc(f.name)}<button data-rm="${i}" aria-label="Remove">✕</button></span>`).join("");
}
$("#chatFiles").addEventListener("click", (e) => { const i = e.target.dataset.rm; if (i !== undefined) { state.pendingFiles.splice(Number(i), 1); renderFiles(); } });

async function addChatFiles(files) {
  for (const file of files) {
    const entry = { name: file.name, uploading: true };
    state.pendingFiles.push(entry);
    renderFiles();
    try {
      const saved = await uploadFile(file);
      entry.key = saved.key; entry.uploading = false;
    } catch (err) {
      state.pendingFiles.splice(state.pendingFiles.indexOf(entry), 1);
      toast(err.message);
    }
    renderFiles();
  }
}
$("#chatFile").addEventListener("change", (e) => { addChatFiles([...e.target.files]); e.target.value = ""; });
const chatEl = $("#chat");
chatEl.addEventListener("dragover", (e) => { e.preventDefault(); $("#dropHint").classList.remove("hidden"); });
chatEl.addEventListener("dragleave", (e) => { if (e.target === $("#dropHint")) $("#dropHint").classList.add("hidden"); });
chatEl.addEventListener("drop", (e) => { e.preventDefault(); $("#dropHint").classList.add("hidden"); addChatFiles([...e.dataTransfer.files]); });
// dropping a PDF anywhere on the map opens the chat with it
document.querySelector(".map-wrap").addEventListener("dragover", (e) => e.preventDefault());
document.querySelector(".map-wrap").addEventListener("drop", (e) => { e.preventDefault(); openChat(); addChatFiles([...e.dataTransfer.files]); });

const chatText = $("#chatText");
chatText.addEventListener("input", () => { chatText.style.height = "auto"; chatText.style.height = Math.min(chatText.scrollHeight, 140) + "px"; });
chatText.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("#chatForm").requestSubmit(); } });

function md(text) {
  // tiny markdown: **bold**, _italic_, "- " bullets
  return esc(text).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(^|\s)_(.+?)_(?=\s|$)/g, "$1<i>$2</i>").replace(/^- /gm, "• ");
}

function addMsg(cls, html) {
  const el = document.createElement("div");
  el.className = `msg ${cls}`;
  el.innerHTML = html;
  $("#chatLog").appendChild(el);
  $("#chatLog").scrollTop = $("#chatLog").scrollHeight;
  return el;
}

function proposalItem(r) {
  const f = state.fieldById.get(r.fieldId);
  const type = r.type === "spray" ? (r.status === "draft" ? "Draft spray rec" : "Spray done") : TYPE_LABEL[r.type];
  const season = state.seasons.find((s) => s.id === r.seasonId);
  const bits = [];
  if (r.crop) bits.push(`${esc(r.crop)}${r.variety ? " · " + esc(r.variety) : ""}`);
  if (r.rate !== undefined && r.rate !== null) bits.push(`${fmtNum(r.rate)} ${esc(r.rateUnit || "")}`);
  if (r.products?.length) bits.push(r.products.map(prodLine).join(", "));
  if (r.waterRate) bits.push(`${fmtNum(r.waterRate)} L/ha water`);
  if (r.target) bits.push(`target: ${esc(r.target)}`);
  if (r.title) bits.unshift(`<b>${esc(r.title)}</b>${r.category && r.type === "document" ? ` (${esc(r.category)})` : ""}`);
  if (r.provider) bits.push(esc(r.provider));
  if (r.areaHa) bits.push(`${fmtNum(r.areaHa)} ha`);
  if (r.measures?.length) bits.push(r.measures.map(measureText).join(", "));
  if (r.notes) bits.push(esc(r.notes));
  return `<li><b>${esc(fieldName(f))}</b>: ${type}, ${fmtDate(r.date)}${season ? ` <span class="muted">(${esc(season.name)})</span>` : ""}${bits.length ? "<br>" + bits.join(" · ") : ""}</li>`;
}

function updateItem(u) {
  const f = state.fieldById.get(u.before?.fieldId);
  if (u.complete) {
    const c = u.complete;
    const bits = [c.date && `sprayed ${fmtDate(c.date)}`, c.areaHa && `${fmtNum(c.areaHa)} ha`, c.operator, c.rig, c.waterRate && `${fmtNum(c.waterRate)} L/ha water`, c.weather].filter(Boolean).map(esc);
    if (c.products?.length) bits.push(c.products.map(prodLine).join(", "));
    return `<li><b>${esc(fieldName(f))}</b>: mark draft rec as done. ${bits.join(" · ")}</li>`;
  }
  const ch = Object.entries(u.changes || {}).filter(([k]) => !["fieldId", "seasonId", "type"].includes(k))
    .map(([k, v]) => `${esc(k)}: ${esc(Array.isArray(v) ? v.map((p) => `${p.name} ${p.rate ?? ""} ${p.unit ?? ""}`).join(", ") : v)}`);
  return `<li><b>${esc(fieldName(f))}</b>: change ${ch.join("; ")}</li>`;
}

function renderProposal(p, el) {
  el = el || document.createElement("div");
  el.className = `proposal ${p.state}`;
  const canSave = !p.needsAdmin || state.user.role === "admin";
  const items = p.kind === "update" ? p.updates.map(updateItem) : p.records.map(proposalItem);
  const files = [...new Map((p.records || []).flatMap((r) => r.files || []).map((f) => [f.key, f])).values()].map((f) => `<a class="file" href="/api/${esc(f.key)}" target="_blank" rel="noopener">📄 ${esc(f.name)}</a>`).join(" ");
  el.innerHTML = `<h4>${esc(p.summary)}</h4><ul>${items.join("")}</ul>${files ? `<div>${files}</div>` : ""}
    ${p.state === "pending"
      ? (canSave
        ? `<div class="rec-btns"><button class="btn primary small" data-pact="accept">Save ${items.length > 1 ? "all " + items.length : ""}</button><button class="btn small" data-pact="discard">Discard</button></div>`
        : `<p class="muted">Only an admin can save this. Ask them to check it.</p><div class="rec-btns"><button class="btn small" data-pact="discard">Discard</button></div>`)
      : `<p class="state">${p.state === "accepted" ? `✓ Saved by ${esc(p.decidedBy)}` : "Discarded"}</p>`}`;
  el.onclick = async (e) => {
    const act = e.target.dataset.pact;
    if (!act) return;
    e.target.disabled = true;
    try {
      const res = await api(`proposals/${p.id}/${act}`, { method: "POST" });
      renderProposal(res.proposal, el);
      if (act === "accept") { toast("Saved"); await loadRecords(); }
    } catch (err) { toast(err.message); e.target.disabled = false; }
  };
  return el;
}

$("#chatForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (state.chatBusy) return;
  const text = chatText.value.trim();
  if (state.pendingFiles.some((f) => f.uploading)) return toast("Wait for the file to finish uploading");
  const files = state.pendingFiles.filter((f) => f.key);
  if (!text && !files.length) return;
  state.chatBusy = true;
  $("#chatSend").disabled = true;
  addMsg("user", esc(text) + (files.length ? `<br>${files.map((f) => "📄 " + esc(f.name)).join("<br>")}` : ""));
  chatText.value = ""; chatText.style.height = "auto";
  state.pendingFiles = []; renderFiles();

  let botEl = addMsg("bot", `<span class="typing">${files.length ? "Reading the document…" : "Thinking…"}</span>`);
  let botText = "", failed = false, answered = false;
  const onDone = state.chatOnDone; state.chatOnDone = null;
  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ conversationId: state.conversationId, text, fileKeys: files.map((f) => f.key), view: { seasonId: state.seasonId, fieldId: state.selectedFieldId } }),
    });
    if (!res.ok || !res.body) throw new Error((await res.json().catch(() => ({}))).error || `Error ${res.status}`);
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let nl;
      while ((nl = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, nl); buf = buf.slice(nl + 1);
        if (!line.trim()) continue;
        const ev = JSON.parse(line);
        if (ev.type === "conversation") { state.conversationId = ev.id; localStorage.setItem("conversationId", ev.id); }
        if (ev.type === "text") {
          if (!botEl) { botEl = addMsg("bot", ""); botText = ""; }
          botText += ev.text; botEl.innerHTML = md(botText); answered = true;
          $("#chatLog").scrollTop = $("#chatLog").scrollHeight;
        }
        if (ev.type === "proposal") {
          if (botEl && !botText) botEl.remove();
          $("#chatLog").appendChild(renderProposal(ev.proposal)); answered = true;
          $("#chatLog").scrollTop = $("#chatLog").scrollHeight;
          botEl = null;
        }
        if (ev.type === "error") { addMsg("err", esc(ev.message)); failed = true; }
      }
    }
    if (botEl && !botText) botEl.remove();
  } catch (err) {
    failed = true;
    if (botEl && !botText) botEl.remove();
    addMsg("err", esc(err.message.includes("network") || err.message.includes("fetch") ? "Lost connection. If you were sending a long document, try again or send “continue”." : err.message));
  } finally {
    state.chatBusy = false;
    $("#chatSend").disabled = false;
    if (onDone) onDone(answered && !failed);
  }
});

// ---------- NDVI (free Sentinel-2 imagery, processed on the server) ----------
const NDVI_AGGS = ["Wingfield", "Killowen"];
const ndvi = {
  on: false, contrast: false, scenes: {}, rec: {}, overlays: {}, data: {}, date: null, busy: new Set(), loadedFor: null, gen: 0,
};
const decodeNdvi = (b) => -0.2 + ((b - 2) / 253) * 1.2;
// Colour scale modelled on Satamap's vegetation index legend in Agworld (low -> high):
// white, light yellow, orange, brown, bright green, dark green, blue, navy, magenta, purple, red, dark red.
// Satamap's SVI is its own index, not NDVI, so these breaks were matched by eye against the
// same 7 Dec 2026 pass over Wingfield F4/F6/F8. Bare ground fades from grey to white.
const NDVI_CLASSES = [
  [0.20, [255, 255, 255]], [0.25, [240, 244, 140]], [0.30, [255, 165, 0]], [0.35, [130, 84, 0]],
  [0.47, [20, 235, 20]], [0.55, [0, 100, 0]], [0.62, [0, 165, 255]], [0.69, [0, 0, 139]],
  [0.76, [255, 0, 255]], [0.83, [106, 0, 128]], [0.90, [255, 0, 0]], [9, [107, 0, 0]],
];
// stops for smooth blending between classes (mid-points of each class), like the Satamap imagery
const NDVI_STOPS = [[-0.2, [150, 150, 150]], [0.05, [170, 170, 170]], [0.16, [255, 255, 255]], [0.225, [240, 244, 140]], [0.275, [255, 165, 0]], [0.325, [130, 84, 0]],
  [0.38, [60, 170, 10]], [0.45, [20, 235, 20]], [0.54, [0, 100, 0]], [0.585, [0, 165, 255]], [0.655, [0, 0, 139]], [0.725, [255, 0, 255]], [0.795, [106, 0, 128]], [0.865, [255, 0, 0]], [0.93, [107, 0, 0]]];
function ndviColour(v) {
  if (v <= NDVI_STOPS[0][0]) return NDVI_STOPS[0][1];
  for (let i = 1; i < NDVI_STOPS.length; i++) {
    if (v <= NDVI_STOPS[i][0]) {
      const [t0, c0] = NDVI_STOPS[i - 1], [t1, c1] = NDVI_STOPS[i], k = (v - t0) / (t1 - t0);
      return [0, 1, 2].map((j) => Math.round(c0[j] + (c1[j] - c0[j]) * k));
    }
  }
  return NDVI_STOPS[NDVI_STOPS.length - 1][1];
}
const BYTE_LUT = Array.from({ length: 256 }, (_, b) => ndviColour(-0.2 + ((b - 2) / 253) * 1.2)); // stored byte -> colour
const CONTRAST_LUT = Array.from({ length: 256 }, (_, i) => ndviColour(0.16 + (i / 255) * (0.93 - 0.16))); // 0..255 -> whole scale
$("#ndviSwatches").innerHTML = NDVI_CLASSES.map(([, c]) => `<i style="background:rgb(${c})"></i>`).join("");

function seasonRange() {
  const s = state.seasons.find((x) => x.id === state.seasonId);
  const today = localDay();
  const to = s && s.end < today ? s.end : today;
  let from = s?.start || to;
  // cap at ~7 months so the catalogue stays quick
  const min = new Date(Date.parse(to) - 210 * 86400e3).toISOString().slice(0, 10);
  if (from < min) from = min;
  return { from, to };
}

$("#ndviBtn").addEventListener("click", () => setNdvi(!ndvi.on));
$("#ndviContrast").addEventListener("change", (e) => { ndvi.contrast = e.target.checked; for (const agg of NDVI_AGGS) drawOverlay(agg); });

let ndviBtnArt = null;
const MAP_THUMB = '<svg viewBox="0 0 60 60" preserveAspectRatio="none" aria-hidden="true"><rect width="60" height="60" fill="#55673f"/><path d="M0 18 22 8l16 14-12 18L0 34z" fill="#7d8a5a"/><path d="M38 22 60 14v24L44 46z" fill="#3f5232"/><path d="M0 34l26 6 18 6 16-8v22H0z" fill="#8a7b5c"/><path d="M8 0c6 12 2 26 12 38s20 14 24 22" stroke="#d8d2c0" stroke-width="2" fill="none"/></svg>';
function setNdvi(on) {
  if (on && rain.on) setRain(false);
  ndvi.on = on;
  $("#ndviBtn").setAttribute("aria-pressed", on);
  $("#ndviBar").classList.toggle("hidden", !on);
  $("#ndviLegend").classList.toggle("hidden", !on);
  // like Agworld, the corner square shows the view you'd switch to
  if (!ndviBtnArt) ndviBtnArt = $("#ndviBtn").innerHTML;
  $("#ndviBtn").innerHTML = on ? MAP_THUMB : ndviBtnArt;
  $("#ndviBtn").setAttribute("aria-label", on ? "Back to the normal map" : "Crop health (NDVI)");
  if (on) {
    if (!map.getPane("ndvi")) { map.createPane("ndvi"); map.getPane("ndvi").style.zIndex = 350; map.getPane("ndvi").classList.add("ndvi-pane"); }
    ndviLoad();
  } else {
    for (const o of Object.values(ndvi.overlays)) o.remove();
    ndvi.overlays = {};
  }
  refreshMap();
  if (state.selectedFieldId) renderPanel();
}

async function ndviLoad() {
  const gen = ++ndvi.gen;
  const { from, to } = seasonRange();
  ndvi.loadedFor = state.seasonId;
  $("#ndviDates").innerHTML = '<span class="muted" style="font-size:13px;padding:4px">Checking satellite passes…</span>';
  $("#ndviCaption").textContent = "";
  try {
    // the server looks up satellite passes a batch at a time (free-plan limit), so ask until it's done
    await Promise.all(NDVI_AGGS.map(async (agg) => {
      for (let round = 0; round < 8; round++) {
        const r = await api(`ndvi/scenes?agg=${agg}&from=${from}&to=${to}`);
        if (gen !== ndvi.gen) return;
        ndvi.scenes[agg] = r.scenes;
        if (!r.more) break;
      }
    }));
    if (gen !== ndvi.gen) return;
  } catch (err) { $("#ndviDates").innerHTML = `<span class="error">${esc(err.message)}</span>`; return; }
  renderNdviDates();
  // show the newest clear image we already have straight away, then fill in newer passes
  const best = bestDate();
  if (best) await ndviShow(best);
  await ndviFill(gen, 4);
  if (gen === ndvi.gen && !ndvi.date) { const b = bestDate(); if (b) ndviShow(b); else $("#ndviCaption").textContent = "No clear image yet this season."; }
  // then quietly work back through the rest of the season (each pass is only processed once, ever)
  await ndviFill(gen, Infinity);
}

// process the newest likely-clear passes we haven't looked at yet, a couple at a time
async function ndviFill(gen, wantPerAgg) {
  const jobs = [];
  for (const agg of NDVI_AGGS) {
    const sc = ndvi.scenes[agg] || [];
    const clear = sc.filter((s) => s.processed && s.farmCloud <= 30).length;
    const todo = sc.filter((s) => !s.processed && s.tileCloud <= 70).reverse().slice(0, Math.max(0, wantPerAgg - clear) + 2);
    for (const s of todo) jobs.push([agg, s]);
  }
  jobs.sort((a, b) => b[1].date.localeCompare(a[1].date));
  const worker = async () => {
    while (jobs.length) {
      if (gen !== ndvi.gen) return;
      const [agg, s] = jobs.shift();
      await ndviProcess(agg, s);
    }
  };
  await Promise.all([worker(), worker()]);
}

async function ndviProcess(agg, s) {
  ndvi.busy.add(s.date); renderNdviDates();
  try {
    const scene = await processOnThisDevice(agg, s);
    const list = ndvi.scenes[agg];
    if (scene.noCoverage) list.splice(list.indexOf(s), 1);
    else { s.processed = true; s.farmCloud = scene.farmCloud; ndvi.rec[s.id] = scene; }
    return scene;
  } catch (err) { console.warn(err); return null; }
  finally { ndvi.busy.delete(s.date); renderNdviDates(); }
}

// Each pass is processed once, on whichever phone or computer opens it first, then shared via the server.
let ndviLib;
async function processOnThisDevice(agg, s) {
  const known = (await api(`ndvi/result?agg=${agg}&id=${encodeURIComponent(s.id)}`)).scene;
  if (known) return known;
  ndviLib ||= import("./ndvi-process.js");
  const { processScene } = await ndviLib;
  const { rec, png } = await processScene(s, state.fields.filter((f) => f.aggregation === agg));
  return (await api("ndvi/result", { method: "POST", body: { agg, id: s.id, rec, png } })).scene;
}

function dateGroups() {
  const by = new Map();
  for (const agg of NDVI_AGGS) for (const s of ndvi.scenes[agg] || []) {
    if (!by.has(s.date)) by.set(s.date, []);
    by.get(s.date).push({ agg, ...s });
  }
  return [...by.entries()].sort((a, b) => b[0].localeCompare(a[0]));
}
function bestDate() {
  for (const [date, list] of dateGroups()) if (list.some((s) => s.processed && s.farmCloud <= 20)) return date;
  for (const [date, list] of dateGroups()) if (list.some((s) => s.processed && s.farmCloud <= 60)) return date;
  return null;
}

function renderNdviDates() {
  const groups = dateGroups().filter(([d, list]) => list.some((s) => s.processed ? s.farmCloud <= 80 : s.tileCloud <= 70));
  if (!groups.length) { $("#ndviDates").innerHTML = '<span class="muted" style="font-size:13px;padding:4px">No satellite passes found for this season.</span>'; return; }
  $("#ndviDates").innerHTML = groups.map(([d, list]) => {
    const done = list.filter((s) => s.processed);
    const cloud = done.length ? Math.max(...done.map((s) => s.farmCloud)) : null;
    const sub = cloud === null ? "…" : cloud <= 5 ? "☀️ clear" : `☁️ ${cloud}%`;
    const short = new Date(d + "T00:00:00").toLocaleDateString("en-AU", { day: "numeric", month: "short" });
    return `<button type="button" data-date="${d}" class="${d === ndvi.date ? "on" : ""} ${ndvi.busy.has(d) ? "busy" : ""}">${short}<small>${sub}</small></button>`;
  }).join("");
}
$("#ndviDates").addEventListener("click", (e) => { const b = e.target.closest("button[data-date]"); if (b) ndviShow(b.dataset.date); });

// For each aggregation show the scene on that date, or its most recent clear one before it.
async function ndviShow(date) {
  ndvi.date = date;
  renderNdviDates();
  const captions = [];
  for (const agg of NDVI_AGGS) {
    const list = ndvi.scenes[agg] || [];
    let s = list.find((x) => x.date === date);
    if (s && !s.processed) await ndviProcess(agg, s);
    s = list.find((x) => x.date === date && x.processed);
    if (!s || s.farmCloud > 60) s = [...list].reverse().find((x) => x.date <= date && x.processed && x.farmCloud <= 20) || s;
    if (!s) { ndvi.overlays[agg]?.remove(); delete ndvi.overlays[agg]; delete ndvi.data[agg]; continue; }
    await loadOverlay(agg, s);
    captions.push(`${agg} Agg. ${fmtDate(s.date)}${s.farmCloud > 5 ? ` (${s.farmCloud}% cloud)` : ""}`);
  }
  if (date !== ndvi.date) return;
  const same = captions.length === 2 && captions.every((c) => c.replace(/^\S+ Agg\. /, "") === captions[0].replace(/^\S+ Agg\. /, ""));
  $("#ndviLegendDate").textContent = captions.length ? "· " + new Date(date + "T00:00:00").toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" }) : "";
  $("#ndviCaption").textContent = !captions.length ? "No image for this date." : `Sentinel-2 satellite, 10 m · ${same ? "both aggregations " + captions[0].replace(/^\S+ Agg\. /, "") : captions.join(" · ")}`;
  refreshMap();
  if (state.selectedFieldId) renderHealth(state.fieldById.get(state.selectedFieldId));
  // scroll the chosen chip into view
  $(`#ndviDates button[data-date="${date}"]`)?.scrollIntoView({ inline: "nearest", block: "nearest" });
}

async function loadOverlay(agg, s) {
  if (ndvi.data[agg]?.id === s.id) return drawOverlay(agg);
  let rec = ndvi.rec[s.id];
  if (!rec) { rec = await processOnThisDevice(agg, s); ndvi.rec[s.id] = rec; }
  if (!rec || rec.noCoverage) return;
  const res = await fetch(`/api/ndvi/img/${agg}/${s.id}.png`);
  if (!res.ok) return;
  const bmp = await createImageBitmap(await res.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
  const c = document.createElement("canvas");
  c.width = bmp.width; c.height = bmp.height;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0);
  const px = ctx.getImageData(0, 0, c.width, c.height).data;
  const vals = new Uint8Array(c.width * c.height);
  for (let i = 0; i < vals.length; i++) vals[i] = px[i * 4];
  ndvi.data[agg] = { id: s.id, date: s.date, rec, w: c.width, h: c.height, vals, fieldMask: null };
  drawOverlay(agg);
}

function rasterMask(agg) {
  const d = ndvi.data[agg];
  if (d.fieldMask) return d.fieldMask;
  const [[S, Wl], [N, E]] = d.rec.bounds;
  const fields = state.fields.filter((f) => f.aggregation === agg && !f.placeholder && f.geometry);
  const mask = new Uint16Array(d.w * d.h);
  const dLon = (E - Wl) / d.w, dLat = (N - S) / d.h;
  fields.forEach((f, fi) => {
    const rings = f.geometry.type === "Polygon" ? f.geometry.coordinates : f.geometry.coordinates.flat();
    for (let row = 0; row < d.h; row++) {
      const lat = N - (row + 0.5) * dLat, xs = [];
      for (const ring of rings) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [x1, y1] = ring[i], [x2, y2] = ring[j];
        if ((y1 > lat) !== (y2 > lat)) xs.push(x1 + ((lat - y1) / (y2 - y1)) * (x2 - x1));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const c0 = Math.max(0, Math.ceil((xs[k] - Wl) / dLon - 0.5)), c1 = Math.min(d.w - 1, Math.floor((xs[k + 1] - Wl) / dLon - 0.5));
        for (let cc = c0; cc <= c1; cc++) mask[row * d.w + cc] = fi + 1;
      }
    }
  });
  d.fieldMask = { mask, n: fields.length };
  return d.fieldMask;
}

function drawOverlay(agg) {
  const d = ndvi.data[agg];
  if (!d || !ndvi.on) return;
  const out = new ImageData(d.w, d.h);
  const o = out.data;
  // byte value -> colour
  let lut = (b) => BYTE_LUT[b];
  let perField = null;
  if (ndvi.contrast) {
    // stretch each field between its own 5th and 95th percentile, so weak patches stand out
    const { mask, n } = rasterMask(agg);
    const hist = Array.from({ length: n }, () => new Uint32Array(256));
    for (let i = 0; i < d.vals.length; i++) if (d.vals[i] >= 2 && mask[i]) hist[mask[i] - 1][d.vals[i]]++;
    perField = hist.map((h) => {
      const tot = h.reduce((a, b) => a + b, 0);
      if (!tot) return [2, 255];
      let acc = 0, lo = 2, hi = 255;
      for (let v = 0; v < 256; v++) { acc += h[v]; if (acc >= tot * 0.05) { lo = v; break; } }
      acc = 0;
      for (let v = 255; v >= 0; v--) { acc += h[v]; if (acc >= tot * 0.05) { hi = v; break; } }
      return [lo, Math.max(hi, lo + 4)];
    });
    const m = mask;
    lut = (b, i) => { const r = perField[m[i] - 1]; return r ? CONTRAST_LUT[Math.round(Math.max(0, Math.min(1, (b - r[0]) / (r[1] - r[0]))) * 255)] : CONTRAST_LUT[0]; };
  }
  for (let i = 0; i < d.vals.length; i++) {
    const b = d.vals[i];
    if (b === 0) continue;
    const j = i * 4;
    if (b === 1) { o[j] = o[j + 1] = o[j + 2] = 200; o[j + 3] = 230; continue; } // cloud
    const c = perField ? lut(b, i) : lut(b);
    o[j] = c[0]; o[j + 1] = c[1]; o[j + 2] = c[2]; o[j + 3] = 255;
  }
  const c = document.createElement("canvas");
  c.width = d.w; c.height = d.h;
  c.getContext("2d").putImageData(out, 0, 0);
  const url = c.toDataURL("image/png");
  if (ndvi.overlays[agg]) ndvi.overlays[agg].setUrl(url).setBounds(d.rec.bounds);
  else ndvi.overlays[agg] = L.imageOverlay(url, d.rec.bounds, { pane: "ndvi", interactive: false }).addTo(map);
}

function ndviMean(fieldId) {
  const f = state.fieldById.get(fieldId);
  const d = f && ndvi.data[f.aggregation];
  const st = d?.rec.fields?.[fieldId];
  return st && st.mean !== null ? st.mean : null;
}

function ndviTapValue(latlng, f) {
  const d = ndvi.data[f.aggregation];
  if (!d) return;
  const [[S, W], [N, E]] = d.rec.bounds;
  const col = Math.floor(((latlng.lng - W) / (E - W)) * d.w), row = Math.floor(((N - latlng.lat) / (N - S)) * d.h);
  if (col < 0 || row < 0 || col >= d.w || row >= d.h) return;
  const b = d.vals[row * d.w + col];
  const mean = ndviMean(f.id);
  if (b === 1) toast("Cloud over this spot on that date");
  else if (b >= 2) toast(`NDVI here ${decodeNdvi(b).toFixed(2)}${mean !== null ? ` · ${shortLabel(f)} average ${mean.toFixed(2)}` : ""}`);
}

async function renderHealth(f) {
  const el = $("#healthSection");
  if (!el || f.placeholder) return;
  const { from, to } = seasonRange();
  let hist = [];
  try { hist = (await api(`ndvi/field?fieldId=${encodeURIComponent(f.id)}&from=${from}&to=${to}`)).history; } catch { return; }
  if (state.selectedFieldId !== f.id) return;
  const pts = hist.filter((h) => h.mean !== null && h.cloud <= 30);
  if (!pts.length && !ndvi.on) { el.hidden = true; return; }
  const shown = ndvi.on ? ndvi.data[f.aggregation]?.rec.fields?.[f.id] : null;
  const showDate = ndvi.on ? ndvi.data[f.aggregation]?.date : null;
  const last = shown && shown.mean !== null ? { mean: shown.mean, date: showDate } : pts[pts.length - 1];
  let svg = "";
  if (pts.length >= 2) {
    const t0 = Date.parse(pts[0].date), t1 = Date.parse(pts[pts.length - 1].date) || t0 + 1;
    const xs = (d) => 4 + ((Date.parse(d) - t0) / Math.max(1, t1 - t0)) * 192, ys = (v) => 40 - Math.max(0, Math.min(1, v)) * 36;
    const line = pts.map((p) => `${xs(p.date).toFixed(1)},${ys(p.mean).toFixed(1)}`).join(" ");
    svg = `<svg viewBox="0 0 200 44" preserveAspectRatio="none" aria-label="NDVI through the season"><polyline points="${line}" fill="none" stroke="#2e7d32" stroke-width="2" vector-effect="non-scaling-stroke"/>${pts.map((p) => `<circle cx="${xs(p.date).toFixed(1)}" cy="${ys(p.mean).toFixed(1)}" r="2" fill="#2e7d32"/>`).join("")}</svg>`;
  }
  el.hidden = false;
  el.innerHTML = `<h3>Crop health (NDVI)</h3>${last ? `<div class="health"><span class="val" style="color:rgb(${ndviColour(last.mean)});text-shadow:0 0 1px #000">${last.mean.toFixed(2)}</span>${svg}</div>
    <div class="health-meta">Field average on ${fmtDate(last.date)}${pts.length >= 2 ? ` · ${pts.length} clear images this season` : ""}${!ndvi.on ? ' · tap the <b>NDVI</b> square on the map to see it' : ""}</div>` : `<div class="empty">No clear satellite image for this field yet.</div>`}`;
}

// ---------- tabs (phones) ----------
let baseTab = "map";
function markTab(t) { $$("#tabbar button").forEach((b) => b.classList.toggle("on", b.dataset.tab === t)); }
function setTab(t) {
  if (t === "map" || t === "fields") {
    baseTab = t;
    $("#sidebar").classList.toggle("open", t === "fields");
    $("#chat").classList.add("hidden");
    if (modal.open) modal.close();
    markTab(t);
  } else if (t === "chat") openChat();
  else if (t === "drafts") { markTab("drafts"); openDrafts(); }
  else if (t === "more") { markTab("more"); openMore(); }
}
$("#tabbar").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setTab(b.dataset.tab); });
modal.addEventListener("close", () => markTab($("#chat").classList.contains("hidden") ? baseTab : "chat"));

// ---------- phone niceties ----------
// keep the layout the height of what's actually visible (iOS keyboard, Safari bars)
if (window.visualViewport) {
  const vv = window.visualViewport;
  const fit = () => {
    document.documentElement.style.setProperty("--app-h", vv.height + "px");
    const kb = window.innerHeight - vv.height > 140;
    document.body.classList.toggle("kb-open", kb);
    if (kb) { window.scrollTo(0, 0); $("#chatLog").scrollTop = $("#chatLog").scrollHeight; }
    if (!$("#panel").classList.contains("hidden")) setSheet(sheetState);
    map?.invalidateSize();
  };
  vv.addEventListener("resize", fit);
  fit();
}
window.addEventListener("orientationchange", () => setTimeout(() => { map?.invalidateSize(); setSheet(sheetState); }, 300));

// Upload any file. Photos are shrunk first; spreadsheets and Word files also send their text,
// so the chat can read them (the original file is kept as-is).
async function uploadFile(file) {
  if (file.size > 10 * 1024 * 1024 && !file.type.startsWith("image/")) throw new Error(`${file.name} is over 10 MB`);
  const fd = new FormData();
  fd.append("file", await shrinkImage(file));
  const ext = file.name.toLowerCase().split(".").pop();
  if (ext === "xlsx" || ext === "docx") {
    try { fd.append("text", ext === "xlsx" ? await xlsxToText(file) : await docxToText(file)); }
    catch (e) { console.warn("couldn't read", file.name, e); }
  }
  if (ext === "xls" || ext === "doc") toast(`${file.name} is an old Office format I can't read. It's kept, but save it as .xlsx/.docx or PDF so the chat can read it.`);
  const { file: saved } = await api("files", { method: "POST", body: fd });
  return saved;
}

// ---- tiny readers for .xlsx and .docx (both are zip files of XML) ----
async function unzip(buf, want) {
  const dv = new DataView(buf), out = {};
  let e = buf.byteLength - 22;
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error("not a zip");
  let p = dv.getUint32(e + 16, true);
  const n = dv.getUint16(e + 10, true), dec = new TextDecoder();
  for (let i = 0; i < n; i++) {
    const method = dv.getUint16(p + 10, true), size = dv.getUint32(p + 20, true);
    const nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lho = dv.getUint32(p + 42, true);
    const name = dec.decode(new Uint8Array(buf, p + 46, nl));
    p += 46 + nl + xl + cl;
    if (!want(name)) continue;
    const start = lho + 30 + dv.getUint16(lho + 26, true) + dv.getUint16(lho + 28, true);
    const data = new Uint8Array(buf, start, size);
    if (method === 0) out[name] = dec.decode(data);
    else if (method === 8) out[name] = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
  }
  return out;
}
const xml = (s) => new DOMParser().parseFromString(s, "application/xml");
const byTag = (node, tag) => [...node.getElementsByTagNameNS("*", tag)];

async function xlsxToText(file) {
  const z = await unzip(await file.arrayBuffer(), (n) => /^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|styles\.xml|worksheets\/[^/]+\.xml)$/.test(n));
  // which cell styles are dates, so 46175 comes out as 2026-06-02
  const st = xml(z["xl/styles.xml"] || "<x/>");
  const customDate = new Set(byTag(st, "numFmt").filter((f) => /[dmy]/i.test((f.getAttribute("formatCode") || "").replace(/"[^"]*"|\[[^\]]*\]/g, ""))).map((f) => f.getAttribute("numFmtId")));
  const cellXfs = byTag(st, "cellXfs")[0];
  const dateStyle = cellXfs ? [...cellXfs.children].map((xf) => { const id = Number(xf.getAttribute("numFmtId")); return (id >= 14 && id <= 22) || (id >= 45 && id <= 47) || customDate.has(String(id)); }) : [];
  const serialDate = (v) => { const d = new Date(Math.round((Number(v) - 25569) * 86400000)); return isNaN(d) ? v : d.toISOString().slice(0, Number(v) % 1 ? 16 : 10).replace("T", " "); };
  const strings = z["xl/sharedStrings.xml"] ? byTag(xml(z["xl/sharedStrings.xml"]), "si").map((si) => byTag(si, "t").map((t) => t.textContent).join("")) : [];
  const rels = Object.fromEntries(byTag(xml(z["xl/_rels/workbook.xml.rels"] || "<x/>"), "Relationship").map((r) => [r.getAttribute("Id"), r.getAttribute("Target")]));
  const sheets = byTag(xml(z["xl/workbook.xml"] || "<x/>"), "sheet").map((s) => {
    const target = (rels[s.getAttribute("r:id")] || "").replace(/^\/?(xl\/)?/, "");
    return { name: s.getAttribute("name"), path: "xl/" + target };
  });
  const colNum = (ref) => [...ref.replace(/\d+/g, "")].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
  const csvCell = (v) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  let out = "", total = 0;
  for (const sh of sheets) {
    if (!z[sh.path]) continue;
    const lines = [];
    for (const row of byTag(xml(z[sh.path]), "row")) {
      const cells = [];
      for (const c of byTag(row, "c")) {
        const t = c.getAttribute("t"), v = byTag(c, "v")[0]?.textContent ?? "";
        const val = t === "s" ? strings[Number(v)] ?? "" : t === "inlineStr" ? byTag(c, "t").map((x) => x.textContent).join("") : t === "b" ? (v === "1" ? "TRUE" : "FALSE") : (v !== "" && (!t || t === "n") && dateStyle[Number(c.getAttribute("s") || 0)] ? serialDate(v) : v);
        cells[colNum(c.getAttribute("r") || "A1")] = val;
      }
      if (cells.some((x) => x !== undefined && x !== "")) lines.push(Array.from(cells, (x) => csvCell(String(x ?? ""))).join(","));
      if ((total += lines[lines.length - 1]?.length || 0) > 250_000) break;
    }
    out += `### Sheet: ${sh.name}\n${lines.join("\n")}\n\n`;
  }
  return out;
}

async function docxToText(file) {
  const z = await unzip(await file.arrayBuffer(), (n) => n === "word/document.xml");
  const body = byTag(xml(z["word/document.xml"] || "<x/>"), "body")[0];
  if (!body) return "";
  const para = (p) => byTag(p, "t").map((t) => t.textContent).join("");
  const lines = [];
  for (const node of body.children) {
    if (node.localName === "p") lines.push(para(node));
    else if (node.localName === "tbl") for (const tr of byTag(node, "tr")) lines.push(byTag(tr, "tc").map((tc) => byTag(tc, "p").map(para).join(" ")).join(" | "));
  }
  return lines.join("\n").replace(/\n{3,}/g, "\n\n");
}

// phone photos are big; shrink before uploading (faster on 3G, and keeps storage down)
async function shrinkImage(file) {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  try {
    const bmp = await createImageBitmap(file);
    const max = 2000, scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size < 1.5e6) return file;
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.85));
    return blob ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
  } catch { return file; }
}

function setOffline(off) {
  const pill = $("#offlinePill");
  pill.textContent = navigator.onLine ? "Saved copy" : "No signal";
  pill.classList.toggle("hidden", !off && navigator.onLine);
}
window.addEventListener("online", () => { setOffline(false); if (state.user) loadRecords().catch(() => {}); });
window.addEventListener("offline", () => setOffline(true));

function maybeInstallTip() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (!ios || navigator.standalone || localStorage.getItem("installTipDone")) return;
  setTimeout(() => $("#installTip").classList.remove("hidden"), 1500);
}
$("#installTipClose").addEventListener("click", () => { $("#installTip").classList.add("hidden"); localStorage.setItem("installTipDone", "1"); });

if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});

// ---------- start ----------
async function start() {
  document.body.classList.toggle("is-admin", state.user.role === "admin");
  $("#menuUser").textContent = `${state.user.name} · ${state.user.role === "admin" ? "admin" : "staff"}`;
  $("#auth").classList.add("hidden");
  $("#app").classList.remove("hidden");
  if (!map) {
    const [{ fields }, { colours }, { names }] = await Promise.all([api("fields"), api("cropcolours"), api("fieldnames")]);
    state.cropColours = colours;
    state.labels = names;
    state.fields = fields;
    state.fieldById = new Map(fields.map((f) => [f.id, f]));
    await loadSeasons();
    state.records = (await api(`records?season=${encodeURIComponent(state.seasonId)}`)).records;
    state.plan = (await api(`cropplan?season=${encodeURIComponent(state.seasonId)}`)).plan;
    initMap();
    maybeInstallTip();
  } else {
    await loadSeasons();
  }
  await loadRecords();
  loadInbox();
}

(async function boot() {
  try {
    const s = await api("status");
    if (s.user) { state.user = s.user; await start(); }
    else showAuth(s.setupNeeded);
  } catch (err) {
    showAuth(false);
    $("#authError").textContent = err.message;
  }
})();

// ---------- rainfall: your own gauges on the map, read by hand or sent in automatically ----------
// A day's rain is the 24 hours to 9 am that morning (the Bureau's convention).
const rain = { on: false, gauges: [], totals: new Map(), period: "1", markers: [], placing: false };
const RAIN_PERIODS = [["1", "Last 24 h"], ["7", "7 days"], ["30", "30 days"], ["season", "Season"]];
const RAIN_BTN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 15a4 4 0 0 1-.5-8 5.5 5.5 0 0 1 10.6 1.5A3.5 3.5 0 0 1 17 15z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 18l-1 2.5M12 18l-1 2.5M16 18l-1 2.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';

// periods end with tomorrow's rain day, which holds anything an automatic gauge has sent since 9 am
function rainRange() {
  const today = localDay();
  const t = new Date(today + "T12:00:00"); t.setDate(t.getDate() + 1);
  const to = localDay(t);
  if (rain.period === "season") {
    const s = state.seasons.find((x) => x.id === state.seasonId);
    return { from: s?.start || today, to: s && s.end < to ? s.end : to, today };
  }
  const d = new Date(today + "T12:00:00");
  d.setDate(d.getDate() - (Number(rain.period) - 1));
  return { from: localDay(d), to, today };
}

async function rainLoad() {
  const { from, to } = rainRange();
  const [g, s] = await Promise.all([api("rain/gauges"), api(`rain/summary?from=${from}&to=${to}`)]);
  rain.gauges = g.gauges;
  rain.totals = new Map(s.totals.map((t) => [t.id, t]));
  rainDraw();
}

function rainDraw() {
  for (const m of rain.markers) m.remove();
  rain.markers = [];
  $("#rainBar").classList.toggle("hidden", !rain.on);
  if (!rain.on) return;
  const admin = state.user.role === "admin";
  const { from, to } = rainRange();
  $("#rainBar").innerHTML = `<div class="rain-periods">${RAIN_PERIODS.map(([v, l]) => `<button type="button" data-rp="${v}" class="${rain.period === v ? "on" : ""}">${l}</button>`).join("")}</div>
    <div class="rain-foot"><span class="muted">${rain.gauges.length ? ({ "1": "Since 9 am yesterday", "7": "Last 7 days, to now", "30": "Last 30 days, to now", season: "This season, to now" })[rain.period] : "No gauges yet"}</span>
    <span><button type="button" class="btn small primary" data-rain="enter">Enter rain</button>${admin ? ' <button type="button" class="btn small" data-rain="add">+ Gauge</button>' : ""}</span></div>`;
  for (const g of rain.gauges) {
    const t = rain.totals.get(g.id);
    const mm = t && t.days ? `${fmtNum(t.total)} mm` : "–";
    const icon = L.divIcon({ className: "rain-pin", html: `<div class="rain-bubble${t && t.total > 0 ? " wet" : ""}"><b>${esc(mm)}</b><small>${esc(g.name)}</small></div>`, iconSize: null, iconAnchor: [0, 0] });
    // own pane above the field names, so the figures are never covered
    if (!map.getPane("rain")) { map.createPane("rain"); map.getPane("rain").style.zIndex = 700; }
    const m = L.marker([g.lat, g.lon], { icon, pane: "rain" }).addTo(map);
    m.on("click", () => openGauge(g.id));
    rain.markers.push(m);
  }
}

function setRain(on) {
  rain.on = on;
  $("#rainBtn").setAttribute("aria-pressed", on);
  if (on && ndvi.on) setNdvi(false);
  if (on) rainLoad().catch((e) => toast(e.message)); else { rain.placing = false; rainDraw(); }
}

$("#rainBtn").addEventListener("click", () => setRain(!rain.on));
$("#rainBar").addEventListener("click", (e) => {
  const p = e.target.closest("[data-rp]")?.dataset.rp;
  if (p) { rain.period = p; rainLoad().catch((err) => toast(err.message)); return; }
  const act = e.target.closest("[data-rain]")?.dataset.rain;
  if (act === "enter") openRainEntry();
  if (act === "add") {
    rain.placing = true;
    toast("Tap the map where the gauge is");
  }
});

// placing a new gauge: the next tap on the map (fields included) sets where it is
function rainMapTap(latlng) {
  if (!rain.placing) return false;
  rain.placing = false;
  openGaugeForm({ lat: latlng.lat, lon: latlng.lng });
  return true;
}

function openGaugeForm(g) {
  const farms = [...new Set(state.fields.map((f) => f.farm))];
  openModal(`<h2>${g.id ? "Edit gauge" : "New rain gauge"}</h2>
    <label>Name<input name="name" value="${esc(g.name || "")}" placeholder="e.g. House gauge, Field 8 pump" required></label>
    <label>Farm<select name="farm">${farms.map((f) => `<option ${f === g.farm ? "selected" : ""}>${esc(f)}</option>`).join("")}</select></label>
    <label>Device id (for automatic readings, optional)<input name="externalId" value="${esc(g.externalId || "")}" placeholder="the gauge's serial or id in its own app"></label>
    <p class="muted">Location ${g.lat.toFixed(5)}, ${g.lon.toFixed(5)}${g.id ? ' · <button type="button" class="link-btn" id="gaugeHere">use my location</button>' : ""}</p>
    <p class="error"></p>
    <div class="btns">${g.id ? '<button class="btn danger" value="delete" formnovalidate>Delete</button>' : ""}<button class="btn" value="cancel" formnovalidate>Cancel</button><button class="btn primary" value="save">Save</button></div>`,
  async (fd, v) => {
    if (v === "delete") {
      if (!confirm(`Delete ${g.name} and all its readings?`)) return true;
      await api(`rain/gauges/${encodeURIComponent(g.id)}`, { method: "DELETE" });
      toast("Gauge deleted");
    } else {
      await api("rain/gauges", { method: "POST", body: { ...g, name: fd.get("name"), farm: fd.get("farm"), externalId: fd.get("externalId") } });
      toast("Gauge saved");
    }
    await rainLoad();
  });
  $("#gaugeHere")?.addEventListener("click", () => navigator.geolocation?.getCurrentPosition((p) => {
    g.lat = p.coords.latitude; g.lon = p.coords.longitude;
    $("#gaugeHere").parentElement.firstChild.textContent = `Location ${g.lat.toFixed(5)}, ${g.lon.toFixed(5)} · `;
  }, () => toast("Couldn't get your location")));
}

async function openGauge(id) {
  const g = rain.gauges.find((x) => x.id === id);
  if (!g) return;
  const admin = state.user.role === "admin";
  const { readings } = await api(`rain/readings/${encodeURIComponent(id)}`);
  const recent = readings.slice(-60).reverse();
  const today = localDay();
  const sum = (days) => { const d = new Date(today + "T12:00:00"); d.setDate(d.getDate() - days + 1); const f = localDay(d); return readings.filter((r) => r.date >= f).reduce((t, r) => t + r.mm, 0); };
  const year = readings.filter((r) => r.date >= today.slice(0, 4) + "-01-01").reduce((t, r) => t + r.mm, 0);
  openModal(`<h2>🌧️ ${esc(g.name)}</h2>
    <p class="muted">${esc(g.farm)}${g.externalId ? ` · device ${esc(g.externalId)}` : ""}</p>
    <div class="rain-stats"><div><b>${fmtNum(sum(7))}</b> mm<br><small>7 days</small></div><div><b>${fmtNum(sum(30))}</b> mm<br><small>30 days</small></div><div><b>${fmtNum(year)}</b> mm<br><small>since 1 Jan</small></div></div>
    <div class="row"><label>Date (rain to 9 am)<input name="date" type="date" value="${today}" max="${today}"></label><label>Rain (mm)<input name="mm" type="number" step="0.1" min="0" inputmode="decimal" placeholder="0"></label></div>
    <p class="error"></p>
    <div class="btns">${admin ? '<button class="btn" value="edit" formnovalidate>Edit gauge</button>' : ""}<button class="btn" value="cancel" formnovalidate>Close</button><button class="btn primary" value="save">Save reading</button></div>
    <table class="list-table rain-table"><tr><th>To 9 am</th><th>mm</th><th></th></tr>
    ${recent.map((r) => `<tr><td>${fmtDate(r.date)}</td><td><b>${fmtNum(r.mm)}</b></td><td class="muted">${r.source === "auto" ? "auto" : esc(r.by || "")}${admin ? ` <button class="link-btn" value="del:${r.date}" formnovalidate>delete</button>` : ""}</td></tr>`).join("") || '<tr><td colspan="3" class="muted">No readings yet</td></tr>'}</table>`,
  async (fd, v) => {
    if (v === "edit") { setTimeout(() => openGaugeForm({ ...g }), 0); return; }
    if (v?.startsWith("del:")) {
      await api(`rain/readings/${encodeURIComponent(id)}?date=${v.slice(4)}`, { method: "DELETE" });
    } else {
      if (fd.get("mm") === "") throw new Error("Enter the rain in mm (0 if none)");
      await api("rain/readings", { method: "POST", body: { gaugeId: id, date: fd.get("date"), mm: fd.get("mm") } });
      toast(`${fd.get("mm")} mm saved for ${g.name}`);
    }
    await rainLoad();
    setTimeout(() => openGauge(id), 0);
  });
}

// the morning round: one box per gauge
async function openRainEntry() {
  if (!rain.gauges.length) await rainLoad().catch(() => {});
  const today = localDay();
  if (!rain.gauges.length) {
    openModal(`<h2>Enter rain</h2><p>No gauges yet. ${state.user.role === "admin" ? "Turn on the rain map (🌧 button) and tap <b>+ Gauge</b>, then tap where the gauge is." : "Ask Angus to add the gauges."}</p><div class="btns"><button class="btn primary" value="cancel">OK</button></div>`, async () => {});
    return;
  }
  openModal(`<h2>Enter rain</h2>
    <label>Date (rain to 9 am)<input name="date" type="date" value="${today}" max="${today}"></label>
    ${rain.gauges.map((g) => `<label class="rain-line"><span>${esc(g.name)} <small class="muted">${esc(g.farm)}</small></span><input name="g_${esc(g.id)}" type="number" step="0.1" min="0" inputmode="decimal" placeholder="mm"></label>`).join("")}
    <p class="muted">Leave a gauge blank to skip it. Enter 0 for a dry gauge.</p>
    <p class="error"></p>
    <div class="btns"><button class="btn" value="cancel" formnovalidate>Cancel</button><button class="btn primary">Save</button></div>`,
  async (fd) => {
    let n = 0;
    for (const g of rain.gauges) {
      const v = fd.get(`g_${g.id}`);
      if (v === "" || v === null) continue;
      await api("rain/readings", { method: "POST", body: { gaugeId: g.id, date: fd.get("date"), mm: v } });
      n++;
    }
    if (!n) throw new Error("Enter at least one gauge");
    toast(`Saved ${n} reading${n > 1 ? "s" : ""}`);
    if (rain.on) await rainLoad();
  });
}

// admin: the address and code an automatic gauge (or a small script) sends readings to
async function openRainFeed() {
  const s = await api("rain/feed");
  const url = `${location.origin}/api/rain/feed`;
  openModal(`<h2>Automatic gauge readings</h2>
    <p>Gauges that can send readings to a web address (directly, or through a small script or their maker's integration) post them here. Each gauge needs its <b>device id</b> set on the map first.</p>
    <p><b>Address</b><br><code class="script-box">${esc(url)}</code></p>
    <p><b>Feed code</b>: ${s.configured ? `set up ${fmtDate(s.createdAt?.slice(0, 10))} by ${esc(s.createdBy || "")}${s.lastReceivedAt ? ` · last reading ${new Date(s.lastReceivedAt).toLocaleString("en-AU")}` : " · nothing received yet"}` : "not set up yet"}</p>
    <div id="feedToken"></div>
    <p class="muted">Send header <code>x-rain-token</code> with the code and JSON like<br><code>{"gauge":"DEVICE-ID","mm":2.4,"time":"2026-12-12T06:40:00+11:00"}</code><br>Each report adds to that morning's 9 am total. A gauge that reports its own daily total can send <code>"kind":"day","date":"2026-12-12"</code> instead.</p>
    <p class="error"></p>
    <div class="btns"><button class="btn" value="cancel" formnovalidate>Close</button><button class="btn primary" value="token">${s.configured ? "Make a new code" : "Make a code"}</button></div>`,
  async (fd, v) => {
    if (v !== "token") return;
    if (s.configured && !confirm("The old code stops working straight away. Make a new one?")) return true;
    const { token } = await api("rain/feed-token", { method: "POST" });
    $("#feedToken").innerHTML = `<p><b>New code</b> (shown once, copy it now):</p><code class="script-box">${esc(token)}</code>`;
    return true;
  });
}
