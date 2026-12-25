// Smart Cart's automation: learns what you buy and how often, finds the cheapest way to shop your list,
// watches prices on what you buy, and can run your week on autopilot (plan + list, every week, by itself).
// Everything here works from data already on the phone: your grocery runs, your kitchen, your list and real prices.
import { S, save, productById, priceInfo, myStores, storeById, listTotal, today, addDays, daysLeft, makePlan, planList, haveIds, money, toast } from "./core.js";

export function auto() {
  S.auto = Object.assign({ restock: true, restockLead: 2, autoAdd: false, autopilot: false, autopilotDay: "sun", watch: true, split: true, splitMin: 5, added: {}, ran: "" }, S.auto || {});
  S.priceSeen = S.priceSeen || {}; return S.auto;
}
const dayMs = 864e5, dayDiff = (a, b) => Math.round((Date.parse(b + "T12:00") - Date.parse(a + "T12:00")) / dayMs);
const median = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export const itemName = (id, fallback) => { const p = productById(id); return p ? (p.brand ? p.brand + " " : "") + p.name : fallback || id; };

// ---------------------------------------------------------------- restock: what you're about to run out of
// For every item you've bought at least twice, the typical gap between purchases (median, so one odd week doesn't
// skew it) predicts the next one. Items you bought in bigger amounts last time last proportionally longer.
export function buyingHistory() {
  const h = new Map();
  for (const t of S.spent || []) for (const it of t.items || []) { if (!it.id) continue; const x = h.get(it.id) || { id: it.id, name: it.name, buys: [] }; x.buys.push({ day: t.day, qty: it.qty || 1, price: it.price || 0, store: t.store }); h.set(it.id, x); }
  for (const x of h.values()) { x.buys.sort((a, b) => a.day.localeCompare(b.day)); const m = [];   // two lines of the same item on one day count as one purchase
    for (const b of x.buys) { const l = m[m.length - 1]; if (l && l.day === b.day) l.qty += b.qty; else m.push(Object.assign({}, b)); } x.buys = m; }
  return h;
}
export function restockForecast(lead = auto().restockLead) {
  const out = [], now = today(), onList = new Set(S.list.map((x) => x.id));
  for (const x of buyingHistory().values()) {
    if (x.buys.length < 2) continue;
    const gaps = []; for (let i = 1; i < x.buys.length; i++) { const g = dayDiff(x.buys[i - 1].day, x.buys[i].day) / Math.max(1, x.buys[i - 1].qty); if (g > 0) gaps.push(g); }
    if (!gaps.length) continue;
    const every = Math.max(1, Math.round(median(gaps))), last = x.buys[x.buys.length - 1], lasts = Math.round(every * (last.qty || 1)), due = addDays(last.day, lasts);
    const spread = gaps.length > 1 ? Math.max(...gaps) - Math.min(...gaps) : every, sure = gaps.length >= 3 && spread <= every ? "high" : gaps.length >= 2 ? "medium" : "low";
    const inv = S.inv.find((i) => i.id === x.id), left = dayDiff(now, due);
    // a recent fridge photo or run that shows it still there pushes the date out
    if (inv && inv.src === "photo" && inv.at > last.day && left < 2) continue;
    out.push({ id: x.id, name: itemName(x.id, x.name), every, last: last.day, due, left, sure, times: x.buys.length, onList: onList.has(x.id), soon: left <= lead });
  }
  return out.sort((a, b) => a.left - b.left);
}
export const dueSoon = (lead) => restockForecast(lead).filter((x) => x.soon && !x.onList);
export function addToList(ids, why) {
  let n = 0; for (const id of ids) { if (S.list.find((x) => x.id === id)) continue; const p = productById(id), inv = S.inv.find((x) => x.id === id), h = buyingHistory().get(id);
    S.list.push(Object.assign({ id, qty: 1, auto: why || "" }, !p && (inv || h) ? { name: (inv || h).name, p: inv && inv.p ? inv.p : { id, name: (inv || h).name, cat: "Other", tags: [] } } : {})); n++; }
  if (n) save(); return n;
}

