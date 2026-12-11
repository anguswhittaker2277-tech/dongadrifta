// Whittaker Farm Records - front end. Plain JS, no build step.
const $ = (s, el = document) => el.querySelector(s);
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
  chatBusy: false,
};

// ---------- API ----------
async function api(path, opts = {}) {
  const res = await fetch(`/api/${path}`, {
    ...opts,
    headers: opts.body && !(opts.body instanceof FormData) ? { "content-type": "application/json", ...(opts.headers || {}) } : opts.headers,
    body: opts.body && !(opts.body instanceof FormData) ? JSON.stringify(opts.body) : opts.body,
  });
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
const CROP_COLOURS = {
  cotton: "#f4f1e8", wheat: "#f2c94c", barley: "#e8a33d", chickpea: "#9ccc65", chickpeas: "#9ccc65",
  faba: "#4caf50", "faba bean": "#4caf50", "faba beans": "#4caf50", canola: "#fff176", sorghum: "#c0392b",
  corn: "#ff8a65", maize: "#ff8a65", mungbean: "#26a69a", mungbeans: "#26a69a", oats: "#d7ccc8",
  sunflower: "#ffca28", fallow: "#8d6e63", pasture: "#7cb342",
};
function cropColour(crop) {
  if (!crop) return null;
  const k = crop.trim().toLowerCase();
  if (CROP_COLOURS[k]) return CROP_COLOURS[k];
  for (const [name, col] of Object.entries(CROP_COLOURS)) if (k.includes(name)) return col;
  let h = 0; for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return `hsl(${h} 60% 60%)`;
}
const TYPE_LABEL = { spray: "Spray", fertiliser: "Fertiliser", planting: "Planting", note: "Note" };
const TYPE_ICON = { spray: "💧", fertiliser: "🌱", planting: "🌾", note: "📝" };
function fmtDate(d) {
  if (!d) return "";
  const dt = new Date(d + "T00:00:00");
  return dt.toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });
}
const fmtNum = (n) => (n === null || n === undefined || n === "" ? "" : Number(n).toLocaleString("en-AU", { maximumFractionDigits: 2 }));
const fieldName = (f) => (f ? `${f.farm} ${f.name}` : "Unknown field");
const prodLine = (p) => `${esc(p.name)}${p.rate !== null && p.rate !== undefined ? ` <b>${fmtNum(p.rate)}</b> ${esc(p.unit || "")}` : ""}`;

function seasonCrop(fieldId) {
  const plantings = state.records.filter((r) => r.fieldId === fieldId && r.type === "planting" && r.crop);
  plantings.sort((a, b) => b.date.localeCompare(a.date));
  return plantings[0] || null;
}
const draftsFor = (fieldId) => state.records.filter((r) => r.type === "spray" && r.status === "draft" && (!fieldId || r.fieldId === fieldId));

// ---------- auth ----------
let setupMode = false;
function showAuth(setup) {
  setupMode = setup;
  $("#app").classList.add("hidden");
  $("#auth").classList.remove("hidden");
  $("#setupCodeRow").classList.toggle("hidden", !setup);
  $("#setupNameRow").classList.toggle("hidden", !setup);
  $("#authIntro").textContent = setup ? "First-time setup: create the admin login. You need the setup code from Netlify." : "Log in to see the farm maps and records.";
  $("#authBtn").textContent = setup ? "Create admin login" : "Log in";
  $("#authForm [name=password]").autocomplete = setup ? "new-password" : "current-password";
}

