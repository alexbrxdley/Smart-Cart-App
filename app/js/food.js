// Every food in one place: search across the grocery catalog, brand-name products, the ALDI shelf, all 7,793 USDA foods
// and Open Food Facts (live, 3M+ products), then one food page with its real Nutrition Facts label and real prices.
import { S, save, $, $$, esc, toast, sheet, money, CATALOG, BRANDS, productById, priceInfo, myStores, storeById, srcLabel, logFood, fmtDate, ALDI_AT, RECIPES, recipeInfo, logRecipe, mealNow, today } from "./core.js";
import { icon } from "./icons.js";
import { nutritionLabel, fromOFF } from "./label.js";
import { portionPicker, alcoholPanel, kindOf, alcoholInfo } from "./portion.js";
import { pic, recipePic, storeBadge } from "./art.js";

const LK = ["kcal", "fat", "sat", "trans", "chol", "na", "carb", "fib", "sug", "add", "pro", "vd", "ca", "fe", "k"];
let USDA = null, ALDI = null;
export async function usda() { if (!USDA) { const d = await fetch("data/usda-sr.json").then((r) => r.json()); USDA = d; USDA.rows = d.foods.map((f) => ({ f, low: f[1].toLowerCase() })); } return USDA; }
export async function aldi() { if (!ALDI) ALDI = await fetch("data/aldi.json").then((r) => r.json()); return ALDI; }
export const labFromArr = (a) => Object.fromEntries(LK.map((k, i) => [k, a[i]]));
const ALG = { peanuts: "peanuts", nuts: "treenuts", milk: "dairy", eggs: "eggs", gluten: "gluten", soybeans: "soy", crustaceans: "shellfish", molluscs: "shellfish", fish: "fish", "sesame-seeds": "sesame" };
export const offAllergens = (tags) => [...new Set((tags || []).map((t) => ALG[t.replace(/^en:/, "")]).filter(Boolean))];
const words = (q) => q.toLowerCase().split(/[^a-z0-9%']+/).filter(Boolean);
const hit = (name, ws) => { const n = name.toLowerCase(); return ws.every((w) => n.includes(w)); };

// USDA's labels have no allergen list, so the ingredients are read for them
const ALLERGEN = [[/\b(milk|whey|casein\w*|cheese|cream|yogurt|lactose|ghee)\b|(?<!peanut |almond |cashew |cocoa |shea |nut )\bbutter\b/i, "dairy"], [/\beggs?\b|albumen/i, "eggs"], [/wheat|barley|\brye\b|\bmalt|semolina|spelt|farro/i, "gluten"], [/\bsoy/i, "soy"], [/peanut/i, "peanuts"], [/almond|cashew|walnut|pecan|pistachio|hazelnut|macadamia|brazil nut|pine nut|tree nut/i, "treenuts"], [/sesame|tahini/i, "sesame"], [/shrimp|crab|lobster|clam|oyster|scallop|mussel|shellfish|squid/i, "shellfish"], [/\bfish\b|salmon|tuna|anchov|\bcod\b|tilapia|pollock|sardine/i, "fish"]];
export const allergensIn = (t) => ALLERGEN.filter(([r]) => r.test(t || "")).map((x) => x[1]);

// ---------------------------------------------------------------- search
export async function searchAll(q, onPart) {
  const ws = words(q); if (!ws.length) return;
  const mine = CATALOG.filter((p) => hit(p.name + " " + p.cat, ws)).concat(BRANDS.filter((b) => hit(b.brand + " " + b.name, ws))).slice(0, 12);
  onPart("mine", mine.map(fromItem));
  aldi().then((A) => onPart("aldi", A.items.filter((x) => hit(x[1], ws)).slice(0, 12).map((x) => fromAldi(x, A)))).catch(() => onPart("aldi", []));
  usda().then((U) => { const r = U.rows.filter((x) => ws.every((w) => x.low.includes(w))).sort((a, b) => a.low.length - b.low.length).slice(0, 12).map((x) => fromUSDA(x.f, U)); onPart("usda", r); }).catch(() => onPart("usda", []));
  offSearch(q).then((r) => onPart("off", r)).catch(() => onPart("off", null));
}
export async function offSearch(q, n = 12) {
  const r = await fetch("https://search.openfoodfacts.org/search?q=" + encodeURIComponent(q + ' countries:"en:united-states"') + "&page_size=" + n + "&sort_by=-unique_scans_n&fields=code,product_name,brands,image_front_small_url,nutriscore_grade,unique_scans_n").then((x) => x.json());
  return (r.hits || []).filter((h) => h.product_name).map((h) => ({ kind: "offhit", code: h.code, name: h.product_name, brand: [].concat(h.brands || [])[0] || "", img: h.image_front_small_url, ns: h.nutriscore_grade }));
}
// (inside the phone apps, a request the app's web view can't make is made by the phone itself)
export async function getJSON(url, signal) {
  try { const r = await fetch(url, { signal }); if (r.ok || r.status === 404) return { status: r.status, j: await r.json() }; throw new Error("status " + r.status); }
  catch (e) {
    const C = window.Capacitor, H = C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.CapacitorHttp; if (!H) throw e;
    const r = await H.get({ url, connectTimeout: 7000, readTimeout: 7000, headers: { Accept: "application/json" } }); if (r.status >= 500 || r.status === 429) throw e; return { status: r.status, j: typeof r.data === "string" ? JSON.parse(r.data) : r.data };
  }
}
export async function offProduct(code) {
  const F = "code,product_name,brands,quantity,product_quantity,product_quantity_unit,serving_size,serving_quantity,nutriments,allergens_tags,nutriscore_grade,nova_group,image_front_small_url,ingredients_text_en,ingredients_text,labels_tags,additives_tags,categories_tags,nutrition_data_per";
  // two addresses for the same data, and never more than 7 seconds each: a slow or busy one doesn't leave you waiting
  // (their search runs on other computers: asked a second later, and when the main one is slow it has the label at once)
  let won = false; const main = offMain(code, F).then((p) => { won = true; return p; });
  const fast = new Promise((r) => setTimeout(r, 900)).then(() => won ? null : offQuick(code, F)).catch(() => null);
  return Promise.race([main.catch(() => fast.then((p) => { if (p) return p; throw new Error("off"); })), fast.then((p) => p || main)]);
}
async function offQuick(code, F) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 7000);
  try { const n = code.replace(/^0+/, ""), x = await getJSON("https://search.openfoodfacts.org/search?q=code%3A" + n.padStart(n.length <= 8 ? 8 : 13, "0") + "&page_size=1&fields=" + F, c.signal), p = ((x.j && x.j.hits) || [])[0]; if (!p || String(p.code).replace(/^0+/, "") !== n || !p.product_name) return null;
    p.brands = [].concat(p.brands || []).map((b) => String(b).replace(/^[a-z]{2}:/, "").replace(/(^|[\s-])([a-z])/g, (m, a, b2) => a + b2.toUpperCase())).join(",");
    const f = fromOFFProduct(p); if (!p.allergens_tags) { f.allergens = allergensIn(f.ingredients); f.noAllergenInfo = !f.ingredients; } return f;
  } finally { clearTimeout(t); }
}
async function offMain(code, F) {
  let err = null;
  for (const host of ["world", "us"]) { const c = new AbortController(), t = setTimeout(() => c.abort(), 7000);
    try { const x = await getJSON("https://" + host + ".openfoodfacts.org/api/v2/product/" + encodeURIComponent(code) + ".json?fields=" + F, c.signal), r = x.j; clearTimeout(t); if (r && r.status === 1) return fromOFFProduct(r.product); if (r && r.status === 0) return null; err = new Error("status " + x.status); }
    catch (e) { clearTimeout(t); err = e; } }
  throw err;
}

