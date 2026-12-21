// HTTP API (runs as a Cloudflare Worker; see worker.mjs).
import {
  currentUser, login, sessionCookie, setupCodeOk, clearCookie, setupNeeded, addUser, removeUser, loadUsers, changePassword,
} from "./auth.mjs";
import {
  FIELDS, getSeasons, saveSeason, getRecords, createRecords, updateRecord, completeRecord, deleteRecord,
  acceptProposal, rejectProposal, getProposal, saveFile, getFile, getCropPlan, setCropPlan, getCropColours, setCropColours, getFieldNames, setFieldName, importData, STAFF_TYPES, fileKind,
} from "./records.mjs";
import { runChat, describeChatError } from "./chat.mjs";
import { store } from "./store.mjs";
import { listGauges, saveGauge, deleteGauge, getReadings, addReading, deleteReading, summary, getFeedSettings, newFeedToken, receiveFeed } from "./rain.mjs";
import { getInboxSettings, newInboxToken, receiveEmail, listInbox, setInboxState } from "./inbox.mjs";
import { NDVI_AGGS, listScenes, saveResult, getResult, fieldHistory, getImage } from "./ndvi.mjs";

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...headers } });

function requireUser(user) { if (!user) throw new HttpError(401, "Please log in"); return user; }
function requireAdmin(user) { requireUser(user); if (user.role !== "admin") throw new HttpError(403, "Only an admin can do that"); return user; }

async function body(req) {
  try { return await req.json(); } catch { throw new HttpError(400, "Bad request body"); }
}