$("#authForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  $("#authError").textContent = "";
  try {
    const d = setupMode
      ? await api("setup", { method: "POST", body: { code: f.get("code"), name: f.get("name"), email: f.get("email"), password: f.get("password") } })
      : await api("login", { method: "POST", body: { email: f.get("email"), password: f.get("password") } });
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

  for (const f of state.fields) {
    const layer = L.geoJSON(f.geometry, { style: () => fieldStyle(f) });
    layer.on("click", () => selectField(f.id, { pan: false }));
    layer.addTo(map);
    layerById.set(f.id, layer);
    const label = L.tooltip({ permanent: true, direction: "center", className: "field-label", interactive: false })
      .setLatLng(f.centroid).setContent(labelHtml(f));
    label.addTo(map);
    labelById.set(f.id, label);
  }

  const tools = document.createElement("div");
  tools.className = "map-tools";
  tools.innerHTML = `<button class="btn small" data-zoom="Wingfield">Wingfield</button><button class="btn small" data-zoom="Wilona">Wilona</button><button class="btn small" data-zoom="me" title="Show where I am">📍</button>`;
  $(".map-wrap").appendChild(tools);
  tools.addEventListener("click", (e) => {
    const z = e.target.dataset.zoom;
    if (!z) return;
    if (z === "me") return locateMe();
    zoomTo(state.fields.filter((f) => f.aggregation === z));
  });

  map.on("zoomend", () => $(".map-wrap").classList.toggle("far", map.getZoom() < 13));
  map.on("moveend", () => { const c = map.getCenter(); localStorage.setItem("mapView", JSON.stringify([c.lat, c.lng, map.getZoom()])); });
  const saved = JSON.parse(localStorage.getItem("mapView") || "null");
  if (saved) map.setView([saved[0], saved[1]], saved[2]);
  else zoomTo(state.fields.filter((f) => f.aggregation === "Wingfield"));
}

function zoomTo(fields) {
  const b = L.latLngBounds([]);
  for (const f of fields) b.extend(layerById.get(f.id).getBounds());
  if (b.isValid()) map.fitBounds(b, { padding: [30, 30] });
}

let meMarker;
function locateMe() {
  if (!navigator.geolocation) return toast("This device can't share its location");
  navigator.geolocation.getCurrentPosition((pos) => {
    const ll = [pos.coords.latitude, pos.coords.longitude];
    if (meMarker) meMarker.setLatLng(ll); else meMarker = L.circleMarker(ll, { radius: 8, color: "#fff", weight: 3, fillColor: "#1e88e5", fillOpacity: 1 }).addTo(map);
    map.setView(ll, Math.max(map.getZoom(), 15));
  }, () => toast("Couldn't get your location"));
}

function fieldStyle(f) {
  const p = seasonCrop(f.id);
  const col = cropColour(p?.crop);
  const selected = state.selectedFieldId === f.id;
  return {
    color: selected ? "#ffeb3b" : draftsFor(f.id).length ? "#f2c94c" : "#ffffff",
    weight: selected ? 4 : 2,
    dashArray: f.placeholder ? "5 5" : null,
    fillColor: col || "#4aa3ff",
    fillOpacity: col ? 0.45 : 0.12,
  };
}

function labelHtml(f) {
  const p = seasonCrop(f.id);
  return `${esc(f.name)}${p ? `<small>${esc(p.crop)}</small>` : ""}`;
}

function refreshMap() {
  for (const f of state.fields) {
    layerById.get(f.id).setStyle(fieldStyle(f));
    labelById.get(f.id).setContent(labelHtml(f));
  }
}

// ---------- sidebar ----------
function fieldMatches(f) {
  if (state.agg !== "all" && f.aggregation !== state.agg) return false;
  const q = state.search.trim().toLowerCase();
  if (!q) return true;
  const hay = [f.name, f.farm, f.opsName, ...(f.agworldNames || []), seasonCrop(f.id)?.crop || ""].join(" ").toLowerCase();
  return q.split(/\s+/).every((w) => hay.includes(w));
}

function renderSidebar() {
  const list = $("#fieldList");
  const byFarm = new Map();
  for (const f of state.fields.filter(fieldMatches)) {
    if (!byFarm.has(f.farm)) byFarm.set(f.farm, []);
    byFarm.get(f.farm).push(f);
  }
  let html = "";
  for (const [farm, fields] of byFarm) {
    const ha = fields.reduce((s, f) => s + (f.placeholder ? 0 : f.areaHa || 0), 0);
    html += `<div class="farm-head"><span>${esc(farm)}</span><span>${ha ? fmtNum(Math.round(ha)) + " ha" : ""}</span></div>`;
    for (const f of fields) {
      const p = seasonCrop(f.id);
      const col = cropColour(p?.crop);
      html += `<div class="field-row ${state.selectedFieldId === f.id ? "on" : ""}" data-id="${esc(f.id)}">
        <span class="swatch" style="background:${col || "transparent"}"></span>
        <span class="name">${esc(f.name)}</span>
        <span class="crop">${p ? esc(p.crop + (p.variety ? " · " + p.variety : "")) : f.placeholder ? "placeholder" : ""}</span>
        ${draftsFor(f.id).length ? '<span class="draft-dot" title="Draft spray rec waiting"></span>' : ""}
        <span class="ha">${fmtNum(f.areaHa)} ha</span>
      </div>`;
    }
  }
  list.innerHTML = html || '<p class="empty" style="padding:12px">No fields match.</p>';

  // legend: crops in this season
  const crops = [...new Set(state.records.filter((r) => r.type === "planting" && r.crop).map((r) => r.crop))];
  $("#legend").innerHTML = crops.length
    ? crops.map((c) => `<span><i class="swatch" style="background:${cropColour(c)}"></i>${esc(c)}</span>`).join("") + '<span><i class="swatch" style="background:transparent;border-color:#f2c94c;border-width:2px"></i>draft rec</span>'
    : '<span>No crops recorded for this season yet</span>';

  const n = draftsFor().length;
  $("#draftCount").textContent = n;
  $("#draftCount").classList.toggle("zero", n === 0);
}

$("#fieldList").addEventListener("click", (e) => {
  const row = e.target.closest(".field-row");
  if (row) { selectField(row.dataset.id, { pan: true }); $("#sidebar").classList.remove("open"); }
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
$("#sidebarToggle").addEventListener("click", () => $("#sidebar").classList.toggle("open"));

// ---------- field panel ----------
function selectField(id, { pan }) {
  const prev = state.selectedFieldId;
  state.selectedFieldId = id;
  if (prev && layerById.get(prev)) layerById.get(prev).setStyle(fieldStyle(state.fieldById.get(prev)));
  const f = state.fieldById.get(id);
  layerById.get(id).setStyle(fieldStyle(f));
  layerById.get(id).bringToFront();
  if (pan) map.fitBounds(layerById.get(id).getBounds(), { padding: [60, 60], maxZoom: 16 });
  renderSidebar();
  renderPanel();
}

function closePanel() {
  const prev = state.selectedFieldId;
  state.selectedFieldId = null;
  if (prev) layerById.get(prev).setStyle(fieldStyle(state.fieldById.get(prev)));
  $("#panel").classList.add("hidden");
  renderSidebar();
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
    r.source?.kind === "pdf" || r.source?.kind === "chat" ? '<span class="badge chat">via chat</span>' : "",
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
  const recs = state.records.filter((r) => r.fieldId === f.id);
  const drafts = recs.filter((r) => r.status === "draft");
  const done = recs.filter((r) => r.status !== "draft").sort((a, b) => (b.actual?.date || b.date).localeCompare(a.actual?.date || a.date));
  const p = seasonCrop(f.id);
  const admin = state.user.role === "admin";
  const aliases = [f.opsName && `Ops: ${f.opsName}`, f.agworldNames?.length && `Agworld: ${f.agworldNames.join(", ")}`].filter(Boolean).join(" · ");
  const season = state.seasons.find((s) => s.id === state.seasonId);
  panel.innerHTML = `
    <div class="panel-head">
      <button class="icon-btn close" data-act="close" aria-label="Close">✕</button>
      <h2><span class="swatch" style="background:${cropColour(p?.crop) || "transparent"}"></span>${esc(fieldName(f))}</h2>
      <div class="sub">${fmtNum(f.areaHa)} ha${f.placeholder ? " · placeholder, no real boundary" : ""}${aliases ? " · " + esc(aliases) : ""}</div>
      <div class="crop-line">${p ? `<b>${esc(p.crop)}</b>${p.variety ? " · " + esc(p.variety) : ""} · planted ${fmtDate(p.date)}` : `<span class="muted">No crop recorded for ${esc(season?.name || "this season")}</span>`}</div>
    </div>
    <div class="actions">
      <button class="btn small" data-act="add" data-type="spray-draft">+ Spray rec</button>
      ${admin ? `<button class="btn small" data-act="add" data-type="spray-actual">+ Spray done</button>
      <button class="btn small" data-act="add" data-type="fertiliser">+ Fertiliser</button>
      <button class="btn small" data-act="add" data-type="planting">+ Planting</button>` : ""}
      <button class="btn small" data-act="add" data-type="note">+ Note</button>
      <button class="btn small" data-act="ask">💬 Ask about ${esc(f.name)}</button>
    </div>
    <div class="section">
      <h3>Draft recs waiting (${drafts.length})</h3>
      ${drafts.length ? drafts.map(recordHtml).join("") : '<div class="empty">None.</div>'}
    </div>
    <div class="section">
      <h3>${esc(season?.name || "Season")} records (${done.length})</h3>
      ${done.length ? done.map(recordHtml).join("") : '<div class="empty">Nothing recorded yet this season.</div>'}
    </div>`;
  panel.classList.remove("hidden");
}

$("#panel").addEventListener("click", async (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const act = b.dataset.act;
  const rec = state.records.find((r) => r.id === b.dataset.id);
  if (act === "close") return closePanel();
  if (act === "add") return openRecordForm({ kind: b.dataset.type, fieldIds: [state.selectedFieldId] });
  if (act === "ask") { openChat(); $("#chatText").value = `What's been done on ${fieldName(state.fieldById.get(state.selectedFieldId))} this season?`; $("#chatText").focus(); return; }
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
function readProducts(fd) {
  const names = fd.getAll("p_name"), rates = fd.getAll("p_rate"), units = fd.getAll("p_unit");
  return names.map((name, i) => ({ name: name.trim(), rate: rates[i] === "" ? null : Number(rates[i]), unit: units[i].trim() })).filter((p) => p.name);
}
modalForm.addEventListener("click", (e) => {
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
  const today = new Date().toISOString().slice(0, 10);
  const titles = { "spray-draft": "Spray rec (draft)", "spray-actual": "Spray done", fertiliser: "Fertiliser", planting: "Planting", note: "Note" };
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

  openModal(`
    <h2>${editing ? "Edit " : "New "}${titles[kind]}</h2>
    ${editing ? `<p class="muted">${esc(fieldName(state.fieldById.get(r.fieldId)))}</p>` : fieldPicker(fieldIds)}
    ${body}
    <label>${kind === "note" ? "Note" : "Notes"}<textarea name="notes" rows="${kind === "note" ? 4 : 2}" ${kind === "note" ? "required" : ""}>${esc(r.notes)}</textarea></label>
    ${!editing ? `<label>Attach PDF or photo (optional)<input type="file" name="file" accept="application/pdf,image/*"></label>` : ""}
    ${datalists()}
    <p class="error"></p>
    <div class="btns"><button class="btn" value="cancel" formnovalidate>Cancel</button><button class="btn primary" value="save">Save</button></div>`,
  async (fd) => {
    const type = kind.startsWith("spray") ? "spray" : kind;
    const data = { type, status: kind === "spray-draft" ? "draft" : "actual", seasonId: r.seasonId || state.seasonId, notes: fd.get("notes") || "" };
    for (const k of ["date", "crop", "variety", "rate", "rateUnit", "agronomist", "recNumber", "waterRate", "target", "method", "areaHa"]) if (fd.has(k)) data[k] = fd.get(k);
    if (kind !== "planting" && kind !== "note") data.products = readProducts(fd);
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
        const up = new FormData(); up.append("file", file);
        const { file: saved } = await api("files", { method: "POST", body: up });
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
  const today = new Date().toISOString().slice(0, 10);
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
$("#draftsBtn").addEventListener("click", () => {
  const drafts = draftsFor().sort((a, b) => a.date.localeCompare(b.date));
  const groups = new Map();
  for (const d of drafts) { const k = d.recId || d.id; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(d); }
  const season = state.seasons.find((s) => s.id === state.seasonId);
  let html = `<h2>Draft spray recs, ${esc(season?.name || "")}</h2>`;
  if (!drafts.length) html += '<p class="muted">No drafts waiting. Drop a rec PDF into the chat, or add one from a field.</p>';
  for (const recs of groups.values()) {
    const r0 = recs[0];
    html += `<div class="rec draft"><div class="rec-top"><span class="rec-type">${fmtDate(r0.date)}${r0.agronomist ? " · " + esc(r0.agronomist) : ""}${r0.recNumber ? " #" + esc(r0.recNumber) : ""}</span></div>
      <div class="rec-body">${r0.products.map((p) => `<span class="prod">${prodLine(p)}</span>`).join("")}${r0.target ? `<span class="k">Target</span> ${esc(r0.target)}` : ""}</div>
      <div class="rec-btns">${recs.map((r) => `<button type="button" class="btn small" data-goto="${esc(r.fieldId)}">${esc(fieldName(state.fieldById.get(r.fieldId)))}</button>`).join("")}</div></div>`;
  }
  html += `<div class="btns"><button class="btn" value="cancel">Close</button></div>`;
  openModal(html, async () => {});
});
modalForm.addEventListener("click", (e) => {
  const id = e.target.dataset?.goto;
  if (id) { modal.close(); selectField(id, { pan: true }); }
});

// ---------- menu, admin ----------
$("#menuBtn").addEventListener("click", (e) => { e.stopPropagation(); $("#menuList").classList.toggle("hidden"); });
document.addEventListener("click", () => $("#menuList").classList.add("hidden"));
$("#menuList").addEventListener("click", async (e) => {
  const act = e.target.dataset.action;
  if (act === "logout") { await api("logout", { method: "POST" }); location.reload(); }
  if (act === "password") openModal(`<h2>Change password</h2><label>New password<input name="password" type="password" minlength="8" required autocomplete="new-password"></label><p class="error"></p><div class="btns"><button class="btn" value="cancel" formnovalidate>Cancel</button><button class="btn primary">Save</button></div>`,
    async (fd) => { await api("password", { method: "POST", body: { password: fd.get("password") } }); toast("Password changed"); });
  if (act === "users") openUsers();
  if (act === "seasons") openSeasons();
});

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
      await api("users", { method: "POST", body: { name: fd.get("name"), email: fd.get("email"), password: fd.get("password"), role: fd.get("role") } });
      toast("Login added");
    }
    setTimeout(openUsers, 0);
  });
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

// ---------- seasons & records ----------
async function loadSeasons() {
  state.seasons = (await api("seasons")).seasons;
  const t = new Date().toISOString().slice(0, 10);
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
});

async function loadRecords() {
  state.records = (await api(`records?season=${encodeURIComponent(state.seasonId)}`)).records;
  refreshMap();
  renderSidebar();
  if (state.selectedFieldId) renderPanel();
}

// ---------- chat ----------
function openChat() { $("#chat").classList.remove("hidden"); setTimeout(() => $("#chatText").focus(), 50); }
$("#chatBtn").addEventListener("click", () => $("#chat").classList.contains("hidden") ? openChat() : $("#chat").classList.add("hidden"));
$("#chatClose").addEventListener("click", () => $("#chat").classList.add("hidden"));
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
      const fd = new FormData(); fd.append("file", file);
      const { file: saved } = await api("files", { method: "POST", body: fd });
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
  const files = (p.records?.[0]?.files || []).map((f) => `<a class="file" href="/api/${esc(f.key)}" target="_blank" rel="noopener">📄 ${esc(f.name)}</a>`).join(" ");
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
  let botText = "";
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
          botText += ev.text; botEl.innerHTML = md(botText);
          $("#chatLog").scrollTop = $("#chatLog").scrollHeight;
        }
        if (ev.type === "proposal") {
          if (botEl && !botText) botEl.remove();
          $("#chatLog").appendChild(renderProposal(ev.proposal));
          $("#chatLog").scrollTop = $("#chatLog").scrollHeight;
          botEl = null;
        }
        if (ev.type === "error") addMsg("err", esc(ev.message));
      }
    }
    if (botEl && !botText) botEl.remove();
  } catch (err) {
    if (botEl && !botText) botEl.remove();
    addMsg("err", esc(err.message.includes("network") || err.message.includes("fetch") ? "Lost connection. If you were sending a long document, try again or send “continue”." : err.message));
  } finally {
    state.chatBusy = false;
    $("#chatSend").disabled = false;
  }
});

// ---------- start ----------
async function start() {
  document.body.classList.toggle("is-admin", state.user.role === "admin");
  $("#menuUser").textContent = `${state.user.name} · ${state.user.role === "admin" ? "admin" : "staff"}`;
  $("#auth").classList.add("hidden");
  $("#app").classList.remove("hidden");
  if (!map) {
    const { fields } = await api("fields");
    state.fields = fields;
    state.fieldById = new Map(fields.map((f) => [f.id, f]));
    await loadSeasons();
    state.records = (await api(`records?season=${encodeURIComponent(state.seasonId)}`)).records;
    initMap();
  } else {
    await loadSeasons();
  }
  await loadRecords();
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