// ---------------------------------------------------------------- one shape for every source
export function fromItem(p) {
  if (p.id.startsWith("b:")) return { kind: "brand", id: p.id, name: p.name, brand: p.brand, img: p.img, lab: p.lab, servingG: p.servingG, servingText: p.serving, size: p.qty, pkgG: p.pkgG, servings: p.pkgG && p.servingG ? p.pkgG / p.servingG : null, ingredients: p.ingredients, allergens: p.allergens, ns: p.ns, nova: p.nova, code: p.code, src: "Label: Open Food Facts, product " + p.code, item: p };
  return { kind: "item", id: p.id, name: p.name, art: p.id, lab: p.lab, portions: p.portions, servingG: (p.portions && p.portions[0] && p.portions[0][1]) || 100, servingText: p.portions && p.portions[0] ? p.portions[0][0] : "100 g", allergens: p.allergens, src: "Nutrition: USDA FoodData Central #" + p.fdc + " (" + p.fdcName + ")", fdc: p.fdc, item: p };
}
export function fromUSDA(f, U) { return { kind: "usda", id: "u:" + f[0], name: f[1], lab: labFromArr(f[3]), portions: f[4], servingG: (f[4][0] && f[4][0][1]) || 100, servingText: f[4][0] ? f[4][0][0] : "100 g", cat: U.cats[f[2]], src: "Nutrition: USDA FoodData Central #" + f[0] }; }
export function fromAldi(x, A) { const [slug, name, size, price, orig, perLb, cat, cid] = x; const c = cid && productById(cid);
  return { kind: "aldi", id: "a:" + slug, name, size, art: cid, lab: c ? c.lab : null, portions: c ? c.portions : null, servingG: c && c.portions && c.portions[0] ? c.portions[0][1] : 100, servingText: c && c.portions && c.portions[0] ? c.portions[0][0] : "100 g",
    allergens: c ? c.allergens : [], src: c ? "Nutrition: USDA FoodData Central #" + c.fdc + " (closest whole food)" : "", aldi: { price, orig, perLb, size, name, url: A.base + slug }, catalog: cid, cat }; }
