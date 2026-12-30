// Shop: your list with real prices, grocery runs, where your money goes, stores near you, real deals, checkout QR and gear.
import { STORES } from "../data/stores.js";
import { APP, S, save, $, $$, esc, money, money0, productById, storeById, priceInfo, cheapestStore, myStores, listTotal, compareStores, deals, toast, sheet, bar, today, srcLabel, fmtDate, pushToast, KROGER_FAMILY, refreshKroger, ALDI_AT } from "../core.js";
import { CATS } from "../data/products.js";
import { GEAR } from "../data/coupons.js";
import { searchUI, aldi, fromAldi, openFood } from "../food.js";
import { logRun, priceBook } from "../receipt.js";
import { icon } from "../icons.js";
import { modeSeg, bindMode } from "./account.js";
import { pic, storeBadge } from "../art.js";
import { barChart } from "../charts.js";
import { coupons } from "./coupons.js";
import { explore } from "./explore.js";
import { zipToPlace, storesNear } from "../geo.js";
import { listSmart, bindListSmart, quickAdd } from "./smartui.js";
import { tap } from "../native.js";
import { listFeel, busy, hold, slide, away } from "../feel.js";
let justGot = null;

let sub = "list";
export function shop(el, nav, s) {
  if (s) sub = s === "deals" ? "coupons" : s === "receipts" ? "runs" : s;
  el.innerHTML = `<header class="top"><h1>Shop</h1><button class="btn sm" id="run">${icon("receipt", 16)} Log a run</button></header><div class="seg wide scroll" id="sg">${[["list", "List"], ["coupons", "Coupons"], ["wallet", "Cards"], ["foods", "Foods"], ["runs", "Runs"], ["spending", "Spending"], ["compare", "Stores"]].map(([v, l]) => `<button data-v="${v}" class="${sub === v ? "on" : ""}">${l}</button>`).join("")}</div><div id="sb"></div>`;
  $$("#sg button", el).forEach((b) => b.onclick = () => { sub = b.dataset.v; shop(el, nav); });
  const redraw = () => shop(el, nav);
  $("#run", el).onclick = () => logRun((to) => to === "cook" ? nav("cook", "bought") : (sub = "runs", redraw()));
  ({ list, runs, spending, compare, coupons, wallet, foods: explore })[sub]($("#sb", el), redraw, nav);
  const on = $("#sg button.on", el); if (on) on.scrollIntoView({ block: "nearest", inline: "center" });
}