export async function handle(req) {
  const url = new URL(req.url);
  const parts = url.pathname.replace(/^\/api\/?/, "").split("/").filter(Boolean);
  const [a, b, c] = parts;
  const m = req.method;
  const secure = url.protocol === "https:";

  // Simple CSRF guard: state-changing requests must come from this site.
  if (m !== "GET" && m !== "HEAD") {
    const origin = req.headers.get("origin");
    if (origin && origin !== url.origin) return json({ error: "Bad origin" }, 403);
  }

  try {
    // ----- auth -----
    if (a === "status" && m === "GET") {
      return json({ setupNeeded: await setupNeeded(), user: await currentUser(req) });
    }
    if (a === "setup" && m === "POST") {
      if (!(await setupNeeded())) throw new HttpError(400, "Setup is already done");
      const d = await body(req);
      if (!setupCodeOk(d.code)) throw new HttpError(403, "Wrong setup code");
      const u = await addUser({ ...d, role: "admin" });
      return json({ user: u }, 200, { "set-cookie": await sessionCookie(u, secure) });
    }
    if (a === "login" && m === "POST") {
      const d = await body(req);
      const u = await login(d.email, d.passwordKey);
      if (!u) throw new HttpError(401, "Wrong email or password");
      return json({ user: u }, 200, { "set-cookie": await sessionCookie(u, secure) });
    }
    if (a === "logout" && m === "POST") return json({ ok: true }, 200, { "set-cookie": clearCookie() });

    // ----- recs sent in by the Gmail pickup script (uses its own pickup code, not a login) -----
    if (a === "inbox" && !b && m === "POST") {
      const r = await receiveEmail(req);
      return json(r.body, r.status);
    }

    // ----- automatic rain gauge readings (use their own feed code, not a login) -----
    if (a === "rain" && b === "feed" && m === "POST") {
      const r = await receiveFeed(req);
      return json(r.body, r.status);
    }

    const user = await currentUser(req);

    // ----- rain gauges: anyone logged in can see them and enter readings; admins add/remove gauges -----
    if (a === "rain") {
      requireUser(user);
      if (b === "gauges" && !c && m === "GET") return json({ gauges: await listGauges() });
      if (b === "gauges" && !c && m === "POST") { requireAdmin(user); return json({ gauge: await saveGauge(await body(req), user) }); }
      if (b === "gauges" && c && m === "DELETE") { requireAdmin(user); await deleteGauge(c); return json({ ok: true }); }
      if (b === "summary" && m === "GET") return json({ totals: await summary(url.searchParams.get("from"), url.searchParams.get("to")) });
      if (b === "readings" && c && m === "GET") return json({ readings: await getReadings(c) });
      if (b === "readings" && m === "POST") { const d = await body(req); return json({ reading: await addReading(d.gaugeId, d.date, d.mm, user) }); }
      if (b === "readings" && c && m === "DELETE") { requireAdmin(user); await deleteReading(c, url.searchParams.get("date")); return json({ ok: true }); }
      if (b === "feed" && m === "GET") { requireAdmin(user); return json(await getFeedSettings()); }
      if (b === "feed-token" && m === "POST") { requireAdmin(user); return json({ token: await newFeedToken(user) }); }
    }

    if (a === "inbox") {
      requireUser(user);
      if (!b && m === "GET") return json({ items: await listInbox() });
      if (b === "settings" && m === "GET") { requireAdmin(user); return json(await getInboxSettings()); }
      if (b === "token" && m === "POST") { requireAdmin(user); return json({ token: await newInboxToken(user) }); }
      if (b && c === "state" && m === "POST") {
        const d = await body(req);
        if (d.state === "dismissed") requireAdmin(user);
        return json({ item: await setInboxState(b, d.state, user) });
      }
    }

    if (a === "password" && m === "POST") {
      requireUser(user);
      const d = await body(req);
      await changePassword(user.email, d.passwordKey);
      return json({ ok: true });
    }

    // ----- users (admin) -----
    if (a === "users") {
      requireAdmin(user);
      if (m === "GET") return json({ users: (await loadUsers()).map(({ passwordHash, ...u }) => u) });
      if (m === "POST") return json({ user: await addUser(await body(req)) });
      if (m === "DELETE" && b) { await removeUser(decodeURIComponent(b), user.email); return json({ ok: true }); }
    }

    // ----- fields & seasons -----
    if (a === "fields" && m === "GET" && !b) { requireUser(user); return json({ fields: FIELDS }); }
    // documents filed against a field, from every season (levelling plans etc. outlive a season)
    if (a === "fields" && m === "GET" && b && c === "documents") {
      requireUser(user);
      const out = [];
      for (const s of await getSeasons()) for (const r of await getRecords(s.id)) if (r.fieldId === b && r.type === "document") out.push(r);
      out.sort((x, y) => y.date.localeCompare(x.date));
      return json({ records: out });
    }
    if (a === "seasons") {
      if (m === "GET") { requireUser(user); return json({ seasons: await getSeasons() }); }
      if (m === "POST") { requireAdmin(user); return json({ season: await saveSeason(await body(req)) }); }
    }

    // ----- records -----
    if (a === "records") {
      requireUser(user);
      if (m === "GET" && !b) {
        const season = url.searchParams.get("season");
        if (!season) throw new HttpError(400, "season is required");
        return json({ records: await getRecords(season) });
      }
      if (m === "POST" && !b) {
        const d = await body(req);
        const list = Array.isArray(d.records) ? d.records : [d];
        // Staff can add notes and draft spray recs; everything else is admin only.
        if (user.role !== "admin" && list.some((r) => !(STAFF_TYPES.includes(r.type) || (r.type === "spray" && r.status === "draft")))) {
          throw new HttpError(403, "Only an admin can add that kind of record");
        }
        return json({ records: await createRecords(list, user) });
      }
      if (b && c === "complete" && m === "POST") {
        requireAdmin(user);
        const d = await body(req);
        return json({ record: await completeRecord(d.seasonId, b, d.actual, user) });
      }
      if (b && m === "PUT") {
        requireAdmin(user);
        const d = await body(req);
        return json({ record: await updateRecord(d.seasonId, b, d.changes, user) });
      }
      if (b && m === "DELETE") {
        requireAdmin(user);
        await deleteRecord(url.searchParams.get("season"), b);
        return json({ ok: true });
      }
    }

    // ----- proposals from the chat -----
    if (a === "proposals" && b) {
      requireUser(user);
      if (m === "GET" && !c) return json({ proposal: await getProposal(b) });
      if (c === "accept" && m === "POST") return json(await acceptProposal(b, user));
      if (c === "discard" && m === "POST") return json({ proposal: await rejectProposal(b, user) });
    }

    // ----- crop plan & colours -----
    if (a === "cropplan") {
      requireUser(user);
      if (m === "GET") return json({ plan: await getCropPlan(url.searchParams.get("season") || "") });
      if (m === "PUT") {
        requireAdmin(user);
        const d = await body(req);
        return json({ plan: await setCropPlan(d.seasonId, d.fieldIds, d.crop, d.variety, user) });
      }
    }
    if (a === "fieldnames") {
      requireUser(user);
      if (m === "GET") return json({ names: await getFieldNames() });
      if (m === "PUT") { requireAdmin(user); const d = await body(req); return json({ names: await setFieldName(d.fieldId, d.label) }); }
    }
    if (a === "cropcolours") {
      requireUser(user);
      if (m === "GET") return json({ colours: await getCropColours() });
      if (m === "PUT") { requireAdmin(user); return json({ colours: await setCropColours((await body(req)).colours) }); }
    }

    // ----- NDVI (free Sentinel-2 imagery) -----
    if (a === "ndvi") {
      requireUser(user);
      const q = url.searchParams;
      const dateOk = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || "");
      if (b === "scenes" && m === "GET") {
        if (!NDVI_AGGS.includes(q.get("agg")) || !dateOk(q.get("from")) || !dateOk(q.get("to"))) throw new HttpError(400, "Bad request");
        return json(await listScenes(q.get("agg"), q.get("from"), q.get("to")));
      }
      if (b === "result" && m === "GET") {
        if (!NDVI_AGGS.includes(q.get("agg"))) throw new HttpError(400, "Bad request");
        return json({ scene: await getResult(q.get("agg"), q.get("id")) });
      }
      if (b === "result" && m === "POST") {
        const d = await body(req);
        return json({ scene: await saveResult(d.agg, d.id, d.rec, d.png) });
      }
      if (b === "field" && m === "GET") {
        if (!dateOk(q.get("from")) || !dateOk(q.get("to"))) throw new HttpError(400, "Bad request");
        return json({ history: await fieldHistory(q.get("fieldId"), q.get("from"), q.get("to")) });
      }
      if (b === "img" && m === "GET" && c && parts[3]) {
        const img = await getImage(c, parts[3].replace(/\.png$/, ""));
        if (!img) throw new HttpError(404, "Not processed yet");
        return new Response(img.data, { headers: { "content-type": "image/png", "cache-control": "private, max-age=31536000, immutable" } });
      }
    }

    // ----- import (admin): the phone sends an import file in small pieces -----
    if (a === "import" && m === "POST") {
      requireAdmin(user);
      return json(await importData(await body(req), user));
    }

    // ----- backup (admin): the phone fetches these and builds a ZIP -----
    if (a === "backup" && m === "GET") {
      requireAdmin(user);
      const s = await store();
      if (b === "data") {
        // NDVI results and the satellite list can be rebuilt, the login signing key must never leave
        // built as text so a big backup isn't parsed and re-encoded on the server; logins go in without password hashes
        const docs = await s.dumpJSON(["secret.json", "ndvi/", "users.json"]);
        const users = (await loadUsers()).map(({ passwordHash, ...u }) => u);
        const head = JSON.stringify({ exportedAt: new Date().toISOString(), exportedBy: user.email, users });
        return new Response(head.slice(0, -1) + ',"docs":' + docs + "}", { headers: { "content-type": "application/json", "cache-control": "no-store" } });
      }
      if (b === "files") return json({ files: await s.listBinary("files/") });
    }

    // ----- files -----
    if (a === "files") {
      requireUser(user);
      if (m === "POST" && !b) {
        const form = await req.formData();
        const file = form.get("file");
        if (!file || typeof file === "string") throw new HttpError(400, "No file");
        const text = form.get("text");
        return json({ file: await saveFile(file.name, file.type, await file.arrayBuffer(), user, typeof text === "string" ? text : undefined) });
      }
      if (m === "GET" && b) {
        const f = await getFile(`files/${b}`);
        if (!f) throw new HttpError(404, "File not found");
        const name = (f.metadata.name || "file").replace(/["\r\n\\]/g, "");
        // only PDFs, photos and plain text open in the browser; everything else downloads
        const kind = fileKind(f.metadata.type);
        const inline = kind === "pdf" || kind === "image" || kind === "text";
        return new Response(f.data, {
          headers: {
            "content-type": inline ? (kind === "text" ? "text/plain; charset=utf-8" : f.metadata.type) : "application/octet-stream",
            "content-disposition": `${inline ? "inline" : "attachment"}; filename="${name}"`,
            "cache-control": "private, max-age=3600",
            "x-content-type-options": "nosniff",
          },
        });
      }
    }

    // ----- chat (streams newline-delimited JSON) -----
    if (a === "chat" && m === "POST") {
      requireUser(user);
      const d = await body(req);
      const enc = new TextEncoder();
      const stream = new ReadableStream({
        async start(controller) {
          const emit = (ev) => controller.enqueue(enc.encode(JSON.stringify(ev) + "\n"));
          try {
            await runChat({ conversationId: d.conversationId, text: String(d.text || "").slice(0, 20000), fileKeys: d.fileKeys, view: d.view, user }, emit);
          } catch (err) {
            console.error("chat failed", err);
            emit({ type: "error", message: describeChatError(err) });
          }
          emit({ type: "done" });
          controller.close();
        },
      });
      return new Response(stream, { headers: { "content-type": "application/x-ndjson", "cache-control": "no-store" } });
    }

    throw new HttpError(404, "Not found");
  } catch (err) {
    if (err instanceof HttpError) return json({ error: err.message }, err.status);
    const msg = err?.message || "Server error";
    // Validation errors from records/auth are plain Errors with a human message.
    console.error(err);
    return json({ error: msg }, 400);
  }
}