export function fromOFFProduct(p) {
  const sq = +p.serving_quantity || 0, pq = +p.product_quantity || 0;
  return { kind: "off", id: "o:" + p.code, code: p.code, name: p.product_name || "Unnamed product", brand: (p.brands || "").split(",")[0], img: p.image_front_small_url, cat: "packaged food", lab: fromOFF(p.nutriments || {}), servingG: sq || 100, servingText: p.serving_size || (sq ? sq + " g" : "100 g"),
    servings: sq && pq ? pq / sq : null, pkgG: pq || null, unitQ: (p.product_quantity_unit || "").toLowerCase(), qty: p.quantity || "", per: p.nutrition_data_per, cats: p.categories_tags || [], alcohol: +((p.nutriments || {}).alcohol_100g ?? (p.nutriments || {}).alcohol ?? 0) || 0,
    ingredients: p.ingredients_text_en || p.ingredients_text, allergens: offAllergens(p.allergens_tags), ns: p.nutriscore_grade, nova: p.nova_group, noAllergenInfo: !!p.no_allergens, additives: p.additives_tags || [], labels: p.labels_tags || [], src: "Label: Open Food Facts, product " + p.code + " (ODbL)" };
}

// ---------------------------------------------------------------- the food page
const NS = { a: "#038141", b: "#85BB2F", c: "#FECB02", d: "#EE8100", e: "#E63E11" };
const NOVA = { 1: "Unprocessed or minimally processed", 2: "Processed culinary ingredient", 3: "Processed food", 4: "Ultra-processed" };
export function listItemFor(f) {
  if (f.item) return { id: f.item.id, qty: 1 };
  const p = { id: f.id, name: (f.brand ? f.brand + " " : "") + f.name, art: f.art, img: f.img, cat: "Other", lab: f.lab, n: null, allergens: f.allergens || [], tags: [], kroger: (f.brand ? f.brand + " " : "") + f.name };
  if (f.aldi) p.aldi = { name: f.aldi.name, size: f.aldi.size, price: f.aldi.perLb || f.aldi.price, orig: f.aldi.orig, perLb: f.aldi.perLb };
  return { id: f.id, qty: 1, p };
}
export function pricesFor(f) {
  const out = [];
  if (f.item) for (const id of myStores().concat(myStores().includes("aldi") ? [] : ["aldi"])) { const i = priceInfo(f.item, id); if (i) out.push({ id, i }); }
  else if (f.aldi) out.push({ id: "aldi", i: { price: f.aldi.perLb || f.aldi.price, reg: f.aldi.orig, sale: !!f.aldi.orig, src: "aldi", at: ALDI_AT, name: f.aldi.name, size: f.aldi.perLb ? "per lb" : f.aldi.size } });
  return out.sort((a, b) => a.i.price - b.i.price);
}
export function openFood(f, o = {}) {
  if (f.kind === "off" && !f.item) { const b = BRANDS.find((x) => x.code === f.code); if (b) f.item = b; }
  if (f.kind === "offhit") { const close = sheet(`<p class="muted center">Loading the label…</p>`); offProduct(f.code).then((p) => { close(); p ? openFood(p, o) : toast("No label for that product yet"); }).catch(() => { close(); toast("Couldn't reach Open Food Facts"); }); return; }
  const mine = S.answers.restrictions || [], bad = (f.allergens || []).filter((a) => mine.includes(a));
  const prices = pricesFor(f), missing = myStores().filter((id) => !prices.some((x) => x.id === id));
  const portions = (f.portions || []).slice(); if (f.kind === "off" || f.kind === "brand") portions.unshift([f.servingText, f.servingG]); if (!portions.some((x) => x[1] === 100)) portions.push(["100 g", 100]);
  sheet(`<div class="food-h">${pic(f, "lg")}<div><h2>${esc(f.name)}</h2><p class="muted small">${esc([f.brand, f.size, f.code].filter(Boolean).join(" · "))}</p></div></div>
    ${bad.length ? `<p class="warn">Contains ${bad.join(", ")} (in your restrictions)</p>` : mine.length && f.noAllergenInfo ? `<p class="warn">No ingredient list on file: check the package for your restrictions</p>` : mine.length && f.lab ? `<p class="okmsg">Nothing from your restrictions listed</p>` : ""}
    ${f.ns && f.ns.length === 1 || f.nova ? `<div class="scores">${f.ns && f.ns.length === 1 ? `<div class="score" style="background:${NS[f.ns]}"><b>${f.ns.toUpperCase()}</b><span>Nutri-Score</span></div>` : ""}${f.nova ? `<div class="score nova n${f.nova}"><b>${f.nova}</b><span>NOVA</span></div><div class="score-t">${NOVA[f.nova]}</div>` : ""}</div>` : ""}
    <h3>Prices</h3><div class="prices">${prices.map((x, k) => `<div class="pr${k === 0 && prices.length > 1 ? " best" : ""}">${storeBadge(storeById(x.id), 32, S.logo)}<span class="pr-t"><b>${esc(storeById(x.id).name)}</b><em>${esc(x.i.name || "")}${x.i.size ? " · " + esc(x.i.size) : ""}</em><em class="src">${esc(srcLabel(x.i))}</em></span><span class="pr-p">${x.i.sale && x.i.reg ? `<s>${money(x.i.reg)}</s>` : ""}<b>${money(x.i.price)}</b></span></div>`).join("") || ""}
      ${missing.length ? `<p class="small muted">${prices.length ? "No price yet at " : "No price yet at your stores: "}${missing.map((id) => esc(storeById(id).name)).join(", ")}. Log a grocery run there (snap the receipt) and its prices fill in.</p>` : ""}</div>
    ${["wine", "beer", "spirit"].includes(kindOf(f)) ? alcoholPanel(f) : ""}
    ${f.lab && !(["wine", "beer", "spirit"].includes(kindOf(f)) && !f.lab.kcal) ? `<h3>Nutrition Facts</h3>${portions.length > 1 ? `<label class="srv">Serving <select id="sv">${portions.map(([d, g], i) => `<option value="${i}">${esc(d)} (${Math.round(g)} g)</option>`).join("")}</select></label>` : ""}<div id="nfl"></div>`
      : ["wine", "beer", "spirit"].includes(kindOf(f)) ? "" : `<p class="small muted">No label on file for this exact product yet.</p><button class="btn ghost" id="find">Find its Nutrition Facts label</button><div id="fres"></div>`}
    ${f.ingredients ? `<h3>Ingredients</h3><p class="small">${esc(f.ingredients)}</p>` : ""}
    ${(f.allergens || []).length ? `<p class="small"><b>Contains:</b> ${f.allergens.join(", ")}</p>` : ""}
    ${f.lab || ["wine", "beer", "spirit"].includes(kindOf(f)) ? `<h3>${kindOf(f) === "food" ? "How much did you eat?" : "How much did you drink?"}</h3><div id="ppk"></div><button class="btn" id="flog">${icon("plus", 18)} ${kindOf(f) === "food" ? "Log it" : "Log drink"}</button>` : ""}
    <button class="btn ${f.lab ? "ghost" : ""}" id="fadd">Add to my list</button>
    ${f.aldi && f.aldi.url ? `<p class="small muted">Price: aldi.us, ${esc(ALDI_AT_STORE())}, read ${fmtDate(ALDI_AT)}. Online prices can differ from the shelf.</p>` : ""}
    ${swapsHTML(f)}
    ${f.src ? `<p class="small muted">${esc(f.src)}</p>` : ""}`, (sh, close) => {
    $$("[data-sw]", sh).forEach((b) => b.onclick = () => { close(); openFood(fromItem(productById(b.dataset.sw)), o); });
    const draw = (i = 0) => { const [d, g] = portions[i] || ["100 g", 100]; const nfl = $("#nfl", sh); if (nfl) nfl.innerHTML = nutritionLabel(f.lab, { servingG: g, servingText: d, servings: i === 0 ? f.servings : null }); };
    if (f.lab) draw(0);
    const sv = $("#sv", sh); if (sv) sv.onchange = () => draw(+sv.value);
    const ppk = $("#ppk", sh), pp = ppk ? portionPicker(ppk, f) : null;
    const lg = $("#flog", sh); if (lg) lg.onclick = () => { const q = pp.get(); if (!(q.g > 0)) return toast("Set how much");
      let lab = f.lab || {}; if (["wine", "beer", "spirit"].includes(q.type) && !(lab.kcal > 0)) { const a = alcoholInfo(f, 100); lab = Object.assign({}, lab, { kcal: a.kcal, carb: a.carbs, pro: lab.pro || 0, fat: lab.fat || 0 }); }
      const e = logFood((f.brand ? f.brand + " " : "") + f.name, f.art || f.catalog || null, lab, q.g, f.kind); e.amount = q.label; if (f.img) e.img = f.img; if (["wine", "beer", "spirit"].includes(q.type)) e.drinks = +alcoholInfo(f, q.g).std.toFixed(2); save();
      toast(`Logged ${q.label}: ${Math.round(e.kcal)} kcal`); o.after && o.after(); };
    $("#fadd", sh).onclick = () => { const it = listItemFor(f), ex = S.list.find((x) => x.id === it.id); if (ex) ex.qty++; else S.list.push(it); save(); toast("Added to your list"); o.after && o.after(); };
    const fd = $("#find", sh); if (fd) fd.onclick = async () => { const box = $("#fres", sh); box.innerHTML = `<p class="muted small">Searching Open Food Facts…</p>`;
      try { const r = await offSearch(f.name.replace(/\b\d+(\.\d+)?\s*(oz|lb|ct|fl|g|ml)\b.*/i, ""), 6); box.innerHTML = r.length ? r.map((h, i) => `<button class="meal" data-i="${i}">${pic(h)}<span><b>${esc(h.name)}</b><em>${esc(h.brand)}</em></span></button>`).join("") : `<p class="small muted">No match found.</p>`;
        $$("[data-i]", box).forEach((b) => b.onclick = () => { close(); const h = r[+b.dataset.i]; offProduct(h.code).then((p) => { if (!p) return toast("No label"); if (f.aldi) { p.aldi = f.aldi; p.size = f.aldi.size; p.id = f.id; } openFood(p, o); }); }); } catch (e) { box.innerHTML = `<p class="small bad">Couldn't reach Open Food Facts.</p>`; } };
  });
}
export const ALDI_AT_STORE = () => (ALDI && ALDI.store) || "ALDI Rensselaer, NY";