// ---------------------------------------------------------------- list
let adDealFn = null;
function list(box, redraw, nav) {
  const mine = myStores(), cmp = compareStores(S.list, mine), best = cmp[0];
  const items = S.list.map((it) => ({ it, p: productById(it.id) }));
  const krogerMine = mine.some((c) => KROGER_FAMILY.includes(c));
  box.innerHTML = `${S.family ? `<div class="famrow">${modeSeg()}${S.mode === "family" ? `<p class="small muted">Everyone's needs are on this list. Tick something off and it's ticked on their phone too.</p>` : ""}</div>` : ""}${(() => { const n = S.list.filter((x) => (x.auto === "plan" || x.auto === "autopilot") && !x.got).length; return n ? `<div class="note-card plan-note"><b>${icon("chef-hat", 16)} ${n} item${n === 1 ? " is" : "s are"} for this week's meals</b><p class="small">Smart Cart planned your meals for the week (Cook → This week) and put what they need here, minus what you said you already have. Remove anything you don't need, or start with an empty list.</p><div class="row gap"><button class="btn sm ghost" id="seemeals">See the meals</button><button class="btn sm ghost" id="clearplan">Start empty</button></div></div>` : ""; })()}<div class="addrow" id="add"></div><button class="link small qa-link" id="qa">${icon("list-checks", 14)} Type a whole list at once</button>${listSmart()}
    ${items.length ? CATS.concat(["Brands", "Other"]).map((c) => { const rows = items.filter((x) => (x.p ? x.p.cat || "Other" : "Other") === c); if (!rows.length) return "";
      return `<h3>${c}</h3>` + rows.map(({ it, p }) => { const cs = p ? cheapestStore(p) : null;
        return `<div class="li${it.got ? " got" : ""}" data-id="${esc(it.id)}"><button class="chk" data-a="got" aria-label="Got it">${it.got ? icon("check", 14) : ""}</button>${pic(p ? (p.img ? p : { id: p.art || p.id, cat: p.cat }) : { name: it.name }, "sm")}
          <span class="li-t"><b>${esc(p ? (p.brand ? p.brand + " " : "") + p.name : it.name)}</b>${(() => { const d = adDealFn && adDealFn(it.id, mine); return d ? `<i class="pill good">${icon("tag", 11)} ad ${money(d.price)} at ${esc(storeById(d.store).name)}</i>` : ""; })()}${it.auto ? `<i class="pill auto">${icon(it.auto === "restock" ? "refresh-cw" : it.auto === "deal" ? "trending-down" : "chef-hat", 11)} ${it.auto === "restock" ? "running low" : it.auto === "deal" ? "price drop" : "for your meals"}</i>` : ""}${it.fam ? `<i class="pill fam">${icon("users", 11)} for ${esc(it.who)}</i>` : it.alsoFor ? `<i class="pill fam">${icon("users", 11)} ${esc(it.alsoFor.join(", "))} too</i>` : ""}<em>${cs ? `${money(cs.price)}${cs.info.size ? " · " + esc(cs.info.size) : ""} at ${esc(storeById(cs.id).name)}${cs.info.sale ? ' <i class="pill good">sale</i>' : ""}` : `<span class="muted">no price yet at your stores</span>`}${(S.coupons || []).some((c) => c.clipped && c.item === it.id) ? ' <i class="pill gfit">coupon</i>' : ""}</em></span>
          <span class="qty"><button data-a="-" aria-label="Less">${icon("minus", 14)}</button><b>${it.qty}</b><button data-a="+" aria-label="More">${icon("plus", 14)}</button></span></div>`; }).join(""); }).join("")
    : `<div class="empty-state">${icon("shopping-basket", 40)}<p>Your list is empty. Add anything above, or fill it from your meal plan.</p><button class="btn" id="fromplan">Fill it from my plan</button></div>`}
    <button class="banner" id="gear">${icon("gift", 22)}<span><b>Kitchen gear</b><em>Tools that make cooking and tracking easier</em></span>${icon("chevron-right", 18)}</button>
    ${items.length && krogerMine && S.server ? `<button class="btn ghost" id="kr">${icon("refresh-cw", 18)} Get live Kroger prices</button>` : ""}
    ${items.length && best ? `<div class="sticky-cta"><div><small>${esc(best.s.name)} · ${best.priced} of ${items.length} priced${best.coupons > 0.005 ? ` · −${money(best.coupons)} coupons` : ""}</small><b data-roll="list">${money(best.total)}</b></div><button class="btn" id="co">${icon("shopping-cart", 18)} At the store</button></div>` : ""}`;
  searchUI($("#add", box), { placeholder: "Add anything: milk, Oreos, panko, hummus…", after: redraw });
  if (!adDealFn || (S.answers.zip && (!S.adAt || S.adAt !== today()))) import("../flipp.js").then(async (F) => { const first = !adDealFn; adDealFn = F.adDeal; if (S.answers.zip && S.adAt !== today() && !list.trying) { list.trying = true; const ok = await F.prefetch(mine); list.trying = false; if (ok) { S.adAt = today(); save(); redraw(); } } else if (first) redraw(); });
  bindMode(box, redraw); if (S.mode === "family" && (!S.family.at || Date.now() - Date.parse(S.family.at) > 60000)) import("../family.js").then((F) => F.syncFamily().then(redraw).catch(() => {}));
  $$(".li", box).forEach((row) => { const it = S.list.find((x) => x.id === row.dataset.id);
    $$("[data-a]", row).forEach((b) => b.onclick = () => { const a = b.dataset.a; if (a === "got") { it.got = !it.got; justGot = it.id; tap(); if (it.fam) import("../family.js").then((F) => F.gotFor(it)); } if (a === "+") it.qty++; if (a === "-") { it.qty--; if (it.qty <= 0) { const at = S.list.indexOf(it); S.list.splice(at, 1); it.qty = 1; undoToast("Removed " + (productById(it.id) || it).name, () => { S.list.splice(Math.min(at, S.list.length), 0, it); save(); redraw(); }); } } save(); redraw(); });
    $(".li-t", row).onclick = () => { const p = productById(it.id); if (p) import("../food.js").then((F) => F.openFood(p.fdc || p.code ? F.fromItem(p) : { kind: "custom", id: p.id, name: p.name, art: p.art, img: p.img, lab: p.lab, servingG: 100, servingText: "100 g", allergens: p.allergens, item: p }, { after: redraw })); }; });
  const drop = (id) => { const keep = S.list.slice(), x = S.list.find((y) => y.id === id), p = productById(id); S.list = S.list.filter((y) => y.id !== id); save(); redraw(); undoToast("Removed " + (p ? p.name : (x && x.name) || "it"), () => { S.list = keep; save(); redraw(); }); };
  listFeel(box, { redraw, remove: drop, tick: (id) => { const b = $$(".li", box).find((r) => r.dataset.id === id); if (b) $(".chk", b).click(); } });
  if (justGot) { const r = $$(".li", box).find((x) => x.dataset.id === justGot); justGot = null; if (r && r.classList.contains("got")) r.classList.add("just"); }
  bindListSmart(box, redraw); $("#qa", box).onclick = () => quickAdd(redraw);
  const fp = $("#fromplan", box); if (fp) fp.onclick = () => nav("cook", "week");
  const sm = $("#seemeals", box); if (sm) sm.onclick = () => nav("cook", "week");
  const cp = $("#clearplan", box); if (cp) cp.onclick = () => { const keep = S.list.slice(); S.list = S.list.filter((x) => !(x.auto === "plan" || x.auto === "autopilot") || x.got); save(); redraw(); undoToast("Cleared the meal-plan items", () => { S.list = keep; save(); redraw(); }); };
  $("#gear", box).onclick = () => gear();
  const kr = $("#kr", box); if (kr) kr.onclick = async () => { try { await busy(kr, "Asking Kroger…", refreshKroger, "Live prices are in"); } catch (e) { toast("Kroger: " + e.message); } redraw(); };
  const co = $("#co", box); if (co) co.onclick = () => checkout(best.s.id, redraw);
}

