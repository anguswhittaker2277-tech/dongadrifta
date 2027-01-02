// Recs picked up from Gmail. A small Google Apps Script in Angus's Gmail sends the PDFs of emails
// labelled "Farm recs" here every 15 minutes. Nothing is read or saved as a record automatically:
// each email waits in the Drafts tab until someone taps "Read & draft", which runs the normal chat
// flow (Claude proposes, a person taps Save).
import crypto from "node:crypto";
import { store, updateJSON } from "./store.mjs";
import { saveFile, newId } from "./records.mjs";

const INDEX = "inbox/index.json";
const SETTINGS = "inbox/settings.json";
const MAX_ITEMS = 300;
const sha = (s) => crypto.createHash("sha256").update(String(s)).digest("hex");
const clip = (s, n) => String(s ?? "").replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, n);

export async function getInboxSettings() {
  const s = await store();
  const cur = (await s.getJSON(SETTINGS))?.data || {};
  return { configured: !!cur.tokenHash, createdAt: cur.createdAt || null, createdBy: cur.createdBy || null, lastReceivedAt: cur.lastReceivedAt || null };
}

// Makes a new pickup code. Only its hash is kept; the old code stops working straight away.
export async function newInboxToken(user) {
  const token = "fr_" + crypto.randomBytes(24).toString("base64url");
  await updateJSON(SETTINGS, {}, (d) => { d.tokenHash = sha(token); d.createdAt = new Date().toISOString(); d.createdBy = user.name; });
  return token;
}

async function tokenOk(token) {
  const cur = (await (await store()).getJSON(SETTINGS))?.data;
  if (!cur?.tokenHash || !token) return false;
  const a = Buffer.from(sha(token)), b = Buffer.from(cur.tokenHash);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// POST /api/inbox from the Apps Script (multipart: from, subject, date, messageId, file0, file1, ...)
export async function receiveEmail(req) {
  if (!(await tokenOk(req.headers.get("x-inbox-token")))) return { status: 401, body: { error: "Wrong pickup code" } };
  const form = await req.formData();
  const messageId = clip(form.get("messageId"), 200);
  if (!messageId) return { status: 400, body: { error: "messageId missing" } };
  const index = (await (await store()).getJSON(INDEX))?.data || { items: [] };
  const already = index.items.find((x) => x.messageId === messageId);
  if (already) return { status: 200, body: { ok: true, id: already.id, duplicate: true } };

  const files = [];
  const skipped = [];
  for (const [, v] of form.entries()) {
    if (typeof v === "string") continue;
    try { files.push(await saveFile(v.name, v.type, await v.arrayBuffer(), { name: "Email pickup" })); }
    catch (e) { skipped.push(`${clip(v.name, 80)}: ${e.message}`); }
  }
  if (!files.length) return { status: 200, body: { ok: true, ignored: "no PDFs or photos", skipped } };

  const item = {
    id: newId("m"), messageId, from: clip(form.get("from"), 200), subject: clip(form.get("subject"), 300),
    sentAt: clip(form.get("date"), 40), receivedAt: new Date().toISOString(), files, skipped, state: "new",
  };
  await updateJSON(INDEX, { items: [] }, (d) => {
    if (d.items.some((x) => x.messageId === messageId)) return;
    d.items.unshift(item);
    d.items = d.items.slice(0, MAX_ITEMS);
  });
  await updateJSON(SETTINGS, {}, (d) => { d.lastReceivedAt = item.receivedAt; });
  return { status: 200, body: { ok: true, id: item.id, files: files.length, skipped } };
}

export async function listInbox() {
  return ((await (await store()).getJSON(INDEX))?.data?.items || []).filter((x) => x.state === "new").slice(0, 50);
}

// state: "drafted" (someone read it with the chat) or "dismissed" (not a rec / not needed)
export async function setInboxState(id, state, user) {
  if (!["drafted", "dismissed", "new"].includes(state)) throw new Error("Bad state");
  return updateJSON(INDEX, { items: [] }, (d) => {
    const it = d.items.find((x) => x.id === id);
    if (!it) throw new Error("Email not found");
    it.state = state; it.stateBy = user.name; it.stateAt = new Date().toISOString();
    return it;
  });
}
