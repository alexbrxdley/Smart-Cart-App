// Coupons & sales for every market: real sale prices we can read (ALDI's shelf, Kroger's live promos), the coupons you add
// (snap a paper coupon or type a digital one), and manufacturer coupons good anywhere. Each is checked against your diet and goal,
// your list and your plan. Clipped coupons come off your list total and your checkout.
import { S, save, $, $$, esc, money, toast, sheet, STORES, storeById, productById, CATALOG, BRANDS, myStores, recipeFits, RECIPES, planList, today, KROGER_FAMILY, deals, daysLeft, ALDI_AT, fmtDate, refreshKroger, aldiUntil } from "../core.js";
import { icon } from "../icons.js";
import { pic, storeBadge } from "../art.js";
import { aldi, fromAldi, openFood, fromItem } from "../food.js";
import { ocr, guess } from "../receipt.js";

export const HOW = {
  aldi: "ALDI doesn't use coupons. It keeps everyday prices low and runs weekly price drops and ALDI Finds. The sales below are read from aldi.us.",
  walmart: "Walmart has no store coupons. It uses Rollbacks and accepts manufacturer coupons.",
  kroger: "Kroger's digital coupons load to your Shopper's Card in the Kroger app or website. Live sale prices show here when your data server is on.",
  smiths: "Smith's (a Kroger store) has digital coupons on your Rewards card in its app.", fredmeyer: "Fred Meyer (a Kroger store) has digital coupons on your Rewards card in its app.",
  harristeeter: "Harris Teeter's e-VIC digital coupons load to your VIC card in its app.",
  target: "Target Circle deals in the Target app come off at checkout. Target also accepts manufacturer coupons.",
  costco: "Costco members get a monthly savings book. Savings come off automatically at the register.", sams: "Sam's Club Instant Savings come off automatically for members.",
  publix: "Publix has digital coupons in its app, weekly BOGO deals, and store coupons in its weekly ad.",
  safeway: "Safeway's for U digital coupons load to your account in its app.", albertsons: "Albertsons' for U digital coupons load to your account in its app.", jewelosco: "Jewel-Osco's for U digital coupons load to your account in its app.",
  wholefoods: "Whole Foods has weekly sales, plus extra deals for Amazon Prime members.", traderjoes: "Trader Joe's doesn't run coupons or sales. It keeps everyday prices.",
  heb: "H-E-B has digital coupons in its app and coupons in its weekly ad.", foodlion: "Food Lion's MVP card carries digital coupons from its app.", meijer: "Meijer's mPerks app has digital coupons and rewards.",
  wegmans: "Wegmans loads digital coupons to your Shoppers Club card in its app.", bjs: "BJ's lets you clip digital coupons to your membership in its app.", lidl: "Lidl's coupons are in the Lidl Plus app and get scanned at checkout.",
  shoprite: "ShopRite's digital coupons load to your Price Plus club card.", giant: "Giant loads digital coupons to your card in its app.", sprouts: "Sprouts has digital coupons in its app plus a weekly ad.",
  hyvee: "Hy-Vee has digital deals in its app.", hannaford: "Hannaford has digital coupons on your rewards account.", gianteagle: "Giant Eagle's myPerks app has digital coupons.",
  stopandshop: "Stop & Shop loads digital coupons to your card in its app.", schnucks: "Schnucks Rewards has digital offers in its app.", foodcity: "Food City's ValuCard has digital coupons in its app."
};
const howText = (id) => (HOW[id] || `${sById(id).name}'s weekly ad is below when it has one near you. Check its app for digital coupons.`) + " Add any coupon you find and we'll check it against your goals.";