// ---------------------------------------------------------------- stores: your list at each, and the real stores near you
function compare(box, redraw) {
  const mine = myStores(), all = compareStores(S.list), max = Math.max(...all.map((x) => x.total), 1), n = S.list.length;
  box.innerHTML = `${n ? `<p class="small muted">Your list where we have real prices. A total only counts the items priced there, so compare stores with the same count.</p>
    ${all.length ? all.map((x, i) => `<button class="cmp-row big${mine.includes(x.s.id) ? " mine" : ""}" data-s="${x.s.id}">${storeBadge(x.s, 34, S.logo)}<span class="cmp-name">${esc(x.s.name)}<small>${x.priced} of ${n} priced${mine.includes(x.s.id) ? " · ★ yours" : ""}</small></span>${bar(x.total, max, i === 0 ? "#2F9E5F" : "#C9D8CF")}<b>${money(x.total)}</b></button>`).join("") : `<p class="muted">No prices yet for this list.</p>`}` : `<div class="empty-state"><span>🏪</span><p>Add items to your list to compare stores.</p></div>`}
    <section class="card"><div class="card-h"><b>Stores near ${S.answers.zip ? esc(S.answers.zip) : "you"}</b>${S.answers.zip ? `<button class="link" id="nr">${S.nearby ? "Refresh" : "Find them"}</button>` : ""}</div>
    ${!S.answers.zip ? `<div class="row2"><input class="search" id="zp" inputmode="numeric" maxlength="5" placeholder="Your ZIP code"><button class="btn" id="zs">Save</button></div>` : ""}
    <div id="near">${nearList()}</div><p class="small muted">Store locations: © OpenStreetMap contributors.</p></section>
    <section class="card"><div class="card-h"><b>Where prices come from</b></div>
    <p class="small"><b>ALDI</b>: the aldi.us online shelf (${esc("Rensselaer, NY")}), read ${fmtDate(ALDI_AT)}. <b>Kroger, Smith's, Fred Meyer, Harris Teeter</b>: live from Kroger's official API at your nearest store${S.server ? "" : " (turn on in Account → Data server)"}. <b>Every other store</b>: your own receipts (Shop → Log a run). Nothing is estimated.</p></section>`;
  $$("[data-s]", box).forEach((b) => b.onclick = () => breakdown(b.dataset.s));
  const zs = $("#zs", box); if (zs) zs.onclick = () => { const z = $("#zp", box).value.trim(); if (!/^\d{5}$/.test(z)) return toast("Enter a 5-digit ZIP"); S.answers.zip = z; S.nearby = null; save(); findNear(box, redraw); };
  const nr = $("#nr", box); if (nr) nr.onclick = () => findNear(box, redraw);
}
function nearList() {
  if (!S.nearby) return S.answers.zip ? `<p class="small muted">Tap “Find them” to load every grocery store around your ZIP.</p>` : "";
  const mine = myStores(), seen = {}, rows = S.nearby.stores.filter((s) => { if (seen[s.chain + s.name] >= 1 && s.chain === "local") return false; seen[s.chain + s.name] = (seen[s.chain + s.name] || 0) + 1; return true; }).slice(0, 25);
  return `<p class="small muted">${S.nearby.stores.length} grocery stores within 12 miles of ${esc(S.nearby.place.city)}, ${esc(S.nearby.place.state)}.</p>` + rows.map((s) => `<a class="near${mine.includes(s.chain) ? " mine" : ""}" href="https://www.openstreetmap.org/${s.osm}" target="_blank" rel="noopener">${storeBadge(s.chain === "local" ? { name: s.name || "?", color: "#8A5A3B" } : storeById(s.chain), 34, S.logo)}<span><b>${esc(s.name)}</b><em>${esc(s.addr || "")}</em></span><b>${s.mi.toFixed(1)} mi</b></a>`).join("");
}
async function findNear(box, redraw) {
  const n = $("#near", box); if (n) n.innerHTML = `<p class="muted small">Finding stores…</p>`;
  try { const place = await zipToPlace(S.answers.zip); S.answers.place = place; const stores = await storesNear(place); S.nearby = { place, stores, at: Date.now() }; save(); redraw(); }
  catch (e) { if (n) n.innerHTML = `<p class="bad small">${esc(e.message)}</p>`; }
}
function breakdown(sid) {
  const t = listTotal(sid), s = storeById(sid);
  sheet(`<h3>${esc(s.name)}</h3>${t.lines.map((l) => `<div class="ln"><span>${esc(l.p ? l.p.name : l.it.name)} ×${l.qty}<small class="muted">${l.info ? " · " + esc(srcLabel(l.info)) : ""}</small></span><b>${l.each == null ? '<span class="muted">no price</span>' : money(l.line)}</b></div>`).join("")}
    <div class="ln tot"><span>Total (${t.priced} priced)</span><b>${money(t.total)}</b></div>${t.saved > 0.005 ? `<p class="small good">Includes ${money(t.saved)} in sale prices.</p>` : ""}`);
}

