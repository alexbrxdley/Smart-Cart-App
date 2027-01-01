// State (saved on this phone), real prices, real nutrition, meal planning, and small UI helpers.
import { CATALOG, CATS } from "./data/catalog.js";
import { BRANDS } from "./data/brands.js";
import { RECIPES } from "./data/recipes.js";
import { STORES, storeById } from "./data/stores.js";

// amazonTag: your Amazon Associates tracking ID (affiliate-program.amazon.com), e.g. "smartcart-20". Gear links earn a commission with it.
// server: your worker's address, built in so every new user gets AI, accounts, Pro and live prices without typing it (e.g. "https://smart-cart-data.you.workers.dev")
// server: Smart Cart's data server (the Cloudflare Worker in server/worker.js), reached through the website at
// smart-cart-app.com/api (the site's worker passes /api/* on to it: wrangler.jsonc). Anyone can still point the app
// at another server in Account → Data server.
export const APP = { name: "Smart Cart", tagline: "Groceries, by the numbers", amazonTag: "", server: "https://smart-cart-app.com/api" };
const KEY = "cartchart.v1";   // saved-data key from before the Smart Cart name: kept so nobody loses their data

// ---------------------------------------------------------------- state
const everyDay = (v) => ({ mon: v, tue: v, wed: v, thu: v, fri: v, sat: v, sun: v });
const fresh = () => ({
  account: null,
  answers: {
    goals: [], blockers: ["overspend"], stores: [], zip: "", place: null, meals: ["breakfast", "lunch", "dinner", "snack"],
    members: [{ name: "Me", kind: "adult", sex: "female", age: 30, heightIn: 66, weightLb: 160, activity: "light", goal: "lose", pace: 1, kcal: null, protein: null }],
    days: everyDay(60), mealPrep: false, cookAt: everyDay("15:00"), shop: { days: Object.keys(everyDay(1)), at: "15:00" }, prepDay: "",
    restrictions: [], dislikes: [], tools: [], focus: [], maxMin: 0, budget: 50, pantry: []
  },
  list: [], plan: null, log: [], saved: [], spent: [],
  prices: {},                    // from your receipts: { storeId: { itemId: { price, at, name } } }
  kroger: { stores: {}, live: {} }, // nearest Kroger-family store per chain, and live prices: { locationId: { itemId: {...} } }
  nearby: null,                  // real stores near your ZIP (OpenStreetMap)
  server: APP.server,            // your Smart Cart data server (Cloudflare Worker) for Kroger prices + USDA brand search
  health: { tests: [], imported: null },
  weights: [],                   // [{ day, lb }]
  inv: [],                       // what's in your kitchen: [{ id, name, qty, at, exp, src }] (from grocery runs, fridge photos, by hand)
  logo: "",                      // Brandfetch client ID for official store logos (optional)
  seen: {},                      // tips already shown
  coupons: []                    // coupons you added: { store ("any" = manufacturer), item, kind: off|pct|bogo|price, value, min, buy, get, exp, clipped }
});
export let S = load();
function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.answers) { const f = fresh(); const o = Object.assign(f, s); o.answers = Object.assign(fresh().answers, s.answers); o.kroger = Object.assign(fresh().kroger, s.kroger || {}); o.prices = s.prices || {}; o.weights = s.weights || []; o.inv = s.inv || []; o.seen = s.seen || {}; o.coupons = s.coupons || []; o.server = o.server || APP.server; return o; } } catch (e) {} return fresh(); }
// saves to the phone; if the phone's storage is full, old meal photos and notifications are trimmed first. onSave lets cloud sync follow.
let onSave = null; export const setOnSave = (f) => { onSave = f; };
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { const old = new Date(Date.now() - 10 * 864e5).toISOString().slice(0, 10); for (const x of S.log || []) if (x.img && x.day < old) delete x.img; S.inbox = (S.inbox || []).slice(-40);
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e2) { if (!save.warned) { save.warned = true; setTimeout(() => toast("Your phone's storage for this app is full. Turn on Back up & sync in Account"), 50); } } }
  if (onSave) onSave();
  if (typeof window !== "undefined") window.dispatchEvent(new Event("cc-saved"));   // widgets and other listeners follow every change
}
export function reset() { S = fresh(); try { localStorage.removeItem("sc.workouts"); } catch (e) {} save(); }