// ---------------------------------------------------------------- a search box with grouped results (used by Scan, Shop and Health)
const CHAINS = ["McDonald's", "Burger King", "Wendy's", "Taco Bell", "KFC", "Subway", "Chick-fil-A", "Popeyes", "Pizza Hut", "Applebee's", "Olive Garden", "Denny's", "Cracker Barrel", "Arby's"];
export function searchUI(box, { placeholder = "Search any food, brand or grocery", after, chains } = {}) {
  box.innerHTML = `<input class="search" id="fsq" placeholder="${esc(placeholder)}" autocomplete="off">${chains ? `<p class="small muted chains-h">Restaurants & fast food</p><div class="filters chains">${CHAINS.map((c) => `<button class="fchip" data-c="${esc(c)}">${esc(c)}</button>`).join("")}</div>` : ""}<div id="fsr"></div>`;
  $$(".chains .fchip", box).forEach((b) => b.onclick = () => { const q = $("#fsq", box); q.value = b.dataset.c; q.dispatchEvent(new Event("input")); });
  const out = $("#fsr", box); let tm, seq = 0;
  const GROUPS = [["mine", "Groceries & brands"], ["aldi", "On the ALDI shelf"], ["usda", "USDA foods"], ["off", "Every packaged food (Open Food Facts)"]];
  $("#fsq", box).oninput = (e) => { clearTimeout(tm); const v = e.target.value.trim(); document.body.classList.toggle("searching", v.length >= 2); if (v.length < 2) { out.innerHTML = ""; return; }
    // the numbers under a barcode: look that exact product up
    const num = v.replace(/[\s-]/g, ""); if (/^\d{8,14}$/.test(num)) { const my = ++seq; out.innerHTML = `<p class="muted center">Looking up barcode ${esc(num)}…</p>`;
      tm = setTimeout(async () => { const { findBarcode } = await import("./barcode.js"), r = await findBarcode(num); if (my !== seq) return; const f = r.food;
        out.innerHTML = f ? `<div class="fgrp"><h3>Barcode ${esc(num)}</h3><button class="meal" id="bcf">${pic(f)}<span><b>${esc(f.name)}</b><em>${esc([f.brand, f.servingText].filter(Boolean).join(" · "))}</em></span><i>›</i></button></div>` : `<p class="muted center">${r.none ? "No food with that barcode yet. Check the numbers, or search by its name." : "Couldn't reach the food database. Check your connection and try again."}</p>`;
        const b = $("#bcf", out); if (b) b.onclick = () => openFood(f, { after }); }, 450); return; }
    tm = setTimeout(() => { const my = ++seq, parts = {}; out.innerHTML = GROUPS.map(([k, l]) => `<div class="fgrp" id="g-${k}"><h3>${l}</h3><p class="small muted">Searching…</p></div>`).join("");
      searchAll(v, (k, r) => { if (my !== seq) return; parts[k] = r; const g = $("#g-" + k, out); if (!g) return;
        if (r === null) { g.innerHTML = `<h3>${GROUPS.find((x) => x[0] === k)[1]}</h3><p class="small muted">Offline right now.</p>`; return; }
        if (!r.length) { g.remove(); return; }
        g.innerHTML = `<h3>${GROUPS.find((x) => x[0] === k)[1]}</h3>` + r.map((f, i) => `<button class="meal" data-k="${k}" data-i="${i}">${pic(f)}<span><b>${esc(f.name)}</b><em>${esc(meta(f))}</em></span><i>›</i></button>`).join("");
        $$("[data-i]", g).forEach((b) => b.onclick = () => openFood(parts[b.dataset.k][+b.dataset.i], { after })); }); }, 300); };
}
function meta(f) {
  if (f.kind === "aldi") return (f.aldi.perLb ? money(f.aldi.perLb) + "/lb" : money(f.aldi.price) + (f.aldi.size ? " · " + f.aldi.size : "")) + (f.aldi.orig ? " · on sale" : "");
  if (f.kind === "offhit") return f.brand || "Open Food Facts";
  const k = f.lab && f.lab.kcal != null ? Math.round(f.lab.kcal * (f.servingG || 100) / 100) + " kcal per " + (f.servingText || "100 g") : "";
  if (f.item) { const b = myStores().map((id) => priceInfo(f.item, id)).filter(Boolean).sort((a, c) => a.price - c.price)[0] || priceInfo(f.item, "aldi"); return [f.brand, k, b ? money(b.price) : ""].filter(Boolean).join(" · "); }
  return [f.cat, k].filter(Boolean).join(" · ");
}

