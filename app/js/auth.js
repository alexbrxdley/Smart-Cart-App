// Account passwords. The password itself is never stored: we keep a random salt and a PBKDF2-SHA-256 hash (210,000 rounds,
// the OWASP 2023 recommendation), and compare hashes in constant time when you sign in. Until the app has a server,
// the account lives on this phone, so the password protects the app on a shared phone; it can't be recovered, only reset.
import { $, esc } from "./core.js";
import { icon } from "./icons.js";
const ITER = 210000, enc = new TextEncoder();
const b64 = (u) => btoa(String.fromCharCode(...new Uint8Array(u)));
export async function hashPassword(pw, saltB64) {
  const salt = saltB64 ? Uint8Array.from(atob(saltB64), (c) => c.charCodeAt(0)) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", enc.encode(pw.normalize("NFKC")), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ITER }, key, 256);
  return { salt: b64(salt), hash: b64(bits), iter: ITER, alg: "PBKDF2-SHA256" };
}
export async function checkPassword(pw, rec) {
  if (!rec || !rec.hash) return false; const h = await hashPassword(pw, rec.salt); let d = h.hash.length ^ rec.hash.length;
  for (let i = 0; i < Math.min(h.hash.length, rec.hash.length); i++) d |= h.hash.charCodeAt(i) ^ rec.hash.charCodeAt(i); return d === 0;
}
// 0..4, with what's missing
export function strength(pw, email = "") {
  const tips = []; let s = 0;
  if (pw.length >= 8) s++; else tips.push("at least 8 characters");
  if (pw.length >= 12) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++; else tips.push("upper and lower case");
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s++; else if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) s += 0.5; else tips.push("a number or symbol");
  const low = pw.toLowerCase(); if (/^(password|cartchart|smartcart|12345678|qwerty|letmein)/.test(low) || (email && low.includes(email.split("@")[0].toLowerCase()))) { s = Math.min(s, 1); tips.unshift("not a common password or your email"); }
  return { score: Math.min(4, Math.floor(s)), ok: pw.length >= 8 && s >= 2, tips };
}
// a password field with show/hide and (optionally) a strength meter
export function pwField(id, label, { meter = false, auto = "new-password", email = () => "" } = {}) {
  return `<label class="pwl">${label}<span class="pw"><input id="${id}" type="password" autocomplete="${auto}" minlength="8" spellcheck="false"><button type="button" class="pw-eye" data-for="${id}" aria-label="Show password">${icon("eye", 18)}</button></span>${meter ? `<span class="pw-meter" id="${id}-m"><i></i><i></i><i></i><i></i></span><small class="pw-tip" id="${id}-t"></small>` : ""}</label>`;
}
export function bindPw(root, id, { meter = false, email = () => "" } = {}) {
  const inp = $("#" + id, root), eye = root.querySelector(`.pw-eye[data-for="${id}"]`);
  eye.onclick = () => { const show = inp.type === "password"; inp.type = show ? "text" : "password"; eye.innerHTML = icon(show ? "eye-off" : "eye", 18); eye.setAttribute("aria-label", show ? "Hide password" : "Show password"); };
  if (meter) inp.oninput = () => { const s = strength(inp.value, email()), m = $("#" + id + "-m", root), t = $("#" + id + "-t", root);
    [...m.children].forEach((x, i) => x.className = i < s.score ? ["w", "w", "m", "g", "g"][s.score] : ""); t.textContent = inp.value ? (s.tips.length ? "Add " + s.tips.join(", ") : "Strong password") : ""; t.className = "pw-tip " + (s.ok ? "good" : ""); };
}