// ---------------------------------------------------------------- grocery runs
function runs(box, redraw, nav) {
  const trips = S.spent.slice().reverse();
  box.innerHTML = `<button class="banner hero" id="go">${icon("camera", 24)}<span><b>Log a grocery run</b><em>Snap the receipt. We track what you spent and bought, update prices, and stock your kitchen.</em></span>${icon("chevron-right", 18)}</button>
    ${trips.length ? trips.map((t, i) => { const s = storeById(t.store) || { name: "Store", color: "#999" }; return `<button class="trip" data-i="${S.spent.length - 1 - i}">${storeBadge(s, 40, S.logo)}<span class="grow"><b>${esc(s.name)}</b><em>${new Date(t.day + "T12:00").toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}${t.items ? ` · ${t.items.length} items` : ""}</em></span><b>${money(t.total)}</b>${icon("chevron-right", 16)}</button>`; }).join("")
      : `<div class="empty-state">${icon("receipt", 40)}<p>No grocery runs yet.</p></div>`}
    <h2 class="sec">Your price book</h2><p class="small muted">Real prices from your receipts, store by store.</p><div id="pb"></div>`;
  $("#go", box).onclick = () => logRun((to) => to === "cook" ? nav("cook", "bought") : redraw());
  $$("[data-i]", box).forEach((b) => b.onclick = () => tripSheet(S.spent[+b.dataset.i], redraw));
  priceBook($("#pb", box), redraw);
}
function tripSheet(t, redraw) {
  const s = storeById(t.store);
  sheet(`<div class="run-store">${storeBadge(s, 40, S.logo)}<span><b>${esc(s.name)}</b><em class="small muted"> ${new Date(t.day + "T12:00").toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</em></span></div>
    ${(t.items || []).map((it) => { const p = productById(it.id); return `<div class="ln">${pic(p ? (p.img ? p : { id: p.id }) : null, "xs")}<span class="grow">${esc(p ? (p.brand ? p.brand + " " : "") + p.name : it.name)}</span><b>${money(it.price)}</b></div>`; }).join("")}
    <div class="ln tot"><span>Total</span><b>${money(t.total)}</b></div><button class="btn ghost bad" id="del">${icon("trash-2", 16)} <span>Hold to delete this run</span></button>`, (sh, close) => {
    hold($("#del", sh), () => { S.spent = S.spent.filter((x) => x !== t); save(); close(); redraw(); });
  });
}