// ---------------------------------------------------------------- "log food" (used on Today and Progress)
// Three easy ways, biggest first: say what you had (a dish like "chicken parm with pasta", or any food or brand), scan a
// barcode, or pick a Smart Cart recipe you cooked and say how much of it you ate (half a plate, a plate, one and a half).
// Plus a photo, describing it in words, and "again" for things you've had before. Every one asks how much.
const PORTIONS = [[0.25, "¼"], [0.5, "½"], [0.75, "¾"], [1, "1"], [1.5, "1½"], [2, "2"]];
function portionRow(id, sel = 1) { return `<div class="seg portions" id="${id}">${PORTIONS.map(([v, l]) => `<button data-p="${v}" class="${v === sel ? "on" : ""}">${l}</button>`).join("")}</div>`; }
function bindPortions(box, id, onChange) { let v = 1; $$(`#${id} button`, box).forEach((b) => b.onclick = () => { v = +b.dataset.p; $$(`#${id} button`, box).forEach((x) => x.classList.toggle("on", x === b)); onChange && onChange(v); }); return () => v; }
// the recipes you'd most likely have eaten: today's plan first, then the rest of this week's, then the ones you cook most
function likelyRecipes() {
  const out = [], seen = new Set(), add = (r, why) => { if (r && !seen.has(r.id)) { seen.add(r.id); out.push({ r, why }); } };
  const DOW = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"], d = DOW[new Date().getDay()];
  const week = (S.plan && S.plan.week) || [], td = week.find((x) => x.day === d);
  if (td) for (const m of ["breakfast", "lunch", "dinner", "snack"]) if (td.meals && td.meals[m]) add(RECIPES.find((r) => r.id === td.meals[m]), "planned for " + m + " today");
  const yd = week.find((x) => x.day === DOW[(new Date().getDay() + 6) % 7]);
  if (yd) for (const m of ["dinner", "lunch"]) if (yd.meals && yd.meals[m]) add(RECIPES.find((r) => r.id === yd.meals[m]), "yesterday's " + m + " (leftovers?)");
  for (const x of week) for (const m of Object.keys(x.meals || {})) add(RECIPES.find((r) => r.id === x.meals[m]), "on this week's plan");
  const n = {}; for (const e of S.log) if (e.recipe) n[e.recipe] = (n[e.recipe] || 0) + 1;
  Object.keys(n).sort((a, b) => n[b] - n[a]).forEach((id) => add(RECIPES.find((r) => r.id === id), "you've had it " + n[id] + "×"));
  return out;
}
export function logSheet(after, meal) {
  sheet(`<h3>Log food</h3><div class="seg" id="lm">${["breakfast", "lunch", "dinner", "snack"].map((m) => `<button data-m="${m}" class="${(meal || mealNow()) === m ? "on" : ""}">${m[0].toUpperCase() + m.slice(1)}</button>`).join("")}</div>
    <div class="logways">
      <button class="lw on" data-w="what">${icon("search", 22)}<b>What I had</b><em>a dish or any food</em></button>
      <button class="lw" data-w="scan">${icon("scan-barcode", 22)}<b>Scan it</b><em>the barcode</em></button>
      <button class="lw" data-w="cooked">${icon("chef-hat", 22)}<b>I cooked it</b><em>a Smart Cart recipe</em></button>
    </div>
    <div id="lwbox"></div>
    <div class="snaprow"><button class="btn ghost" id="lsnap">${icon("camera", 18)} Snap a photo</button><button class="btn ghost" id="ldesc">${icon("sparkles", 16)} Describe it</button></div>
    <div id="recent"></div>`, (sh, close) => {
    let m = meal || mealNow(); $$("#lm button", sh).forEach((b) => b.onclick = () => { m = b.dataset.m; $$("#lm button", sh).forEach((x) => x.classList.toggle("on", x === b)); });
    const done = () => { close(); after && after(); };
    const logged = (e) => { e.meal = m; save(); toast(`Logged ${Math.round(e.kcal)} kcal · ${Math.round(e.protein || 0)} g protein`); done(); };
    $("#lsnap", sh).onclick = () => { close(); import("./screens/meal.js").then((M) => M.mealSnap(after, { meal: m })); };
    $("#ldesc", sh).onclick = () => { close(); import("./screens/meal.js").then((M) => M.mealSnap(after, { meal: m, describe: true })); };
    const box = $("#lwbox", sh);
    // 1. what I had: dishes ("chicken parm with pasta") first, then every food, brand and restaurant item
    const what = async () => {
      const { DISHES } = await import("./data/dishes.js");
      box.innerHTML = `<div id="dsh"></div><div id="dl" class="list"></div>`;
      searchUI($("#dsh", box), { placeholder: "What did you have? e.g. chicken parm with pasta", after: () => { const e = S.log[S.log.length - 1]; if (e) { e.meal = m; save(); } done(); } });
      const q = $("#fsq", box), dl = $("#dl", box); q.after(dl);          // (dishes first, right under the box)
      const drawD = () => {
        const v = q.value.trim().toLowerCase(), words = v.split(/\s+/).filter((w) => w.length > 1 && !["with", "and", "the", "of", "a"].includes(w));
        const hits = !words.length ? [] : DISHES.map((d) => { const t = (d[0] + " " + d[6]).toLowerCase(); const sc = words.filter((w) => t.includes(w)).length; return { d, sc }; })
          .filter((x) => x.sc >= Math.max(1, Math.ceil(words.length * 0.6))).sort((a, b) => b.sc - a.sc).slice(0, 5);
        dl.innerHTML = hits.length ? `<h3>Dishes</h3>` + hits.map(({ d }, i) => `<button class="meal" data-d="${i}"><span class="dish-ic">${icon("utensils", 18)}</span><span><b>${esc(d[0])}</b><em>${esc(d[1])} · ${d[2]} kcal · ${d[3]} g protein</em></span>${icon("plus", 18)}</button>`).join("") : "";
        $$("[data-d]", dl).forEach((b) => b.onclick = () => dishSheet(hits[+b.dataset.d].d));
      };
      q.addEventListener("input", drawD); setTimeout(() => q.focus(), 250);
    };
    // a dish: how much of it?
    const dishSheet = (d) => {
      box.innerHTML = `<div class="pick"><button class="link small" id="bk">${icon("chevron-left", 14)} Back</button><h3>${esc(d[0])}</h3>
        <p class="small muted">${esc(d[1][0].toUpperCase() + d[1].slice(1))} is about ${d[2]} kcal · ${d[3]} g protein · ${d[4]} g carbs · ${d[5]} g fat (typical portion; yours can differ).</p>
        <p class="small"><b>How much did you have?</b> (portions of ${esc(d[1])})</p>${portionRow("dp")}<p class="big-n" id="dn"></p>
        <button class="btn big" id="dgo">${icon("plus", 18)} Log it</button></div>`;
      const show = (k) => { $("#dn", box).textContent = `${Math.round(d[2] * k)} kcal · ${Math.round(d[3] * k)} g protein`; };
      const get = bindPortions(box, "dp", show); show(1);
      $("#bk", box).onclick = what;
      $("#dgo", box).onclick = () => { const k = get(); const e = { day: today(), name: d[0], kcal: d[2] * k, protein: d[3] * k, carbs: d[4] * k, fat: d[5] * k, sugar: 0, fiber: 0, sodium: 0, amount: k === 1 ? d[1] : /^1 /.test(d[1]) ? PORTIONS.find((x) => x[0] === k)[1] + d[1].slice(1) : PORTIONS.find((x) => x[0] === k)[1] + " × " + d[1], src: "dish", t: Date.now() }; S.log.push(e); logged(e); };
    };
    // 2. scan: the camera reads the barcode, and the food opens with "how much did you eat?" and Log it
    const scanIt = () => { close(); import("./screens/scan.js").then((Sc) => { Sc.wantBarcode(); const t = document.querySelector('nav.tabs [data-t="scan"]'); t && t.click(); setTimeout(() => { const b = document.getElementById("start"); b && b.click(); }, 350); }); };
    // 3. I cooked it: a Smart Cart recipe, and how much of it you ate
    const cooked = () => {
      const L = likelyRecipes();
      box.innerHTML = `<input class="search" id="rq" placeholder="Find a recipe" autocomplete="off"><div id="rl" class="list"></div>`;
      const draw = (v = "") => {
        const list = v ? RECIPES.filter((r) => r.name.toLowerCase().includes(v)).slice(0, 8).map((r) => ({ r, why: "" })) : (L.length ? L.slice(0, 8) : RECIPES.slice(0, 6).map((r) => ({ r, why: "" })));
        $("#rl", box).innerHTML = (!v && L.length ? `<h3>From your week</h3>` : "") + list.map(({ r, why }, i) => `<button class="meal" data-rc="${r.id}">${recipePic(r)}<span><b>${esc(r.name)}</b><em>${why ? esc(why) + " · " : ""}1 plate ${Math.round(recipeInfo(r).per.kcal)} kcal · ${Math.round(recipeInfo(r).per.protein)} g protein</em></span>${icon("chevron-right", 18)}</button>`).join("") || `<p class="small muted">No recipe by that name.</p>`;
        $$("[data-rc]", box).forEach((b) => b.onclick = () => plate(RECIPES.find((r) => r.id === b.dataset.rc)));
      };
      $("#rq", box).oninput = (e) => draw(e.target.value.trim().toLowerCase()); draw();
    };
    const plate = (r) => {
      const per = recipeInfo(r).per;
      box.innerHTML = `<div class="pick"><button class="link small" id="bk">${icon("chevron-left", 14)} Back</button><div class="row gap">${recipePic(r)}<h3 style="margin:0">${esc(r.name)}</h3></div>
        <p class="small"><b>How much did you eat?</b> (plates: one plate is one serving of the recipe)</p>${portionRow("rp")}<p class="big-n" id="rn"></p>
        <button class="btn big" id="rgo">${icon("plus", 18)} Log it</button></div>`;
      const show = (k) => { $("#rn", box).textContent = `${Math.round(per.kcal * k)} kcal · ${Math.round(per.protein * k)} g protein`; };
      const get = bindPortions(box, "rp", show); show(1);
      $("#bk", box).onclick = cooked;
      $("#rgo", box).onclick = () => { const k = get(); const e = logRecipe(r, k); e.amount = (k === 1 ? "1 plate" : PORTIONS.find((x) => x[0] === k)[1] + " plate" + (k > 1 ? "s" : "")); logged(e); };
    };
    const WAYS = { what, scan: scanIt, cooked };
    $$(".lw", sh).forEach((b) => b.onclick = () => { $$(".lw", sh).forEach((x) => x.classList.toggle("on", x === b)); WAYS[b.dataset.w](); });
    what();
    // again: what you've had lately, one tap
    const recent = []; for (let i = S.log.length - 1; i >= 0 && recent.length < 5; i--) { const e = S.log[i]; if (!recent.find((x) => x.name === e.name)) recent.push(e); }
    if (recent.length) { $("#recent", sh).innerHTML = `<h3>Again</h3>` + recent.map((e, i) => `<button class="meal" data-r="${i}">${e.recipe ? recipePic(RECIPES.find((r) => r.id === e.recipe) || { ing: [] }) : pic({ art: e.art, img: e.img, name: e.name })}<span><b>${esc(e.name)}</b><em>${e.amount ? esc(e.amount) + " · " : ""}${Math.round(e.kcal)} kcal · ${Math.round(e.protein)} g protein</em></span>${icon("plus", 18)}</button>`).join("");
      $$("[data-r]", sh).forEach((b) => b.onclick = () => { const e = Object.assign({}, recent[+b.dataset.r], { day: today(), t: Date.now() }); delete e.img; S.log.push(e); logged(e); }); }
  });
}