// ---------------------------------------------------------------- the cheapest way to shop your list
// One store (fewest trips) vs. splitting between your two best stores, with real prices only.
// A split is only suggested when it saves at least auto().splitMin dollars and covers the same items.
export function bestWay(list = S.list.filter((x) => !x.got), stores = myStores()) {
  if (!list.length) return null;
  const singles = stores.map((id) => ({ id, ...listTotal(id, list) })).filter((x) => x.priced).sort((a, b) => b.priced - a.priced || a.total - b.total);
  if (!singles.length) return { single: null, split: null, unpriced: list.length };
  const single = singles[0]; let split = null;
  if (auto().split && stores.length > 1) {
    for (let i = 0; i < stores.length; i++) for (let j = i + 1; j < stores.length; j++) {
      const A = stores[i], B = stores[j], a = [], b = []; let total = 0, priced = 0;
      for (const it of list) { const p = productById(it.id), pa = priceInfo(p, A), pb = priceInfo(p, B); if (!pa && !pb) continue; priced++;
        if (pa && (!pb || pa.price <= pb.price)) { a.push(it); total += pa.price * it.qty; } else { b.push(it); total += pb.price * it.qty; } }
      if (!a.length || !b.length || priced < single.priced) continue;
      const cand = { stores: [A, B], a, b, total, priced, save: single.total - total }; if (!split || cand.total < split.total) split = cand;
    }
    if (split && split.save < auto().splitMin) split = null;
  }
  return { single, split, unpriced: list.length - single.priced };
}

// ---------------------------------------------------------------- price watch: drops on what you buy
// Remembers the best price seen for each item you buy or have listed; reports real drops (10% or more).
export function priceWatch() {
  auto(); const ids = new Set(S.list.map((x) => x.id)); for (const x of buyingHistory().values()) if (x.buys.length >= 2) ids.add(x.id);
  const drops = [], now = today();
  for (const id of ids) { const p = productById(id); if (!p) continue;
    const best = myStores().map((s) => ({ s, i: priceInfo(p, s) })).filter((x) => x.i).sort((a, b) => a.i.price - b.i.price)[0]; if (!best) continue;
    // "usual" = the price you normally see, drifting slowly toward new prices (a sale doesn't become the new normal overnight)
    const seen = S.priceSeen[id], price = best.i.price, usual = seen ? seen.usual : price;
    if (seen && price <= usual * 0.9 && usual - price >= 0.25) drops.push({ id, name: itemName(id), store: best.s, price, was: usual, sale: !!best.i.sale, onList: S.list.some((x) => x.id === id) });
    if (!seen) S.priceSeen[id] = { usual: price, day: now };
    else if (seen.day !== now) S.priceSeen[id] = { usual: Math.round((usual * 0.85 + price * 0.15) * 100) / 100, day: now };
  }
  save(); return drops.sort((a, b) => (b.was - b.price) / b.was - (a.was - a.price) / a.was);
}

// ---------------------------------------------------------------- weekly autopilot
// On your chosen day: a fresh meal plan for the week, then the list built from it minus what's already in your
// kitchen, plus anything you're about to run out of. Runs once per week, the first time the app opens that day.
export function autopilotDue() { const a = auto(); if (!a.autopilot) return false; const d = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"][new Date().getDay()]; return d === a.autopilotDay && a.ran !== today(); }
export function runAutopilot() {
  const a = auto(); S.plan = makePlan(); const have = new Set(haveIds()); let n = 0;
  for (const it of planList()) { if (have.has(it.id)) continue; const f = S.list.find((x) => x.id === it.id); if (f) f.qty = Math.max(f.qty, it.qty); else { S.list.push(Object.assign({ auto: "plan" }, it)); n++; } }
  n += addToList(dueSoon(Math.max(3, a.restockLead + 2)).map((x) => x.id), "restock");
  a.ran = today(); save(); return n;
}

// run on every app open: autopilot if it's the day, auto-add run-outs if turned on
export function onOpen() {
  const a = auto(); let msg = "";
  if (autopilotDue()) { const n = runAutopilot(); msg = `Autopilot: this week's plan is ready and ${n} item${n === 1 ? "" : "s"} went on your list`; }
  if (a.restock && a.autoAdd) { const due = dueSoon().filter((x) => x.sure !== "low" && a.added[x.id] !== x.due); if (due.length) { addToList(due.map((x) => x.id), "restock"); for (const x of due) a.added[x.id] = x.due; save();
    msg = msg || `Added ${due.length} item${due.length === 1 ? "" : "s"} you're about to run out of: ${due.slice(0, 3).map((x) => x.name).join(", ")}`; } }
  if (msg) setTimeout(() => toast(msg), 900);
}

// ---------------------------------------------------------------- the week ahead, for Today
export function weekBudget() {
  const start = (() => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toISOString().slice(0, 10); })();
  const spent = (S.spent || []).filter((t) => t.day >= start).reduce((s, t) => s + (t.total || 0), 0), budget = +S.answers.budget || 0;
  const w = bestWay(), planned = w && w.single ? (w.split ? w.split.total : w.single.total) : 0;
  return { start, spent, budget, planned, left: budget - spent, after: budget - spent - planned };
}
export const fmtLeft = (n) => n <= 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`;
export { money, storeById, daysLeft };