// ---------------------------------------------------------------- how a food fits your goal
export function goalFit(p) {
  if (!p || !p.lab) return null; const L = p.lab, k = L.kcal || 0, g = S.answers.members[0].goal, p100k = k > 5 ? (L.pro || 0) / k * 100 : 0, f100k = k > 5 ? (L.fib || 0) / k * 100 : 0, sug = k > 5 ? (L.sug || 0) / k * 100 : 0;
  const produce = p.cat === "Produce";
  if (g === "lose") { if (p100k >= 8) return { ok: true, why: `${p100k.toFixed(0)} g protein per 100 kcal` }; if (produce || (k < 120 && sug < 8)) return { ok: true, why: `only ${Math.round(k)} kcal per 100 g` }; if (k > 350 && p100k < 4) return { ok: false, why: `${Math.round(k)} kcal per 100 g` }; return null; }
  if (g === "gain") { if (L.pro >= 15 || p100k >= 8) return { ok: true, why: `${(L.pro || 0).toFixed(0)} g protein per 100 g` }; if (k > 300 && sug < 15) return { ok: true, why: "calorie-dense fuel" }; return null; }
  if (g === "health" || g === "maintain") { if (produce || f100k >= 3) return { ok: true, why: produce ? "produce" : `${f100k.toFixed(1)} g fiber per 100 kcal` }; if (sug > 15) return { ok: false, why: `${sug.toFixed(0)} g sugar per 100 kcal` }; if (p100k >= 8) return { ok: true, why: "lean protein" }; return null; }
  return null;
}
function dietFit(p) { if (!p) return { ok: true }; const r = recipeFits({ ing: [[p.id, 100]], tools: [], meals: [], serves: 1 }); return { ok: r.ok, why: r.why.join(", ") }; }

// ---------------------------------------------------------------- coupon math (used for list totals and checkout)
export function couponText(c) { return c.kind === "pct" ? `${c.value}% off` : c.kind === "bogo" ? `Buy ${c.buy || 1}, get ${c.get || 1} free` : c.kind === "price" ? `${money(c.value)} each` : `${money(c.value)} off${c.min > 1 ? ` ${c.min}` : ""}`; }
export function couponSave(c, qty, each) {
  if (!each || qty < (c.min || 1)) return 0;
  if (c.kind === "pct") return each * qty * c.value / 100;
  if (c.kind === "bogo") { const n = (c.buy || 1) + (c.get || 1); return Math.floor(qty / n) * (c.get || 1) * each; }
  if (c.kind === "price") return Math.max(0, each - c.value) * qty;
  return Math.min(c.value, each * qty);
}
export const liveCoupons = (store) => (S.coupons || []).filter((c) => c.clipped && (c.store === store || c.store === "any") && (!c.exp || c.exp >= today()));

