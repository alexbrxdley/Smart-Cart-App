// Smart Cart for Apple Watch (native/ios/Watch). In the iPhone app this hands the watch what it shows (calories and protein
// left, your daily list, your shopping list) after every change, and takes in what came back: ticks and finished workouts.
// Workouts stay on this phone: they aren't part of the backup, and nothing from Apple Health leaves it.
import { S, save, dayTotals, myTargets, today } from "./core.js";
import { isNative } from "./native.js";

const plug = () => isNative() && window.Capacitor.Plugins && window.Capacitor.Plugins.WatchBridge;
export const hasWatch = () => !!plug();
const KEY = "sc.workouts";
export function workouts() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } }
const keep = (L) => { try { localStorage.setItem(KEY, JSON.stringify(L.slice(-400))); } catch (e) {} };
export function removeWorkout(id) { keep(workouts().filter((w) => w.id !== id)); }
export async function status() { const P = plug(); try { return P ? await P.status() : null; } catch (e) { return null; } }

export async function snapshot() {
  const Sm = await import("./smart.js"), T = myTargets(), t = dayTotals(), done = ((S.habitLog || {})[today()]) || [], n = (x) => Math.round(+x || 0);
  return { day: today(), left: n(T.kcal - t.kcal), goal: n(T.kcal), eaten: n(t.kcal), protein: n(t.protein), proteinGoal: n(T.protein),
    habits: (S.habits || []).slice(0, 30).map((h) => ({ id: h.id, name: h.name, done: done.includes(h.id) })),
    list: (S.list || []).slice(0, 60).map((x) => ({ id: String(x.id), name: Sm.itemName(x.id, x.name) || x.name || "Item", done: !!x.got })) };
}
let tmr = 0, last = "";
export function push() { if (!plug() || !S.account) return; clearTimeout(tmr); tmr = setTimeout(async () => { try { const j = JSON.stringify(await snapshot()); if (j === last) return; await plug().update({ json: j }); last = j; } catch (e) {} }, 1200); }

// one thing the watch did; true when something here changed
export function apply(m) {
  if (m.type === "habit") { if (!(S.habits || []).some((h) => h.id === m.id) || !/^\d{4}-\d\d-\d\d$/.test(m.day || "")) return false; const L = S.habitLog = S.habitLog || {}, d = L[m.day] = L[m.day] || [], i = d.indexOf(m.id); if (m.done && i < 0) d.push(m.id); else if (!m.done && i >= 0) d.splice(i, 1); else return false; return true; }
  if (m.type === "item") { const it = (S.list || []).find((x) => String(x.id) === m.id); if (!it || !!it.got === !!m.done) return false; it.got = !!m.done; if (it.fam) import("./family.js").then((F) => F.gotFor(it)).catch(() => {}); return true; }
  if (m.type === "workout") { const L = workouts(); if (!m.id || !(m.sec > 0) || L.some((w) => w.id === m.id)) return false; L.push({ id: m.id, kind: m.kind, name: m.name, at: m.at, day: m.day, sec: m.sec, kcal: m.kcal || 0, hr: m.hr || 0, m: m.m || 0 }); keep(L.sort((a, b) => a.at - b.at)); return true; }
  return false;
}
async function take(after) {
  const P = plug(); if (!P) return; let r; try { r = await P.take(); } catch (e) { return; }
  let n = 0; for (const t of (r && r.items) || []) { try { if (apply(JSON.parse(t))) n++; } catch (e) {} }
  if (n) { save(); after && after(); }
}
export function start(after) { const P = plug(); if (!P) return; P.addListener("new", () => take(after)); document.addEventListener("visibilitychange", () => { if (!document.hidden) { take(after); push(); } }); window.addEventListener("cc-saved", push); take(after); push(); }