// ---------------------------------------------------------------- where the money goes
const CC = { "Produce": "#7CC46A", "Meat & Seafood": "#E4533A", "Dairy & Eggs": "#F3D36B", "Bakery & Grains": "#C8955F", "Pantry": "#8A5A3B", "Frozen": "#7FB8E0", "Snacks & Drinks": "#B583D8", "Brands": "#F3B23C", "Other": "#9AA79F" };
function spending(box, redraw, nav) {
  const T = S.spent; if (!T.length) { box.innerHTML = `<div class="empty-state">${icon("chart-pie", 40)}<p>Log a grocery run and you'll see where your money goes: by week, store and aisle, plus price changes.</p><button class="btn" id="go">${icon("receipt", 18)} Log a grocery run</button></div>`; $("#go", box).onclick = () => logRun(redraw); return; }
  const now = new Date(), mk = (d) => d.slice(0, 7), thisM = now.toISOString().slice(0, 7), lastD = new Date(now.getFullYear(), now.getMonth() - 1, 15).toISOString().slice(0, 7);
  const mSum = (m) => T.filter((t) => mk(t.day) === m).reduce((a, t) => a + t.total, 0), tm = mSum(thisM), lm = mSum(lastD);
  const weeks = Array.from({ length: 8 }, (_, k) => { const end = new Date(now); end.setDate(end.getDate() - (7 - k) * 7 + 7); const start = new Date(end); start.setDate(start.getDate() - 6); const a = start.toISOString().slice(0, 10), b = end.toISOString().slice(0, 10);
    const v = T.filter((t) => t.day >= a && t.day <= b).reduce((x, t) => x + t.total, 0); return [start.toLocaleDateString(undefined, { month: "numeric", day: "numeric" }), v, v > S.answers.budget ? "#E4533A" : "#2F9E5F"]; });
  const byStore = {}, byCat = {}, counts = {}; for (const t of T) { byStore[t.store] = (byStore[t.store] || 0) + t.total; for (const it of t.items || []) { const p = productById(it.id), c = p ? p.cat : "Other"; byCat[c] = (byCat[c] || 0) + it.price; counts[it.id] = (counts[it.id] || 0) + 1; } }
  const catTot = Object.values(byCat).reduce((a, b) => a + b, 0) || 1, avg = T.reduce((a, t) => a + t.total, 0) / T.length;
  // price changes: the same item at the same store, first vs latest receipt
  const hist = {}; for (const t of T) for (const it of t.items || []) { const k = t.store + "|" + it.id; (hist[k] = hist[k] || []).push([t.day, it.price]); }
  const moves = Object.entries(hist).filter(([, h]) => h.length > 1).map(([k, h]) => { const [st, id] = k.split("|"); h.sort((a, b) => a[0].localeCompare(b[0])); return { st, id, from: h[0][1], to: h[h.length - 1][1] }; }).filter((x) => Math.abs(x.to - x.from) >= 0.05).sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from)).slice(0, 6);
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const sv = T.filter((t) => t.day.slice(0, 7) === today().slice(0, 7)).reduce((a, t) => a + (t.saved || 0), 0);
  box.innerHTML = `<section class="card"><div class="stat-grid"><div><b>${money(tm)}</b><span>this month</span></div><div><b>${lm ? (tm >= lm ? "+" : "−") + money(Math.abs(tm - lm)) : "—"}</b><span>vs last month</span></div><div><b>${money(avg)}</b><span>average run</span></div><div><b>${T.length}</b><span>runs logged</span></div></div>${sv > 0.005 ? `<p class="saved-m"><b data-roll="saved" data-roll-in>${money(sv)}</b> saved on sales this month</p>` : ""}</section>
    <section class="card"><div class="card-h"><b>By week</b><span class="small muted">dashed line: your ${money0(S.answers.budget)} budget</span></div>${barChart(weeks, { target: S.answers.budget, fmt: (v) => "$" + Math.round(v) })}</section>
    <section class="card"><div class="card-h"><b>By aisle</b></div><div class="stack">${Object.entries(byCat).map(([c, v]) => `<i style="flex:${v.toFixed(2)};background:${CC[c] || "#9AA79F"}"></i>`).join("")}</div>
      <div class="legend">${Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([c, v]) => `<span><i style="background:${CC[c] || "#9AA79F"}"></i>${c} <b>${Math.round(v / catTot * 100)}%</b></span>`).join("")}</div></section>
    <section class="card"><div class="card-h"><b>By store</b></div>${Object.entries(byStore).sort((a, b) => b[1] - a[1]).map(([sid, v]) => `<div class="cmp-row">${storeBadge(storeById(sid), 30, S.logo)}<span class="cmp-name">${esc(storeById(sid).name)}</span>${bar(v, Math.max(...Object.values(byStore)), "#2F9E5F")}<b>${money(v)}</b></div>`).join("")}</section>
    ${moves.length ? `<section class="card"><div class="card-h"><b>Price changes</b><span class="small muted">same item, same store</span></div>${moves.map((m) => { const p = productById(m.id); return `<div class="ln">${pic(p ? (p.img ? p : { id: p.id }) : null, "xs")}<span class="grow">${esc(p ? p.name : m.id)} <small class="muted">${esc(storeById(m.st).name)}</small></span><b class="${m.to > m.from ? "bad" : "good"}">${m.to > m.from ? "+" : "−"}${money(Math.abs(m.to - m.from))}</b></div>`; }).join("")}</section>` : ""}
    ${top.length ? `<section class="card"><div class="card-h"><b>You buy most</b></div><div class="chips-row">${top.map(([id, n]) => { const p = productById(id); return `<span class="ichip">${pic(p ? (p.img ? p : { id: p.id }) : null, "xs")}${esc(p ? p.name : id)} <em>×${n}</em></span>`; }).join("")}</div></section>` : ""}`;
}

// ---------------------------------------------------------------- checkout QR
// checkout mode: everything you need at the register, for the store you're in. Your store card's real barcode (the register scans it),
// the digital coupons to load before you go, this week's ad prices on your list, and your list to tick off as it goes in the cart.
function checkout(sid, redraw) {
  const t = listTotal(sid), s = storeById(sid);
  sheet(`<div class="cko" id="cko"></div>`, async (sh, close) => {
    const C = await import("../cards.js"), card = C.myCard(sid), P = C.PROGRAMS[sid] || {}, F = await import("../flipp.js");
    const ad = (id) => F.adDeal(id, [sid]);
    const draw = () => {
      const lines = t.lines.slice().sort((a, b) => ((a.p && a.p.cat) || "Z").localeCompare((b.p && b.p.cat) || "Z")), done = lines.filter((l) => l.it.got).length, inCart = lines.filter((l) => l.it.got).reduce((a, l) => a + (l.line || 0), 0);
      $("#cko", sh).innerHTML = `<div class="cko-h">${storeBadge(s, 40, S.logo)}<div><h3>Shopping at ${esc(s.name)}</h3><p class="small muted">${done} of ${lines.length} in your cart · ${money(inCart)} so far</p></div></div>
        ${card ? `<button class="cko-card" id="ckc"><div id="ckcode"></div><span>${icon("maximize", 14)} Tap to show full screen for the scanner</span></button>`
          : P.how === "none" ? `<p class="note-card small">${esc(P.note)}</p>` : `<button class="btn ghost" id="ckadd">${icon("plus", 16)} Add your ${esc(P.name || s.name + " card")} so the register can scan your phone</button>`}
        ${P.how === "phone" && card && card.format !== "phone" ? "" : P.how === "phone" && !card ? `<p class="small muted">${esc(P.note || "Give your phone number at the register for member prices.")}</p>` : ""}
        ${card ? `<p class="tiny muted">That's your own ${esc(P.name || "store card")}'s barcode: the register scans it like the plastic card, for member prices and the coupons loaded on your card.</p>` : ""}
        <div id="ckdeals"></div>
        <h4 class="fh">Your list</h4>${lines.map((l) => { const d = l.p && ad(l.p.id); return `<button class="cko-li${l.it.got ? " got" : ""}" data-id="${esc(l.it.id)}"><i class="chk">${l.it.got ? icon("check", 14) : ""}</i><span class="grow"><b>${esc(l.p ? (l.p.brand ? l.p.brand + " " : "") + l.p.name : l.it.name)}</b>${l.qty > 1 ? ` <em>×${l.qty}</em>` : ""}${d ? `<em class="good"> · ad ${money(d.price)}</em>` : ""}</span><span>${l.each != null ? money(l.line) : ""}</span></button>`; }).join("")}
        <div class="ln tot"><span>Estimated total${t.coupons > 0.005 ? " after your coupons" : ""}</span><b>${money(t.total)}</b></div><p class="tiny muted">${t.priced} of ${lines.length} items priced. The register's total is the real one.</p>
        <button class="btn big" id="paid">${icon("receipt", 18)} Done: snap the receipt to log this trip</button><div id="paid2"></div>`;
      if (card) { C.drawCode($("#ckcode", sh), card); $("#ckc", sh).onclick = () => C.showCard(card); }
      const ca = $("#ckadd", sh); if (ca) ca.onclick = () => C.cardSheet(sid, draw);
      $$(".cko-li", sh).forEach((b) => b.onclick = () => { const it = S.list.find((x) => x.id === b.dataset.id); if (it) { it.got = !it.got; save(); draw(); const n = $$(".cko-li", sh).find((x) => x.dataset.id === it.id); if (n && it.got) n.classList.add("just"); } });
      $("#paid", sh).onclick = () => { close(); logRun(() => redraw(), { store: sid }); };
      slide($("#paid2", sh), "Slide to finish without a receipt", () => { S.spent.push({ day: today(), store: sid, total: +inCart.toFixed(2) || +t.total.toFixed(2), saved: +t.saved.toFixed(2) }); S.list = S.list.filter((x) => !x.got); save(); toast("Trip saved"); close(); redraw(); });
      deals();
    };
    // digital coupons to load before paying (they only count if they're on your card) and ad prices on your list
    const deals = async () => { const box = $("#ckdeals", sh); if (!box) return; let html = "";
      try { const c = await F.flyers(); const fl = c.flyers.filter((f) => f.store === sid && F.isLive(f)); const cps = c.coupons.filter((k) => fl.some((f) => k.at.includes(f.merchant)) && Date.parse(k.to) >= Date.now());
        if (cps.length) html += `<h4 class="fh">Load these to your card before you pay</h4><p class="tiny muted">Store coupons only count once they're loaded on your card or in ${esc(s.name)}'s own app. No other app's code can add them at the register.</p>${cps.slice(0, 6).map((k) => `<div class="ln"><span>${esc(k.brand)}: ${esc(k.text)}</span></div>`).join("")}${s.domain ? `<a class="small link" href="https://www.${s.domain}" target="_blank" rel="noopener">Open ${esc(s.name)} to load coupons ${icon("arrow-right", 12)}</a>` : ""}`;
        if (fl.length) html += `<p class="small muted">This week's ad: ${esc(fl[0].name || "weekly ad")}, through ${fmtDate(fl[0].to.slice(0, 10))}.</p>`; } catch (e) {}
      box.innerHTML = html; };
    draw();
  });
}