// ---------------------------------------------------------------- items: the catalog, brand-name products, custom
// nutrition: n = the label's keys per 100 g (USDA / Open Food Facts); old short keys kept for the food log
const short = (l) => ({ kcal: l.kcal || 0, protein: l.pro || 0, carbs: l.carb || 0, sugar: l.sug || 0, fat: l.fat || 0, fiber: l.fib || 0, sodium: l.na || 0 });
for (const p of CATALOG) p.n = short(p.lab);
for (const b of BRANDS) { b.id = "b:" + b.key; b.n = short(b.lab); b.cat = b.cat || "Brands";  }
export const PRODUCTS = CATALOG;
export function productById(id) {
  if (!id) return null; if (id.startsWith("b:")) return BRANDS.find((b) => b.id === id) || null;
  const c = CATALOG.find((p) => p.id === id); if (c) return c;
  const it = S.list.find((x) => x.id === id && x.p) || S.inv.find((x) => x.id === id && x.p); return it ? it.p : null;   // ALDI shelf items and scanned products carry their own details
}
// the cheapest known price across your stores (null when none of them has one yet)
export function cheapestStore(p) { const b = bestPrice(p); return b ? { id: b.id, price: b.i.price, info: b.i } : null; }
export { CATALOG, BRANDS, CATS };

// ---------------------------------------------------------------- real prices
// Where a price comes from, best first: your own receipt at that store > Kroger's live API (Kroger-family stores)
// > the ALDI snapshot (aldi.us). No made-up numbers: an item with no price is shown as "no price yet".
export const KROGER_FAMILY = ["kroger", "smiths", "fredmeyer", "harristeeter"];
export const money = (v) => (v < 0 ? "-" : "") + "$" + Math.abs(v).toFixed(2);
export const money0 = (v) => "$" + Math.round(v).toLocaleString();
export function myStores() { return S.answers.stores.length ? S.answers.stores : ["aldi"]; }
export function priceInfo(p, storeId) {
  if (!p) return null;
  const r = S.prices[storeId] && S.prices[storeId][p.id]; if (r) return { price: r.price, src: "receipt", at: r.at, name: r.name };
  if (KROGER_FAMILY.includes(storeId)) { const loc = S.kroger.stores[storeId]; const k = loc && S.kroger.live[loc.id] && S.kroger.live[loc.id][p.id]; if (k && k.price) return { price: k.sale || k.price, reg: k.price, sale: !!k.sale, src: "kroger", at: k.at, name: k.name, size: k.size }; }
  if (storeId === "aldi" && p.aldi) { const live = !p.aldi.orig || today() <= aldiUntil(); return { price: live ? p.aldi.price : p.aldi.orig, reg: p.aldi.orig || p.aldi.price, sale: !!p.aldi.orig && live, src: "aldi", at: ALDI_AT, name: p.aldi.name, size: p.aldi.size, perLb: p.aldi.perLb }; }
  return null;
}
export const ALDI_AT = "2026-12-24";
export function priceAt(p, storeId) { const i = priceInfo(p, storeId); return i ? i.price : null; }
export function bestPrice(p, ids = myStores()) { return ids.map((id) => ({ id, i: priceInfo(p, id) })).filter((x) => x.i).sort((a, b) => a.i.price - b.i.price)[0] || null; }
export function srcLabel(i) { return !i ? "" : i.src === "receipt" ? "your receipt " + fmtDate(i.at) : i.src === "kroger" ? "Kroger live " + fmtDate(i.at) : "aldi.us " + fmtDate(i.at); }
export const fmtDate = (d) => d ? new Date(d.length === 10 ? d + "T12:00" : d).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "";

