// Your Smart Cart account on your server: backs up everything in the app and restores it on any phone,
// and carries Smart Cart Pro and your invite code. The password never leaves the phone: a key is derived from it here
// (PBKDF2-SHA-256, 210,000 rounds, salted with your email) and only that key is sent.
import { S, save, setOnSave, toast } from "./core.js";

const base = () => (S.server || "").replace(/\/$/, "");
export const signedIn = () => !!(S.cloud && S.cloud.token);
export const isPro = () => !!(S.cloud && S.cloud.me && S.cloud.me.pro && S.cloud.me.pro.active);
async function derive(email, pw) {
  const enc = new TextEncoder(), salt = await crypto.subtle.digest("SHA-256", enc.encode("cartchart-salt:" + email.trim().toLowerCase()));
  const k = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 210000 }, k, 256);
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function call(path, body, method) {
  if (!S.server) throw new Error("Add your Smart Cart server address first (Account → Data server)");
  const h = { "Content-Type": "application/json" }; if (S.cloud && S.cloud.token) h.Authorization = "Bearer " + S.cloud.token;
  const r = await fetch(base() + path, { method: method || (body ? "POST" : "GET"), headers: h, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({})); if (r.status === 401 && path !== "/auth/login") { S.cloud = null; save(); } if (!r.ok) throw new Error(j.error || "Server error " + r.status); return j;
}
// what's backed up: everything except this phone's own session and caches
const SKIP = new Set(["cloud", "signedOut", "flippSid", "ai"]);
const snapshot = () => Object.fromEntries(Object.entries(S).filter(([k]) => !SKIP.has(k)));
export async function signUp(email, pw, name, ref) { const key = await derive(email, pw); const r = await call("/auth/signup", { email, key, name, ref }); S.cloud = { token: r.token, me: r.me, at: 0 }; save(); await push(true); return r.me; }
export async function signIn(email, pw) {
  const key = await derive(email, pw); const r = await call("/auth/login", { email, key }); S.cloud = { token: r.token, me: r.me, at: 0 };
  const d = await call("/sync"); if (d && d.state) { const keep = { cloud: S.cloud, server: S.server, ai: S.ai }; for (const k of Object.keys(S)) if (!SKIP.has(k)) delete S[k]; Object.assign(S, d.state, keep); S.cloud.at = d.at; }
  save(); return r.me;
}
export async function signOutCloud() { try { await call("/auth/logout", {}); } catch (e) {} S.cloud = null; save(); }
export async function deleteCloud() { await call("/auth/delete", {}); S.cloud = null; save(); }
export async function refreshMe() { if (!signedIn()) return null; try { S.cloud.me = await call("/me"); save(); } catch (e) {} return S.cloud && S.cloud.me; }
export async function resetStart(email) { return call("/auth/reset-start", { email }); }
export async function resetFinish(email, code, pw) { const key = await derive(email, pw); const r = await call("/auth/reset", { email, code, key }); S.cloud = { token: r.token, me: r.me, at: 0 }; save(); return r.me; }
export async function proCheckout(plan) { const r = await call("/pro/checkout", { plan }); location.href = r.url; }
export async function proPortal() { const r = await call("/pro/portal", {}); location.href = r.url; }
// backup: a few seconds after any change, and when the app is put away
let timer = null, pushing = false;
export async function push(now) {
  if (!signedIn()) return; clearTimeout(timer);
  const go = async () => { if (pushing) return; pushing = true; try { const at = Date.now(); await call("/sync", { state: snapshot(), at }, "PUT"); S.cloud.at = at; S.cloud.ok = true; localStorage.setItem("cartchart.v1", JSON.stringify(S)); } catch (e) { if (S.cloud) S.cloud.ok = false; } pushing = false; };
  if (now) return go(); timer = setTimeout(go, 4000);
}
export function startSync() { setOnSave(() => push()); document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") push(true); }); if (signedIn()) refreshMe(); }
// free limits that Pro removes (the server enforces AI; these are the app's own)
export const FREE = { aiPerDay: 5, families: false };
export function needPro(what, after) { if (!S.proOn || isPro()) return false; import("./screens/pro.js").then((M) => M.paywall(what, after)); return true; }
export { toast };