// ---------------------------------------------------------------- gear shop (dropshipped)
function gear() {
  const link = (g) => "https://www.amazon.com/s?k=" + encodeURIComponent(g.name) + (APP.amazonTag ? "&tag=" + encodeURIComponent(APP.amazonTag) : "");
  sheet(`<h2>Kitchen gear</h2><p class="small muted">Tools that make cooking and tracking easier.</p>
    <div class="gear-grid">${GEAR.map((g) => `<div class="gear"><span class="gear-ic">${icon(g.icon || "utensils", 30)}</span><b>${esc(g.name)}</b><p class="small muted">${esc(g.blurb)}</p><div class="gear-f"><b>about ${money(g.price)}</b><a class="btn sm" href="${link(g)}" target="_blank" rel="noopener sponsored">Shop</a></div></div>`).join("")}</div>
    ${APP.amazonTag ? `<p class="tiny muted center">As an Amazon Associate, Smart Cart earns from qualifying purchases. Prices are set by Amazon.</p>` : `<p class="tiny muted center">Prices are set by the seller.</p>`}`);
}

// ---------------------------------------------------------------- your store cards
async function wallet(box, redraw) {
  const C = await import("../cards.js"), mine = [...new Set(myStores().concat((S.cards || []).map((c) => c.store)))];
  const others = STORES.filter((x) => !mine.includes(x.id) && C.PROGRAMS[x.id] && C.PROGRAMS[x.id].how !== "none");
  box.innerHTML = `<p class="small muted">Your loyalty and membership cards, as the real barcode on the plastic card. Show it at the register or self-checkout and it scans like the card.</p>
    <div class="wallet">${mine.map((id) => { const s = storeById(id), c = C.myCard(id), P = C.PROGRAMS[id] || {}; if (!s) return "";
      return c ? `<div class="wcard" style="--c:${s.color}"><div class="wc-top"><b>${esc(s.name)}</b><span>${esc(c.name || P.name || "")}</span><button class="link" data-ed="${id}">Edit</button></div><button class="wc-code" data-show="${id}"><div id="wc_${id}"></div></button></div>`
        : `<div class="wcard empty" style="--c:${s.color}"><div class="wc-top"><b>${esc(s.name)}</b><span>${esc(P.name || "")}</span></div>${P.how === "none" ? `<p class="small">${esc(P.note || "No card needed.")}</p>` : `<button class="btn ghost sm" data-ed="${id}">${icon("plus", 14)} Add card</button>`}</div>`; }).join("")}</div>
    <h3>Add another store's card</h3><div class="chips-row">${others.slice(0, 30).map((x) => `<button class="fchip" data-ed="${x.id}">${esc(x.name)}</button>`).join("")}</div>`;
  for (const id of mine) { const c = C.myCard(id), el = $("#wc_" + id, box); if (c && el) C.drawCode(el, c); }
  $$("[data-ed]", box).forEach((b) => b.onclick = () => C.cardSheet(b.dataset.ed, redraw, C.myCard(b.dataset.ed)));
  $$("[data-show]", box).forEach((b) => b.onclick = () => C.showCard(C.myCard(b.dataset.show)));
}

// a toast with an Undo button (for removing things by accident)
export function undoToast(msg, undo) {
  document.querySelectorAll(".toast.undo").forEach((t) => t.remove());
  const t = document.createElement("div"); t.className = "toast undo"; t.innerHTML = `<i class="cring" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><circle class="r" cx="12" cy="12" r="10" pathLength="100"/></svg><b>5</b></i><span>${esc(msg)}</span><button>Undo</button>`; const gone = pushToast(t, 5000); let n = 5; const tk = setInterval(() => { const b = t.querySelector(".cring b"); if (--n < 1 || !b || !t.isConnected) return clearInterval(tk); b.textContent = n; }, 1000); t.querySelector("button").onclick = () => { gone(); undo(); };
}