export function listTotal(storeId, list = S.list) {
  let sub = 0, reg = 0, missing = 0; const lines = [];
  for (const it of list) {
    const p = productById(it.id); const i = priceInfo(p, storeId);
    if (!i) { missing++; lines.push({ p, it, qty: it.qty, each: null, line: 0 }); continue; }
    sub += i.price * it.qty; reg += (i.reg || i.price) * it.qty;
    lines.push({ p, it, qty: it.qty, each: i.price, line: i.price * it.qty, info: i });
  }
  // clipped coupons for this store (or manufacturer coupons good anywhere) come off too
  let cpn = 0; const live = (S.coupons || []).filter((c) => c.clipped && (c.store === storeId || c.store === "any") && (!c.exp || c.exp >= today()));
  for (const c of live) { const l = lines.find((x) => x.it.id === c.item && x.each); if (!l || l.qty < (c.min || 1)) continue;
    const v = c.kind === "pct" ? l.each * l.qty * c.value / 100 : c.kind === "bogo" ? Math.floor(l.qty / ((c.buy || 1) + (c.get || 1))) * (c.get || 1) * l.each : c.kind === "price" ? Math.max(0, l.each - c.value) * l.qty : Math.min(c.value, l.each * l.qty);
    if (v > 0) { l.cpn = (l.cpn || 0) + v; cpn += v; } }
  return { store: storeId, sub, total: Math.max(0, sub - cpn), coupons: cpn, saved: reg - sub + cpn, missing, priced: lines.length - missing, lines };
}
export function compareStores(list = S.list, ids = STORES.map((s) => s.id)) {
  return ids.map((id) => ({ s: storeById(id), ...listTotal(id, list) })).filter((x) => x.priced).sort((a, b) => b.priced - a.priced || a.total - b.total);
}
// every deal we know about: real sale prices from the ALDI snapshot and from Kroger's live prices
// ALDI's prices run Wednesday to Tuesday: a snapshot of its sales is only trusted until the Tuesday after it was read
export function aldiUntil() { const d = new Date(ALDI_AT + "T12:00"); d.setDate(d.getDate() + ((2 - d.getDay() + 7) % 7 || 7)); return d.toISOString().slice(0, 10); }
export function deals() {
  const out = [];
  if (today() <= aldiUntil()) for (const p of CATALOG) { if (p.aldi && p.aldi.orig) out.push({ p, store: "aldi", price: p.aldi.price, reg: p.aldi.orig, name: p.aldi.name, size: p.aldi.size, at: ALDI_AT }); }
  for (const chain of KROGER_FAMILY) { const loc = S.kroger.stores[chain]; if (!loc) continue; const L = S.kroger.live[loc.id] || {};
    for (const id in L) if (L[id].sale) out.push({ p: productById(id), store: chain, price: L[id].sale, reg: L[id].price, name: L[id].name, size: L[id].size, at: L[id].at }); }
  return out.filter((d) => d.p).sort((a, b) => (b.reg - b.price) / b.reg - (a.reg - a.price) / a.reg);
}

