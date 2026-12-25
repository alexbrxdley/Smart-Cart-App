// Families: several Smart Cart accounts (each on its own phone) share one group through your Smart Cart server.
// Each person stays in charge of their own data. What a phone shares with its family is only:
//   your first name, your daily calorie and protein targets (not your weight or body details), your food restrictions and
//   dislikes, and your shopping list. Nothing else leaves the phone.
// "Just me" mode: the app plans, shops and cooks for you alone, as always.
// "Family" mode: recipes must suit everyone's restrictions, portions cover everyone, and everyone's shopping needs show on your list.
import { S, save, targetsFor, makePlan } from "./core.js";

const base = () => S.server.replace(/\/$/, "");
async function call(path, body) {
  if (!S.server) throw new Error("Families need your Smart Cart server. Add it in Account → Data server first.");
  const r = await fetch(base() + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "The server said no (" + r.status + ")"); return j;
}
// what this phone shares
function share() {
  const me = S.answers.members.filter((m) => !m.fam), t = targetsFor(me[0]), solo = S.solo || S.answers;
  return { name: (S.account && S.account.name) || me[0].name, kcal: Math.round(t.kcal), protein: Math.round(t.protein),
    extra: me.slice(1).map((m) => ({ name: m.name, kind: m.kind })), restrictions: solo.restrictions || [], dislikes: solo.dislikes || [],
    needs: S.list.filter((x) => !x.fam).map((x) => ({ id: x.id, name: x.name || "", qty: x.qty, got: !!x.got, p: x.p && !x.p.fdc ? { id: x.p.id, name: x.p.name, brand: x.p.brand || "", img: x.p.img || "", cat: x.p.cat || "Other" } : null })),
    got: (S.family && S.family.got) || [] };
}
export async function createFamily(name) {
  const j = await call("/family/create", { name, member: share() });
  S.family = { id: j.id, code: j.code, mid: j.mid, token: j.token, name: j.name, people: [], got: [], at: null }; save(); await syncFamily(); return S.family;
}
export async function joinFamily(code) {
  const j = await call("/family/join", { code: code.trim().toUpperCase(), member: share() });
  S.family = { id: j.id, code: j.code, mid: j.mid, token: j.token, name: j.name, people: [], got: [], at: null }; save(); await syncFamily(); return S.family;
}
export async function leaveFamily() {
  const F = S.family; if (!F) return; if (S.mode === "family") setMode("me");
  try { await call("/family/leave", { id: F.id, mid: F.mid, token: F.token }); } catch (e) {}
  S.family = null; S.list = S.list.filter((x) => !x.fam); save();
}
// send my part, get everyone else's
export async function syncFamily() {
  const F = S.family; if (!F) return null;
  const j = await call("/family/sync", { id: F.id, mid: F.mid, token: F.token, member: share() });
  F.name = j.name; F.code = j.code; F.people = j.members.filter((m) => m.mid !== F.mid); F.at = new Date().toISOString();
  // things a family member picked up for me: tick them on my list
  const gotForMe = new Set(F.people.flatMap((p) => (p.got || []).filter((g) => g.for === F.mid).map((g) => g.id)));
  for (const it of S.list) if (!it.fam && gotForMe.has(it.id)) it.got = true;
  F.got = (F.got || []).filter((g) => F.people.some((p) => p.mid === g.for && (p.needs || []).some((n) => n.id === g.id && !n.got)));
  if (S.mode === "family") apply(); save(); return F;
}
// switch between planning for just me and for the whole family
export function setMode(mode) {
  if (mode === S.mode) return;
  if (mode === "family") { S.solo = { restrictions: S.answers.restrictions.slice(), dislikes: (S.answers.dislikes || []).slice() }; S.mode = "family"; apply(); }
  else { S.mode = "me"; S.answers.members = S.answers.members.filter((m) => !m.fam);
    if (S.solo) { S.answers.restrictions = S.solo.restrictions; S.answers.dislikes = S.solo.dislikes; } S.solo = null; S.list = S.list.filter((x) => !x.fam); S.list.forEach((x) => delete x.alsoFor); }
  S.plan = makePlan(); save();
}
// family mode: everyone's people, restrictions and needs layered on top of mine
function apply() {
  const F = S.family; if (!F) return; const solo = S.solo || { restrictions: S.answers.restrictions, dislikes: S.answers.dislikes || [] };
  const mine = S.answers.members.filter((m) => !m.fam), others = [];
  for (const p of F.people) { others.push({ name: p.name, kind: "adult", sex: "female", age: 30, heightIn: 66, weightLb: 160, activity: "light", goal: "maintain", kcal: p.kcal, protein: p.protein, fam: p.mid });
    for (const x of p.extra || []) others.push({ name: x.name, kind: x.kind, sex: "female", age: 30, heightIn: 66, weightLb: 160, activity: "light", goal: "maintain", kcal: null, protein: null, fam: p.mid }); }
  S.answers.members = mine.concat(others);
  S.answers.restrictions = [...new Set(solo.restrictions.concat(...F.people.map((p) => p.restrictions || [])))];
  S.answers.dislikes = [...new Set((solo.dislikes || []).concat(...F.people.map((p) => p.dislikes || [])))];
  S.list = S.list.filter((x) => !x.fam); S.list.forEach((x) => delete x.alsoFor);
  for (const p of F.people) for (const n of p.needs || []) { if (n.got) continue; const mine2 = S.list.find((x) => x.id === n.id && !x.fam);
    if (mine2) { mine2.alsoFor = [...new Set((mine2.alsoFor || []).concat(p.name))]; continue; }
    S.list.push({ id: n.id, name: n.name, qty: n.qty || 1, got: F.got.some((g) => g.id === n.id && g.for === p.mid), fam: p.mid, who: p.name, p: n.p || undefined }); }
}
// I picked up something on a family member's list
export function gotFor(item) { const F = S.family; if (!F || !item.fam) return; F.got = (F.got || []).filter((g) => !(g.id === item.id && g.for === item.fam)); if (item.got) F.got.push({ id: item.id, for: item.fam }); save(); syncFamily().catch(() => {}); }
export const inFamily = () => !!S.family;