// ---------------------------------------------------------------- better swaps: similar foods that do more for your goal
function swapsHTML(f) {
  const me = f.item; if (!me || !me.lab || !me.lab.kcal) return "";
  const goal = S.answers.members[0].goal, mine = S.answers.restrictions || [];
  const m = (p) => { const L = p.lab, k = L.kcal || 1; return { p100k: (L.pro || 0) / k * 100, sug: (L.sug || 0) / k * 100, fib: (L.fib || 0) / k * 100, kcal: L.kcal }; };
  const grp = kind(me), a = m(me), pool = CATALOG.concat(BRANDS).filter((p) => p.id !== me.id && kind(p) === grp && p.lab && p.lab.kcal > 15 && !(p.allergens || []).some((x) => mine.includes(x)));
  const better = pool.map((p) => { const b = m(p); let why = "", score = 0;
      if (goal === "lose" || goal === "gain") { if (b.p100k > a.p100k * 1.25 + 1) { score = b.p100k - a.p100k; why = `+${(b.p100k - a.p100k).toFixed(0)} g protein per 100 kcal`; } }
      else { if (b.sug < a.sug * 0.6 && b.fib >= a.fib) { score = a.sug - b.sug; why = `${Math.round((1 - b.sug / Math.max(a.sug, 0.1)) * 100)}% less sugar per calorie`; } else if (b.fib > a.fib * 1.5 + 0.5) { score = b.fib - a.fib; why = `${(b.fib / Math.max(a.fib, 0.1)).toFixed(1)}× the fiber per calorie`; } }
      return { p, why, score }; }).filter((x) => x.score > 0).sort((x, y) => y.score - x.score).slice(0, 3);
  if (!better.length) return "";
  return `<h3>Better swaps for your goal</h3>${better.map(({ p, why }) => `<button class="meal" data-sw="${p.id}">${pic(p.img ? p : { id: p.id })}<span><b>${esc((p.brand ? p.brand + " " : "") + p.name)}</b><em>${esc(why)}</em></span>${icon("chevron-right", 18)}</button>`).join("")}`;
}
// what kind of food something is, so swaps stay like-for-like (a cookie swaps for a snack, not for tuna)
const KINDS = [["drink", /cola|soda|sprite|pepsi|dew|dr pepper|gatorade|juice|water|energy|red bull|monster|celsius|bodyarmor|lacroix|vitaminwater|coffee|tea\b|shake|sparkling/i],
  ["breakfast", /cereal|cheerios|flakes|charms|special k|oats|oatmeal|granola|pop-tarts|waffle|eggo/i], ["snack", /cookie|oreo|chip|dorito|lay's|cheez|goldfish|cracker|ritz|triscuit|pringles|cheetos|tostitos|sunchips|popcorn|bar\b|bars\b|clif|quest|kind|rxbar|nature valley|candy|chocolate|reese|snickers|m&m|hershey|lindt|jerky|ice cream|ben & jerry|almonds|trail/i],
  ["dairy", /yogurt|chobani|fage|oikos|cheese|singles|philadelphia|tillamook|milk|fairlife|silk|oatly|cottage|sour cream|butter|kerrygold|coffee mate|creamer/i],
  ["spread", /peanut butter|jif|skippy|nutella|jam|smucker|honey|maple|hummus|sabra/i], ["sauce", /ketchup|heinz|mayo|hellmann|mustard|french's|sriracha|redhot|ranch|dressing|salsa|marinara|rao|prego|soy sauce|kikkoman|broth|swanson|curry|seasoning/i],
  ["meal", /mac|macaroni|pizza|digiorno|ramen|soup|campbell|nuggets|tyson|annie|burrito|frozen meal|fries/i], ["grain", /bread|tortilla|bagel|rice|pasta|spaghetti|penne|quinoa|flour|panko|bread crumbs|barilla/i]];
function kind(p) { const t = ((p.brand || "") + " " + p.name).toLowerCase(); const k = KINDS.find(([, r]) => r.test(t)); return k ? k[0] : p.cat; }