// ---------------------------------------------------------------- the data server (Kroger live prices)
export async function api(path) { if (!S.server) throw new Error("no server"); const r = await fetch(S.server.replace(/\/$/, "") + path); const j = await r.json(); if (!r.ok) throw new Error(j.error || r.status); return j; }
export async function findKrogerStores() {
  if (!S.server || !/^\d{5}$/.test(S.answers.zip || "")) return false;
  const j = await api("/kroger/locations?zip=" + S.answers.zip + "&limit=30");
  const CH = { KROGER: "kroger", SMITHS: "smiths", FRED: "fredmeyer", HART: "harristeeter", FREDMEYER: "fredmeyer", HARRISTEETER: "harristeeter" };
  for (const s of j.stores) { const c = CH[(s.chain || "").toUpperCase().replace(/[^A-Z]/g, "")] || (/(harris)/i.test(s.name) ? "harristeeter" : /fred meyer/i.test(s.name) ? "fredmeyer" : /smith/i.test(s.name) ? "smiths" : /kroger/i.test(s.name) ? "kroger" : null);
    if (c && !S.kroger.stores[c]) S.kroger.stores[c] = { id: s.id, name: s.name, addr: s.address ? s.address.addressLine1 + ", " + s.address.city : "" }; }
  save(); return true;
}
// look up each list item at your Kroger-family stores (first result for the item's name)
export async function refreshKroger(items = S.list.map((x) => productById(x.id)).filter(Boolean)) {
  const mine = myStores().filter((c) => KROGER_FAMILY.includes(c)); if (!mine.length || !S.server) return 0;
  if (mine.some((c) => !S.kroger.stores[c])) await findKrogerStores();
  let n = 0;
  for (const c of mine) { const loc = S.kroger.stores[c]; if (!loc) continue; const L = S.kroger.live[loc.id] = S.kroger.live[loc.id] || {};
    for (const p of items) { if (L[p.id] && Date.now() - Date.parse(L[p.id].at) < 6 * 3600e3) continue;
      try { const j = await api("/kroger/products?locationId=" + loc.id + "&limit=5&term=" + encodeURIComponent(p.kroger || (p.brand ? p.brand + " " : "") + p.name)); const x = (j.products || []).find((q) => q.price) ;
        if (x) { L[p.id] = { price: x.price, sale: x.sale && x.sale < x.price ? x.sale : null, name: x.name, size: x.size, at: j.at, upc: x.upc }; n++; } } catch (e) {} } }
  save(); return n;
}

// ---------------------------------------------------------------- recipes: real cost (cheapest known price) and USDA nutrition
const MEAT = new Set(["Meat & Seafood"]);
export function perGram(p) { const b = bestPrice(p); if (!b) return null; const g = (b.i.src === "aldi" ? p.aldi.g : null) || p.pkgG; return g ? b.i.price / g : null; }
export function recipeInfo(r) {
  let cost = 0, unpriced = 0; const n = { kcal: 0, protein: 0, carbs: 0, sugar: 0, fat: 0, fiber: 0, sodium: 0 }; const allergens = new Set();
  let vegan = true, veg = true, pesc = true;
  for (const [id, g] of r.ing) {
    const p = productById(id); if (!p) continue;
    const pg = perGram(p); if (pg != null) cost += pg * g; else unpriced++;
    for (const k in n) n[k] += p.n[k] * g / 100;
    p.allergens.forEach((a) => allergens.add(a));
    if (!p.tags.includes("vegan")) vegan = false;
    if (MEAT.has(p.cat)) { veg = false; if (!p.tags.includes("pescatarian")) pesc = false; }
    if (id === "broth") { veg = false; pesc = false; vegan = false; }
  }
  const per = {}; for (const k in n) per[k] = n[k] / r.serves;
  const diets = []; if (vegan) diets.push("vegan"); if (veg) diets.push("vegetarian"); if (pesc) diets.push("pescatarian");
  if (per.carbs < 20) diets.push("keto"); if (per.protein >= 30) diets.push("highprotein"); if (per.kcal <= 450) diets.push("lowcal");
  if (!allergens.has("gluten")) diets.push("glutenfree"); if (!allergens.has("dairy")) diets.push("dairyfree");
  return { cost: cost / r.serves, total: cost, unpriced, per, allergens: [...allergens], diets };
}
// hard rules; high protein, low calorie and anti-inflammatory are preferences the planner leans toward instead
const DIET_NEEDS = ["vegan", "vegetarian", "pescatarian", "keto"];
export function recipeFits(r, a = S.answers) {
  const info = recipeInfo(r), why = [];
  const missing = a.tools.length ? r.tools.filter((t) => !a.tools.includes(t)) : [];   // (no tools picked yet: nothing is ruled out)
  if (missing.length) why.push("needs " + missing.join(", "));
  const bad = info.allergens.filter((x) => a.restrictions.includes(x)); if (bad.length) why.push("has " + bad.join(", "));
  for (const d of DIET_NEEDS) if (a.restrictions.includes(d) && !info.diets.includes(d)) why.push("not " + d);
  if (r.ing.some(([id]) => (a.dislikes || []).includes(id))) why.push("has something you skip");
  if (a.maxMin && r.min > a.maxMin) why.push("takes over " + a.maxMin + " min");
  return { ok: !why.length, why, info };
}
// what you're prioritizing (Cook → the settings button): 0 to 1 for each, per serving, added up
export const FOCUS = [["protein", "More protein", "g protein"], ["fiber", "More fiber", "g fiber"], ["kcal", "Fewer calories", ""], ["sugar", "Less sugar", "g sugar"], ["sodium", "Less sodium", "mg sodium"], ["carbs", "Fewer carbs", "g carbs"], ["fat", "Less fat", "g fat"]];
const MOST = { protein: 40, fiber: 12, kcal: 700, sugar: 20, sodium: 900, carbs: 60, fat: 25 };
export function focusScore(r, a = S.answers) { const f = a.focus || []; if (!f.length) return 0; const per = recipeInfo(r).per; return f.reduce((t, k) => { const v = Math.min(1, (per[k] || 0) / MOST[k]); return t + (k === "protein" || k === "fiber" ? v : 1 - v); }, 0); }
export function pantryMatch(r, pantry = haveIds()) { return r.ing.filter(([id]) => pantry.includes(id)).length / r.ing.length; }

