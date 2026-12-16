// Preview: no logins. You're always the admin.
const ME = { email: "angus@preview.local", name: "Angus (preview)", role: "admin" };
export async function currentUser() { return ME; }
export async function login() { return ME; }
export async function sessionCookie() { return "preview=1"; }
export function setupCodeOk() { return true; }
export function clearCookie() { return "preview=; Max-Age=0"; }
export async function setupNeeded() { return false; }
export async function addUser({ email, name, role }) { return { email, name, role }; }
export async function removeUser() {}
export async function loadUsers() { return [{ ...ME, createdAt: "2026-12-11T00:00:00Z" }, { email: "staff@preview.local", name: "Sample staff", role: "staff", createdAt: "2026-12-11T00:00:00Z" }]; }
export async function changePassword() {}