// stores near you that publish an ad on Flipp but aren't in the app's store list
let FL = null;   // today's Flipp flyers (cached by flipp.js)
const dyn = (id) => { const f = FL && FL.flyers.find((x) => "f:" + x.mid === id); return f ? { id, name: f.merchant, color: "#17261D", logo: f.logo } : null; };
const sById = (id) => storeById(id) || dyn(id) || { id, name: "Store", color: "#17261D" };
const storeOf2 = (m) => { const f = FL && FL.flyers.find((x) => x.merchant === m); return f ? f.store || "f:" + f.mid : null; };
const flyersFor = (id) => FL ? FL.flyers.filter((f) => (f.store === id || "f:" + f.mid === id) && Date.parse(f.to) >= Date.now()) : [];
const badge = (x, n) => x.logo || (x.flippLogo) ? `<span class="sbadge img" style="width:${n}px;height:${n}px"><img src="${esc(x.logo || x.flippLogo)}" alt="" loading="lazy" onerror="this.remove()"></span>` : storeBadge(x, n, S.logo);
// how current this store's deals are, said plainly
function fresh(id) {
  const ad = flyersFor(id), cur = ad.filter((f) => Date.parse(f.from) <= Date.now() + 36e5), next = ad.filter((f) => Date.parse(f.from) > Date.now() + 36e5);
  const adLine = cur.length ? `<p class="fresh ok">${icon("shield-check", 14)} This week's ad: ${cur.map((f) => `${esc(f.name || "Weekly ad")}, ${fmtDate(f.from.slice(0, 10))} – ${fmtDate(f.to.slice(0, 10))}`).join("; ")}. From the store's circular on Flipp.${next.length ? ` Next ad starts ${fmtDate(next[0].from.slice(0, 10))}.` : ""}</p>` : "";
  if (id === "aldi") return adLine + (today() <= aldiUntil() ? `<p class="fresh ok">${icon("shield-check", 14)} ALDI prices checked ${fmtDate(ALDI_AT)} on aldi.us, good through ${fmtDate(aldiUntil())} (ALDI's week runs Wednesday to Tuesday).</p>`
    : `<p class="fresh old">${icon("triangle-alert", 14)} ALDI's sale prices from ${fmtDate(ALDI_AT)} have ended, so they're hidden. They come back when the app's ALDI prices are refreshed.</p>`);
  if (KROGER_FAMILY.includes(id)) return adLine + (S.server ? `<p class="fresh ok">${icon("shield-check", 14)} Live sale prices from Kroger's API, refreshed when you open this (older than a day are hidden). <button class="link" id="krf">Refresh now</button></p>` : `<p class="fresh">Turn on the data server (Account) for live Kroger sale prices.</p>`);
  if (adLine) return adLine;
  return `<p class="fresh">${icon("info", 14)} ${FL && FL.err ? "Couldn't reach this week's ads right now. Check your connection" : FL ? "No weekly ad from this store near " + esc(S.answers.zip || "you") + " this week" : S.answers.zip ? "Loading this week's ads…" : "Add your ZIP code (Shop → Stores) to see this week's ads"}. Coupons you add show here and disappear on their end date.</p>`;
}
// ---------------------------------------------------------------- the coupons tab
export function coupons(box, redraw) {
  S.coupons = S.coupons || []; S.cpnView = S.cpnView || { store: myStores()[0] || "aldi", f: "all" }; const V = S.cpnView;
  if (!FL && S.answers.zip) import("../flipp.js").then((F) => F.flyers()).then((c) => { FL = c; redraw(); }).catch((e) => { FL = { flyers: [], coupons: [], err: e.message }; });
  // your stores first, then every store near you with an ad this week, then the rest
  const near = FL ? [...new Set(FL.flyers.filter((f) => Date.parse(f.to) >= Date.now()).map((f) => f.store || "f:" + f.mid))] : [];
  const order = [...new Set(myStores().concat(near, ["aldi"], STORES.map((s) => s.id)))].map(sById).filter((x) => x.id !== "local");
  const s = sById(V.store);
  box.innerHTML = `<div class="mkts">${order.map((x) => `<button class="mkt${V.store === x.id ? " on" : ""}${near.includes(x.id) ? " ad" : ""}" data-s="${x.id}">${badge(x, 26)}<span>${esc(x.name)}</span>${near.includes(x.id) ? `<i class="addot" title="Weekly ad this week"></i>` : ""}</button>`).join("")}</div>
    <section class="card cpn-how"><div class="row-i">${badge(s, 36)}<b>${esc(s.name)}</b></div><p class="small">${esc(howText(s.id))}</p>${s.domain ? `<a class="small link" href="https://www.${s.domain}" target="_blank" rel="noopener">Open ${esc(s.name)}'s website ${icon("arrow-right", 14)}</a>` : ""}</section>
    <div id="ld"></div>
    ${fresh(s.id)}
    <div class="filters">${[["all", "All"], ["ad", "Weekly ad"], ["goal", "Fits my goals"], ["list", "On my list"], ["clip", "Clipped"], ["soon", "Ending soon"]].map(([k, l]) => `<button class="fchip${V.f === k ? " on" : ""}" data-f="${k}">${l}</button>`).join("")}</div>
    <input class="search" id="cq" placeholder="Search this store's deals" value="${esc(V.q || "")}">
    <button class="btn ghost" id="addc">${icon("plus", 18)} Add a coupon</button>
    <div id="cl"><p class="muted center">Loading…</p></div>`;
  $$("[data-s]", box).forEach((b) => b.onclick = () => { V.store = b.dataset.s; save(); redraw(); });
  $$("[data-f]", box).forEach((b) => b.onclick = () => { V.f = b.dataset.f; save(); redraw(); });
  $("#addc", box).onclick = () => addCoupon(V.store, redraw);
  let qt; $("#cq", box).oninput = (e) => { clearTimeout(qt); qt = setTimeout(() => { V.q = e.target.value; save(); show(); }, 250); };
  listDeals($("#ld", box), redraw, V.store);   // (only the market you picked)
  const krf = $("#krf", box); if (krf) krf.onclick = async () => { krf.textContent = "Checking…"; try { await refreshKroger(CATALOG); } catch (e) {} redraw(); };
  let items = null; const show = () => { if (!items) return;
    const onList = new Set(S.list.map((x) => x.id)), plan = new Set(planList().map((x) => x.id)), bought = new Set(S.spent.flatMap((t) => (t.items || []).map((i) => i.id)));
    for (const x of items) { x.goal = goalFit(x.p); x.diet = dietFit(x.p); x.list = x.p && onList.has(x.p.id); x.plan = x.p && plan.has(x.p.id); x.bought = x.p && bought.has(x.p.id); }
    let r = items.filter((x) => x.food !== "maybe" || V.f === "ad");
    if (V.q) { const q = V.q.toLowerCase(); r = r.filter((x) => (x.name + " " + x.deal).toLowerCase().includes(q)); }
    if (V.f === "ad") r = r.filter((x) => x.key && x.key.startsWith("f:"));
    if (V.f === "goal") r = r.filter((x) => x.goal && x.goal.ok && x.diet.ok); if (V.f === "list") r = r.filter((x) => x.list || x.plan); if (V.f === "clip") r = r.filter((x) => x.c && x.c.clipped); if (V.f === "soon") r = r.filter((x) => x.exp && daysLeft(x.exp) <= 7);
    r.sort((a, b) => (b.list || b.plan) - (a.list || a.plan) || ((b.goal && b.goal.ok && b.diet.ok) - (a.goal && a.goal.ok && a.diet.ok)) || (b.save || 0) - (a.save || 0));
    const fits = items.filter((x) => x.goal && x.goal.ok && x.diet.ok).length, total = items.reduce((t, x) => t + (x.save || 0), 0);
    $("#cl", box).innerHTML = `<div class="stat-grid three"><div><b>${items.length}</b><span>deals & coupons</span></div><div><b>${fits}</b><span>fit your goals</span></div><div><b>${money(total)}</b><span>in savings</span></div></div>`
      + (r.length ? r.map((x, i) => card(x, i)).join("") : `<div class="empty-state">${icon("tag", 36)}<p>${items.length ? "Nothing matches this filter." : `No sales or coupons on file for ${esc(s.name)} yet. Add one you find in its app, weekly ad or a mailer.`}</p></div>`);
    $$("[data-o]", box).forEach((b) => b.onclick = () => { const x = r[+b.dataset.o]; if (x.open) openFood(x.open(), { after: redraw }); });
    $$("[data-clip]", box).forEach((b) => b.onclick = () => { const x = r[+b.dataset.clip]; if (x.c) { x.c.clipped = !x.c.clipped; save(); toast(x.c.clipped ? "Clipped: it comes off your list total" : "Unclipped"); } else if (x.p && !S.list.find((l) => l.id === x.p.id)) { S.list.push({ id: x.p.id, qty: 1, deal: x.key ? { store: x.store, price: x.price, to: x.exp, name: x.name } : undefined }); save(); toast("Added to your list"); }
      else if (!x.p && x.key && x.price != null) { const id = "fl:" + x.key.slice(2); if (!S.list.find((l) => l.id === id)) { S.list.push({ id, name: x.name, qty: 1, p: { id, name: x.name, img: x.img, cat: "Other", tags: [] }, deal: { store: x.store, price: x.price, to: x.exp, name: x.name } }); save(); toast("Added to your list"); } } redraw(); });
    $$("[data-del]", box).forEach((b) => b.onclick = () => { S.coupons = S.coupons.filter((c) => c.id !== b.dataset.del); save(); redraw(); });
    $$("[data-gone]", box).forEach((b) => b.onclick = (e) => { e.stopPropagation(); S.hiddenDeals = (S.hiddenDeals || []).concat([b.dataset.gone]); save(); toast("Thanks. It's gone from your list"); redraw(); });
  };
  gather(V.store).then((it) => { items = it; show(); });
}
function card(x, i) {
  const s = x.store === "any" ? { name: "Any store", color: "#17261D" } : sById(x.store);
  const tags = [x.list ? `<i class="pill good">on your list</i>` : "", x.plan && !x.list ? `<i class="pill good">in your plan</i>` : "", x.bought ? `<i class="pill">you buy this</i>` : "",
    x.diet && !x.diet.ok ? `<i class="pill bad">${esc(x.diet.why || "not for your diet")}</i>` : x.goal ? `<i class="pill ${x.goal.ok ? "gfit" : "bad"}">${x.goal.ok ? icon("target", 11) + " fits your goal: " : "goal: "}${esc(x.goal.why)}</i>` : ""].join("");
  return `<div class="cpn${x.c && x.c.clipped ? " clipped" : ""}"><button class="cpn-l" data-o="${i}">${pic(x.img ? { img: x.img } : x.p ? (x.p.img ? x.p : { id: x.p.art || x.p.id, cat: x.p.cat }) : { name: x.name }, "sm")}</button>
    <div class="cpn-m" data-o="${i}"><span class="cpn-deal">${esc(x.deal)}</span><b>${esc(x.name)}</b><small>${x.store === "any" ? "Manufacturer coupon · any store" : esc(s.name)}${x.size ? " · " + esc(x.size) : ""}${x.exp ? ` · ends ${new Date(x.exp + "T12:00").toLocaleDateString(undefined, { month: "short", day: "numeric" })}` : ""}${x.src ? " · " + esc(x.src) : ""}${x.checked ? ", checked " + fmtDate(x.checked) : ""}</small><span class="cpn-tags">${tags}</span>${x.key ? `<button class="link tiny" data-gone="${esc(x.key)}">Not right at the store?</button>` : ""}</div>
    <div class="cpn-r">${x.price != null ? `<b>${money(x.price)}</b>${x.was ? `<s>${money(x.was)}</s>` : ""}` : x.save ? `<b>−${money(x.save)}</b>` : ""}
      ${x.c || x.p || x.price != null ? `<button class="clip${x.c && x.c.clipped ? " on" : ""}" data-clip="${i}">${x.c ? (x.c.clipped ? icon("check", 14) + " Clipped" : "Clip") : x.list ? "On list" : "Add"}</button>` : ""}${x.c ? `<button class="x sm" data-del="${x.c.id}" aria-label="Delete">${icon("trash-2", 14)}</button>` : ""}</div></div>`;
}
// every sale and coupon we know for a store (only ones that are still current)
async function gather(store) {
  const out = [];
  const hidden = new Set(S.hiddenDeals || []);
  if (store === "aldi" && today() <= aldiUntil()) { try { const A = await aldi(); for (const x of A.items) { if (!x[4] || x[4] <= x[3] || hidden.has("a:" + x[0])) continue; const f = fromAldi(x, A), p = x[7] ? productById(x[7]) : null;
    out.push({ store, name: x[1], size: x[5] ? "per package" : x[2], price: x[3], was: x[4], save: x[4] - x[3], deal: `${Math.round((1 - x[3] / x[4]) * 100)}% off`, p: p ? Object.assign({}, p, { art: p.id }) : null, open: () => f, src: "aldi.us", checked: ALDI_AT, exp: aldiUntil(), key: "a:" + x[0] }); } } catch (e) {} }
  if (KROGER_FAMILY.includes(store)) for (const d of deals().filter((d) => d.store === store && d.at && Date.now() - Date.parse(d.at) < 24 * 3600e3 && !hidden.has("k:" + d.name))) out.push({ store, key: "k:" + d.name, checked: d.at, name: d.name, size: d.size, price: d.price, was: d.reg, save: d.reg - d.price, deal: `${Math.round((1 - d.price / d.reg) * 100)}% off`, p: d.p, open: () => fromItem(d.p), src: "Kroger live" });
  // this week's printed ad (Flipp): every item with its real price and dates
  for (const f of flyersFor(store).filter((f) => Date.parse(f.from) <= Date.now() + 36e5)) { try { const F = await import("../flipp.js");
    for (const it of await F.flyerItems(f)) { if (hidden.has("f:" + it.id) || !F.isLive(it)) continue; const p = it.cid ? productById(it.cid) : null;
      out.push({ store, name: it.name, price: it.price, deal: "Weekly ad", exp: (it.to || f.to).slice(0, 10), p, img: it.img, src: "weekly ad", checked: FL.day, key: "f:" + it.id, food: it.food, open: p ? () => fromItem(p) : null }); } } catch (e) { console.warn("flipp", e); } }
  // digital coupons attached to this store's ad
  if (FL) for (const k of FL.coupons.filter((k) => k.at.some((m) => (storeOf2(m)) === store) && Date.parse(k.to) >= Date.now())) out.push({ store, name: k.brand, deal: k.text, save: k.off || null, exp: k.to.slice(0, 10), img: k.img, src: k.how === "savetocard" ? "digital coupon, load it to your store card" : "coupon", key: "fc:" + k.id });
  // your own coupons: expired ones leave the list on their own
  S.coupons = S.coupons.filter((c) => !c.exp || c.exp >= today() || (c.expiredAt = c.expiredAt || today(), daysLeft(c.exp) > -30)); 
  const noCoupons = ["aldi", "traderjoes"].includes(store);   // (they take no coupons at all, not even manufacturer ones)
  for (const c of S.coupons.filter((c) => (c.store === store || (c.store === "any" && !noCoupons)) && (!c.exp || c.exp >= today()))) { const p = c.item ? productById(c.item) : null;
    out.push({ store: c.store, name: p ? (p.brand ? p.brand + " " : "") + p.name : c.text || "Coupon", deal: couponText(c), save: c.kind === "off" ? c.value : null, exp: c.exp, p, c, src: c.src === "photo" ? "from your photo" : "added by you", open: p ? () => fromItem(p) : null }); }
  return out;
}

// ---------------------------------------------------------------- add a coupon: photo or typed
function addCoupon(store, redraw) {
  const opts = CATALOG.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("") + `<optgroup label="Brands">${BRANDS.map((b) => `<option value="${b.id}">${esc(b.brand + " " + b.name)}</option>`).join("")}</optgroup>`;
  sheet(`<h2>Add a coupon</h2><label class="btn ghost file">${icon("camera", 18)} Snap a paper coupon<input type="file" id="cf" accept="image/*" capture="environment" hidden></label><p class="small muted" id="cst"></p>
    <label>Where<select id="cs"><option value="any">Any store (manufacturer coupon)</option>${STORES.map((s) => `<option value="${s.id}"${s.id === store ? " selected" : ""}>${esc(s.name)}</option>`).join("")}</select></label>
    <label>For<select id="ci"><option value="">Something not in the list…</option>${opts}</select></label><label id="ctl" hidden>Item name<input id="ct" placeholder="e.g. Any Chobani yogurt"></label>
    <label>Deal<div class="seg sm" id="ck">${[["off", "$ off"], ["pct", "% off"], ["bogo", "Buy X get Y"], ["price", "Set price"]].map(([k, l], i) => `<button data-k="${k}" class="${i ? "" : "on"}">${l}</button>`).join("")}</div></label>
    <div class="grid2"><label id="cvl">Amount ($)<input id="cv" type="number" step="0.01" inputmode="decimal" value="1.00"></label><label>When you buy<input id="cm" type="number" min="1" value="1"></label></div>
    <div class="grid2" id="cbg" hidden><label>Buy<input id="cb" type="number" min="1" value="1"></label><label>Get free<input id="cg" type="number" min="1" value="1"></label></div>
    <label>Expires<input id="ce" type="date"></label><button class="btn big" id="csave">Save coupon</button>`, (sh, close) => {
    let kind = "off";
    const setKind = (k) => { kind = k; $$("#ck button", sh).forEach((b) => b.classList.toggle("on", b.dataset.k === k)); $("#cbg", sh).hidden = k !== "bogo"; $("#cvl", sh).hidden = k === "bogo"; $("#cvl", sh).firstChild.textContent = k === "pct" ? "Percent off" : k === "price" ? "Price each ($)" : "Amount ($)"; };
    $$("#ck button", sh).forEach((b) => b.onclick = () => setKind(b.dataset.k));
    $("#ci", sh).onchange = (e) => { $("#ctl", sh).hidden = !!e.target.value; };
    $("#cf", sh).onchange = async (e) => { const f = e.target.files[0]; if (!f) return; const st = $("#cst", sh); st.textContent = "Reading the coupon…";
      try { const t = await ocr(f, (p) => st.textContent = `Reading the coupon… ${Math.round(p * 100)}%`), P = parseCoupon(t);
        if (P.kind) setKind(P.kind); if (P.value != null) $("#cv", sh).value = P.value; if (P.min) $("#cm", sh).value = P.min; if (P.buy) { $("#cb", sh).value = P.buy; $("#cg", sh).value = P.get; } if (P.exp) $("#ce", sh).value = P.exp;
        if (P.item) $("#ci", sh).value = P.item; else { $("#ctl", sh).hidden = false; $("#ct", sh).value = P.text || ""; }
        st.textContent = P.kind ? "Filled in from your photo. Check it, then save." : "Couldn't read the deal. Fill it in below."; sh.dataset.photo = "1"; } catch (err) { st.textContent = "Couldn't read that photo."; } };
    $("#csave", sh).onclick = () => { const item = $("#ci", sh).value, text = $("#ct", sh).value.trim(); if (!item && !text) return toast("Pick the item or type its name");
      if (!$("#ce", sh).value) return toast("Add the end date printed on the coupon, so it never shows after it ends");
      if ($("#ce", sh).value < today()) return toast("That coupon has already ended");
      const c = { id: "c" + Date.now(), store: $("#cs", sh).value, item: item || null, text, kind, value: +$("#cv", sh).value || 0, min: +$("#cm", sh).value || 1, buy: +$("#cb", sh).value || 1, get: +$("#cg", sh).value || 1, exp: $("#ce", sh).value || null, clipped: true, src: sh.dataset.photo ? "photo" : "manual", added: today() };
      S.coupons.push(c); save(); toast("Coupon saved and clipped"); close(); redraw(); };
  });
}
// "SAVE $1.00 ON ANY TWO (2) CHOBANI…", "BUY 2 GET 1 FREE", "25% OFF", "EXPIRES 01/31/2027"
export function parseCoupon(t) {
  const s = t.replace(/\s+/g, " "), u = s.toUpperCase(), o = { text: "" };
  let m = u.match(/BUY\s*(\d+)\s*(?:,\s*)?GET\s*(\d+)\s*FREE/) || (u.includes("BOGO") ? [0, 1, 1] : null); if (m) { o.kind = "bogo"; o.buy = +m[1]; o.get = +m[2]; }
  if (!o.kind) { m = u.match(/(\d{1,2})\s*%\s*OFF/); if (m) { o.kind = "pct"; o.value = +m[1]; } }
  if (!o.kind) { m = u.match(/(?:SAVE|\$)\s*\$?\s*(\d+(?:[.,]\d{2})?)\s*(?:OFF)?/) || u.match(/(\d{2,3})\s*¢/); if (m) { o.kind = "off"; o.value = m[0].includes("¢") ? +m[1] / 100 : +m[1].replace(",", "."); } }
  m = u.match(/(?:ANY|ON)\s+(TWO|THREE|FOUR|\d)\b/); if (m) o.min = { TWO: 2, THREE: 3, FOUR: 4 }[m[1]] || +m[1] || 1;
  m = u.match(/(?:EXP(?:IRES)?\.?|VALID THRU|GOOD THRU|USE BY)\s*:?\s*(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/); if (m) { const y = m[3].length === 2 ? "20" + m[3] : m[3]; o.exp = `${y}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`; }
  const lines = s.split(/[.!]/).map((x) => x.trim()).filter((x) => x.length > 3); let best = null;
  for (const l of lines) { const g = guess(l); if (g) { best = g; break; } } o.item = best; o.text = lines.find((l) => /[a-z]{4}/i.test(l) && !/save|off|expire|coupon|retailer|limit/i.test(l)) || "";
  return o;
}

// ---------------------------------------------------------------- your list, on sale this week anywhere near you (Flipp search)
const STOPW = /^(fresh|large|whole|plain|nonfat|unsweetened|can|dry|frozen|ground|sliced|shredded|baby|white|yellow|green|old|fashioned|chocolate|firm|granulated|microwave|sweet|russet|canned|all|purpose)$/i;
function keyWords(name) { return name.toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z ]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !STOPW.test(w)); }
async function listDeals(el, redraw, store) {
  if (!el || !S.answers.zip) return; const items = S.list.filter((x) => !x.got && !x.fam).slice(0, 16); if (!items.length) return;
  const sn = sById(store).name;
  el.innerHTML = `<section class="card ld"><div class="card-h"><b>${icon("tag", 16)} Your list on sale at ${esc(sn)}</b><span class="small muted" id="ldn">checking ${items.length} items…</span></div><div id="ldr"></div></section>`;
  const F = await import("../flipp.js"), mine = new Set(myStores()), rows = [];
  const one = async (it) => { const p = productById(it.id), name = (p ? p.name : it.name || "").replace(/\(.*?\)/g, "").trim(); if (!name) return;
    const kw = keyWords(name); if (!kw.length) return; let r = [];
    try { r = await F.searchDeals(kw.slice(0, 2).join(" ")); } catch (e) { return; }
    r = r.filter((d) => d.store === store || storeOf2(d.merchant) === store).filter((d) => kw.every((w) => d.name.toLowerCase().includes(w.replace(/s$/, ""))) && d.price > 0).sort((a, b) => (mine.has(b.store) - mine.has(a.store)) || (b.was ? (b.was - b.price) / b.was : 0) - (a.was ? (a.was - a.price) / a.was : 0) || a.price - b.price);
    if (r.length) rows.push({ it, name: p ? p.name : it.name, d: r[0], n: new Set(r.map((x) => x.merchant)).size }); };
  for (let i = 0; i < items.length; i += 4) { await Promise.all(items.slice(i, i + 4).map(one)); if (!document.body.contains(el)) return; }
  const n = $("#ldn", el); if (n) n.textContent = rows.length ? `${rows.length} of ${items.length} on sale` : "none this week";
  $("#ldr", el).innerHTML = rows.length ? rows.map(({ name, d, n }) => `<div class="ldrow">${d.img ? `<span class="pic xs photo"><img src="${esc(d.img)}" alt="" loading="lazy" onerror="this.remove()"></span>` : ""}<span class="grow"><b>${esc(name)}</b><em>${esc(d.merchant)}${mine.has(d.store) ? " ★" : ""} · ${esc(d.name.slice(0, 60))}${d.story ? " · " + esc(d.story) : ""} · ends ${fmtDate(d.to.slice(0, 10))}${n > 1 ? ` · ${n - 1} more store${n > 2 ? "s" : ""}` : ""}</em></span><span class="ldp"><b>${esc(d.pre)}${money(d.price)}</b>${d.unit ? `<small>${esc(d.unit)}</small>` : ""}${d.was ? `<s>${money(d.was)}</s>` : ""}</span></div>`).join("")
    : `<p class="small muted">Nothing on your list is in ${esc(sn)}'s ad near ${esc(S.answers.zip)} this week.</p>`;
}