// ---------------------------------------------------------------- body targets
// Calories: Mifflin-St Jeor resting burn x activity, then a deficit or surplus from your chosen pace (about 3,500 kcal per lb).
// Protein: per kg of body weight, higher when losing (to keep muscle) or building muscle. Fat ~28% of calories, carbs the rest.
const ACT = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725 };
export const GOALS = { lose: "Lose weight", gain: "Build muscle", maintain: "Maintain my weight", health: "Eat healthier" };
export function targetsFor(m) {
  if (m.kind === "kid") return { kcal: m.kcal || 1600, protein: m.protein || 35, carbs: 220, fat: 55, fiber: 22, sugar: 25, sodium: 1900, tdee: 1600, delta: 0 };
  const kg = m.weightLb * 0.4536, cm = m.heightIn * 2.54, bmr = 10 * kg + 6.25 * cm - 5 * m.age + (m.sex === "male" ? 5 : -161), tdee = bmr * (ACT[m.activity] || 1.375);
  const pace = m.goal === "lose" ? (m.pace || 1) : m.goal === "gain" ? (m.pace || 0.5) : 0;
  let delta = m.goal === "lose" ? -pace * 500 : m.goal === "gain" ? pace * 500 : 0;
  const floor = m.sex === "male" ? 1500 : 1200; let kcal = Math.max(floor, tdee + delta); delta = kcal - tdee;
  kcal = m.kcal || Math.round(kcal / 10) * 10;
  const perKg = m.goal === "gain" ? 2.0 : m.goal === "lose" ? 1.8 : 1.4, protein = m.protein || Math.round(Math.min(kg, m.goalLb && m.goal === "lose" ? Math.max(m.goalLb * 0.4536, kg * 0.85) : kg) * perKg);
  const fat = Math.round(kcal * 0.28 / 9), carbs = Math.max(50, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { kcal, protein, carbs, fat, fiber: Math.round(kcal / 1000 * 14), sugar: Math.round(kcal * 0.1 / 4), sodium: 2300, tdee: Math.round(tdee), delta: Math.round(delta), bmr: Math.round(bmr) };
}
export const myTargets = () => targetsFor(S.answers.members[0]);
// the plan in one plain sentence
export function planSentence(m = S.answers.members[0]) {
  const t = targetsFor(m), g = m.goal;
  const what = g === "lose" ? `to lose about ${m.pace || 1} lb a week` : g === "gain" ? `to build muscle, gaining about ${m.pace || 0.5} lb a week` : g === "health" ? "to eat healthier at your current weight" : "to stay at your weight";
  return `Eat about <b>${t.kcal.toLocaleString()} calories</b> and <b>${t.protein} g of protein</b> a day ${what}.`;
}
export function goalETA(m = S.answers.members[0]) {
  if (!m.goalLb || !["lose", "gain"].includes(m.goal)) return null; const now = latestWeight() || m.weightLb, left = Math.abs(now - m.goalLb), pace = m.pace || (m.goal === "lose" ? 1 : 0.5);
  if ((m.goal === "lose" && now <= m.goalLb) || (m.goal === "gain" && now >= m.goalLb)) return { done: true, left: 0 };
  const d = new Date(); d.setDate(d.getDate() + Math.ceil(left / pace * 7)); return { left, weeks: Math.ceil(left / pace), date: d };
}
// ---------------------------------------------------------------- weight
export function logWeight(lb, day = today()) { S.weights = S.weights.filter((w) => w.day !== day).concat([{ day, lb: +lb }]).sort((a, b) => a.day.localeCompare(b.day)); S.answers.members[0].weightLb = Math.round(+lb); save(); }
export const latestWeight = () => S.weights.length ? S.weights[S.weights.length - 1].lb : null;
export function weightTrend() { const w = S.weights.slice(-14); if (w.length < 2) return null; const a = w[0], b = w[w.length - 1], days = (Date.parse(b.day) - Date.parse(a.day)) / 864e5 || 1; return { perWeek: (b.lb - a.lb) / days * 7, from: a, to: b }; }

// ---------------------------------------------------------------- your kitchen (inventory)
export function haveIds() { return [...new Set(S.answers.pantry.concat(S.inv.map((x) => x.id)))]; }
export function addInv(items, src) { const now = today(); for (const it of items) { if (!it.id) continue; const p = productById(it.id); const ex = S.inv.find((x) => x.id === it.id);
  const exp = p && p.shelf ? addDays(now, p.shelf) : null; if (ex) { ex.qty = (ex.qty || 1) + (it.qty || 1); ex.at = now; ex.exp = exp; ex.src = src; } else S.inv.push({ id: it.id, name: it.name || (p && p.name) || "", qty: it.qty || 1, at: now, exp, src }); } save(); }
export function removeInv(id) { S.inv = S.inv.filter((x) => x.id !== id); save(); }
export const addDays = (day, n) => { const d = new Date(day + "T12:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
export const daysLeft = (exp) => exp ? Math.round((Date.parse(exp + "T12:00") - Date.parse(today() + "T12:00")) / 864e5) : null;
export function expiringSoon(n = 3) { return S.inv.filter((x) => x.exp && daysLeft(x.exp) <= n).sort((a, b) => a.exp.localeCompare(b.exp)); }
export function lastTrip() { return S.spent.filter((t) => t.items && t.items.length).slice(-1)[0] || null; }

// ---------------------------------------------------------------- getting started
export function startSteps() {
  return [["goal", "Set your goal", "Calories and protein, worked out for you", true],
    ["meal", "Log your first meal", "Search any food, scan a barcode, or log a recipe", S.log.length > 0],
    ["run", "Log a grocery run", "Snap the receipt: spending, prices and pantry update", S.spent.some((t) => t.items)],
    ["fridge", "Show us your fridge", "A photo tells us what you have to cook with", S.inv.some((x) => x.src === "photo") || S.inv.length >= 5],
    ["cook", "Cook a recipe", "Step-by-step, then it's logged for you", S.log.some((e) => e.src === "recipe")],
    ["weigh", "Log your weight", "See your trend and your goal date", S.weights.length > 0]];
}
export function streak() { const days = new Set(S.log.map((e) => e.day)); let n = 0, d = new Date(); for (;;) { const id = d.toISOString().slice(0, 10); if (!days.has(id)) { if (n === 0 && id === today()) { d.setDate(d.getDate() - 1); continue; } break; } n++; d.setDate(d.getDate() - 1); } return n; }
export function householdServings() { return S.answers.members.reduce((t, m) => t + (m.kind === "kid" ? 0.6 : 1), 0); }

// ---------------------------------------------------------------- the week's plan and its shopping list
export const DAYS = [["mon", "Mon"], ["tue", "Tue"], ["wed", "Wed"], ["thu", "Thu"], ["fri", "Fri"], ["sat", "Sat"], ["sun", "Sun"]];
function lean(r, a) { const i = recipeInfo(r), g = a.members[0].goal; let s = focusScore(r, a) * 1.6;
  if (a.restrictions.includes("highprotein") || g === "gain") s += Math.min(2, i.per.protein / 15);
  if (g === "lose") s += Math.min(2, i.per.protein / Math.max(1, i.per.kcal) * 25) + (i.per.kcal < 500 ? 0.6 : 0);
  if (a.restrictions.includes("lowcal") && i.diets.includes("lowcal")) s += 1.2;
  if (a.restrictions.includes("antiinflam")) s += r.ing.filter(([id]) => ["salmon", "spinach", "blueberry", "broccoli", "oliveoil", "ginger", "lentils", "sweetpotato", "almonds", "chiaseeds", "kale"].includes(id)).length * 0.5;
  return s; }
export function makePlan(a = S.answers, opt = {}) {
  const cw = opt.cheap ? 3 : 1 / 3, fits = RECIPES.filter((r) => recipeFits(r, a).ok), used = new Map();
  const pick = (meal, maxMin, prefer) => {
    let c = fits.filter((r) => r.meals.includes(meal) && r.min <= maxMin); if (!c.length) c = fits.filter((r) => r.meals.includes(meal)); if (!c.length) return null;
    c = c.map((r) => ({ r, s: (used.get(r.id) || 0) * 3 + recipeInfo(r).cost * cw - pantryMatch(r) * 2 - (prefer && r.tags.includes(prefer) ? 1.5 : 0) - lean(r, a) + Math.random() * 1.2 })).sort((x, y) => x.s - y.s);
    used.set(c[0].r.id, (used.get(c[0].r.id) || 0) + 1); return c[0].r.id;
  };
  return { made: Date.now(), week: DAYS.map(([d, label]) => { const mins = a.mealPrep ? 120 : (a.days[d] || 0), meals = {};
    for (const m of a.meals) meals[m] = pick(m, m === "dinner" ? Math.max(10, mins) : Math.max(5, Math.min(15, mins)), a.mealPrep ? "mealprep" : mins < 20 ? "quick" : null);
    return { day: d, label, mins, meals }; }) };
}
export function planList(plan = S.plan, a = S.answers) {
  if (!plan) return [];
  const need = new Map(), mult = householdServings();
  for (const d of plan.week) for (const m in d.meals) { const r = RECIPES.find((x) => x.id === d.meals[m]); if (!r) continue; for (const [id, g] of r.ing) need.set(id, (need.get(id) || 0) + g * mult / r.serves); }
  const out = []; need.forEach((g, id) => { if (a.pantry.includes(id)) return; const p = productById(id); const pk = (p.aldi && p.aldi.g) || p.pkgG || 500; out.push({ id, qty: Math.max(1, Math.ceil(g / pk - 0.15)) }); });
  return out.sort((x, y) => productById(x.id).cat.localeCompare(productById(y.id).cat));
}
// what the week's meals cost in real prices; "unpriced" counts the ingredients with no real price yet (so the total is a floor)
export function planCost(plan = S.plan) { const mult = householdServings(); let c = 0, n = 0; const miss = new Set(); if (!plan) return { week: 0, meal: 0, meals: 0, unpriced: 0 };
  for (const d of plan.week) for (const m in d.meals) { const r = RECIPES.find((x) => x.id === d.meals[m]); if (r) { c += recipeInfo(r).cost * mult; n++; for (const [id] of r.ing) if (!S.answers.pantry.includes(id) && perGram(productById(id)) == null) miss.add(id); } }
  return { week: c, meal: n ? c / n : 0, meals: n, unpriced: miss.size, missing: [...miss] };
}

// ---------------------------------------------------------------- food log
export const today = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
export function dayTotals(day = today()) { const t = { kcal: 0, protein: 0, carbs: 0, sugar: 0, fat: 0, fiber: 0, sodium: 0 }; for (const e of S.log) if (e.day === day) for (const k in t) t[k] += e[k] || 0; return t; }
export function logRecipe(r, servings = 1, day = today()) { const per = recipeInfo(r).per; const e = { day, name: r.name, recipe: r.id, src: "recipe", meal: mealNow() }; for (const k in per) e[k] = Math.round(per[k] * servings * 10) / 10; S.log.push(e); save(); return e; }
export const mealNow = () => { const h = new Date().getHours(); return h < 11 ? "breakfast" : h < 15 ? "lunch" : h < 21 ? "dinner" : "snack"; };
export function logFood(name, art, lab, grams, src = "food", meal = mealNow()) { const k = grams / 100, n = short(lab), e = { day: today(), name, art, src, g: grams, meal }; for (const x in n) e[x] = Math.round(n[x] * k * 10) / 10; S.log.push(e); save(); return e; }

// ---------------------------------------------------------------- UI helpers
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// messages stack: a new one lands in front and the ones before it step back (three at most)
export function pushToast(t, ms) { let w = document.querySelector(".toasts"); if (!w) { w = document.createElement("div"); w.className = "toasts"; w.setAttribute("aria-live", "polite"); document.body.appendChild(w); }
  const order = () => [...w.children].filter((x) => !x.classList.contains("out")).reverse().forEach((x, i) => { x.style.setProperty("--n", i); if (i > 2) out(x); }), out = (x) => { if (x.classList.contains("out")) return; x.classList.add("out"); setTimeout(() => x.remove(), 280); order(); };
  w.appendChild(t); requestAnimationFrame(() => { t.classList.add("on"); order(); }); const k = setTimeout(() => out(t), ms); return () => { clearTimeout(k); out(t); }; }
export function toast(msg) { const t = document.createElement("div"); t.className = "toast"; t.textContent = msg; pushToast(t, 2400); }
// a sheet opened by tapping a card grows out of that card
let tapped = null; if (typeof document !== "undefined") document.addEventListener("click", (e) => { const c = e.target.closest && e.target.closest("#view .card, #view .rcard, #view .banner, #view .trip, #view .li, #view .gear, #view button"); tapped = c && c.offsetHeight > 70 && c.offsetHeight < innerHeight * 0.7 ? { r: c.getBoundingClientRect(), at: Date.now() } : null; }, true);
function growFrom(sh) { if (!tapped || Date.now() - tapped.at > 700) return; const c = tapped.r; tapped = null; requestAnimationFrame(() => { const W = sh.offsetWidth, H = sh.offsetHeight, left = (innerWidth - W) / 2, top = innerHeight - H, px = (v) => Math.max(0, Math.round(v)) + "px";
  sh.style.setProperty("--gt", px(Math.min(H - 60, c.top - top))); sh.style.setProperty("--gb", px(Math.min(H - 60, innerHeight - c.bottom))); sh.style.setProperty("--gl", px(c.left - left)); sh.style.setProperty("--gr", px(left + W - c.right)); sh.classList.add("grow"); setTimeout(() => sh.classList.remove("grow"), 400); }); }
export function sheet(html, onOpen) {
  const w = document.createElement("div"); w.className = "sheet-wrap"; w.innerHTML = `<div class="sheet"><div class="grab"></div>${html}</div>`;
  document.body.appendChild(w); requestAnimationFrame(() => w.classList.add("on")); growFrom(w.firstChild);
  const close = () => { w.classList.remove("on"); setTimeout(() => w.remove(), 250); };
  w.addEventListener("click", (e) => { if (e.target === w || e.target.closest("[data-close]")) close(); });
  if (onOpen) onOpen(w.querySelector(".sheet"), close); return close;
}
export function ring(v, max, color, label, sub) {
  const r = 34, c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, max ? v / max : 0));
  return `<div class="ring"><svg viewBox="0 0 84 84"><circle cx="42" cy="42" r="${r}" class="ring-bg"/><circle cx="42" cy="42" r="${r}" stroke="${color}" stroke-dasharray="${(c * f).toFixed(1)} ${c.toFixed(1)}" class="ring-fg"/></svg><div class="ring-in"><b>${label}</b><span>${sub}</span></div></div>`;
}
export function bar(v, max, color) { return `<div class="bar"><i style="width:${Math.min(100, max ? v / max * 100 : 0).toFixed(1)}%;background:${color}"></i></div>`; }
export { RECIPES, STORES, storeById };
