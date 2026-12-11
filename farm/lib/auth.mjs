// Logins: users are kept in users.json with scrypt-hashed passwords; sessions are signed cookies.
import crypto from "node:crypto";
import { store, updateJSON, env } from "./store.mjs";

const COOKIE = "farm_session";
const SESSION_DAYS = 30;

// Session signing key: SESSION_SECRET if set, otherwise a random key made once and kept in storage.
let _secret;
async function secret() {
  if (_secret) return _secret;
  const fromEnv = env("SESSION_SECRET");
  if (fromEnv) return (_secret = fromEnv);
  const s = await store();
  const cur = await s.getJSON("secret.json");
  if (cur) return (_secret = cur.data.key);
  const key = crypto.randomBytes(32).toString("base64url");
  const res = await s.setJSON("secret.json", { key }, { onlyIfNew: true });
  if (res && res.modified === false) return (_secret = (await s.getJSON("secret.json")).data.key);
  return (_secret = key);
}

// First-time setup code: SETUP_CODE if set, otherwise the code given to Angus (only its hash is kept here).
const SETUP_CODE_SHA256 = "c92b0e2b539cea0bb7475e46fe15a041b9768abc63e26eaf0f7a4891489db95f";
export function setupCodeOk(code) {
  const fromEnv = env("SETUP_CODE");
  if (fromEnv) return code === fromEnv;
  const h = crypto.createHash("sha256").update(String(code || "")).digest("hex");
  return crypto.timingSafeEqual(Buffer.from(h), Buffer.from(SETUP_CODE_SHA256));
}

export function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(pw, salt, 64);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

function checkPassword(pw, stored) {
  const [, saltHex, hashHex] = (stored || "").split("$");
  if (!saltHex || !hashHex) return false;
  const hash = crypto.scryptSync(pw, Buffer.from(saltHex, "hex"), 64);
  return crypto.timingSafeEqual(hash, Buffer.from(hashHex, "hex"));
}

async function sign(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const mac = crypto.createHmac("sha256", await secret()).update(body).digest("base64url");
  return `${body}.${mac}`;
}

async function verify(token) {
  const [body, mac] = (token || "").split(".");
  if (!body || !mac) return null;
  const expected = crypto.createHmac("sha256", await secret()).update(body).digest("base64url");
  if (mac.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(expected))) return null;
  const p = JSON.parse(Buffer.from(body, "base64url").toString());
  return p.exp > Date.now() ? p : null;
}

export async function loadUsers() {
  const s = await store();
  const r = await s.getJSON("users.json");
  return r ? r.data.users : [];
}

const publicUser = (u) => ({ email: u.email, name: u.name, role: u.role });

export async function currentUser(req) {
  const cookie = req.headers.get("cookie") || "";
  const m = cookie.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  const p = m && (await verify(decodeURIComponent(m[1])));
  if (!p) return null;
  const u = (await loadUsers()).find((x) => x.email === p.email);
  return u ? publicUser(u) : null; // removed users are locked out straight away
}

export async function sessionCookie(user, secure) {
  const token = await sign({ email: user.email, exp: Date.now() + SESSION_DAYS * 864e5 });
  return `${COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${secure ? "; Secure" : ""}`;
}

export function clearCookie() {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export async function login(email, password) {
  const u = (await loadUsers()).find((x) => x.email === String(email || "").trim().toLowerCase());
  if (!u || !checkPassword(String(password || ""), u.passwordHash)) return null;
  return publicUser(u);
}

export async function setupNeeded() {
  return (await loadUsers()).length === 0;
}

export async function addUser({ email, name, password, role }) {
  email = String(email || "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+$/.test(email)) throw new Error("Enter a valid email");
  if (!name) throw new Error("Enter a name");
  if (!password || String(password).length < 8) throw new Error("Password must be at least 8 characters");
  if (!["admin", "staff"].includes(role)) throw new Error("Role must be admin or staff");
  return updateJSON("users.json", { users: [] }, (doc) => {
    if (doc.users.some((u) => u.email === email)) throw new Error("That email already has a login");
    doc.users.push({ email, name: String(name).trim(), role, passwordHash: hashPassword(String(password)), createdAt: new Date().toISOString() });
    return { email, name, role };
  });
}

export async function removeUser(email, byEmail) {
  if (email === byEmail) throw new Error("You can't remove your own login");
  return updateJSON("users.json", { users: [] }, (doc) => {
    doc.users = doc.users.filter((u) => u.email !== email);
  });
}

export async function changePassword(email, password) {
  if (!password || String(password).length < 8) throw new Error("Password must be at least 8 characters");
  return updateJSON("users.json", { users: [] }, (doc) => {
    const u = doc.users.find((x) => x.email === email);
    if (!u) throw new Error("No such user");
    u.passwordHash = hashPassword(String(password));
  });
}
