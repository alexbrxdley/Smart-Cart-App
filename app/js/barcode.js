// A barcode's food, from every place that knows it: products in the app, ones you've looked up before, Open Food Facts
// (3M+ foods, asked at two addresses in case one is down), then USDA's Branded Foods (the label makers send USDA).
import { BRANDS } from "./core.js";
import { offProduct, fromItem, getJSON } from "./food.js";
import { S } from "./core.js";

const KEY = "sc.codes";
let MEM = null; const mem = () => MEM || (MEM = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })());
const keep = (code, p) => { const m = mem(); code = bare(code); delete m[code]; m[code] = p; const ks = Object.keys(m); if (ks.length > 80) delete m[ks[0]]; try { localStorage.setItem(KEY, JSON.stringify(m)); } catch (e) {} };

// the short barcode on small packages (UPC-E, 8 digits) written out in full
export function upce(c) {
  if (!/^[01]\d{7}$/.test(c)) return null; const n = c[0], d = c.slice(1, 7), k = c[7], l = d[5];
  const b = l <= "2" ? d.slice(0, 2) + l + "0000" + d.slice(2, 5) : l === "3" ? d.slice(0, 3) + "00000" + d.slice(3, 5) : l === "4" ? d.slice(0, 4) + "00000" + d[4] : d.slice(0, 5) + "0000" + l;
  return n + b + k;
}
const bare = (c) => c.replace(/^0+/, "");
// every way the same number may be filed
export function forms(code) { const c = code.replace(/\D/g, ""), out = [c], e = c.length === 8 ? upce(c) : null; if (e) out.unshift(e); if (c.length === 14 && c[0] === "0") out.push(c.slice(1)); if (c.length === 11) out.push("0" + c); return [...new Set(out)]; }

const USDA = { 208: "kcal", 204: "fat", 606: "sat", 605: "trans", 601: "chol", 307: "na", 205: "carb", 291: "fib", 269: "sug", 539: "add", 203: "pro", 301: "ca", 303: "fe", 306: "k" };
const nice = (s) => String(s || "").toLowerCase().replace(/(^|[\s\-&/(])([a-z])/g, (m, a, b) => a + b.toUpperCase());
// USDA's labels have no allergen list, so the ingredients are read for them
const ALLERGEN = [[/\b(milk|whey|casein\w*|cheese|cream|yogurt|lactose|ghee)\b|(?<!peanut |almond |cashew |cocoa |shea |nut )\bbutter\b/i, "dairy"], [/\beggs?\b|albumen/i, "eggs"], [/wheat|barley|\brye\b|\bmalt|semolina|spelt|farro/i, "gluten"], [/\bsoy/i, "soy"], [/peanut/i, "peanuts"], [/almond|cashew|walnut|pecan|pistachio|hazelnut|macadamia|brazil nut|pine nut|tree nut/i, "treenuts"], [/sesame|tahini/i, "sesame"], [/shrimp|crab|lobster|clam|oyster|scallop|mussel|shellfish|squid/i, "shellfish"], [/\bfish\b|salmon|tuna|anchov|\bcod\b|tilapia|pollock|sardine/i, "fish"]];
const allergensIn = (t) => ALLERGEN.filter(([r]) => r.test(t || "")).map((x) => x[1]);
// (asked through Smart Cart's own server, which has its own key and remembers the answers. Without that key there's only USDA's
// shared demo one, which is often used up: then USDA is simply left out, and nobody is told to come back later)
async function usdaFoods(q, signal) {
  const ok = (r) => r && r.j && r.j.foods;
  if (S.server) try { const r = await getJSON(S.server.replace(/\/$/, "") + "/fdc/search?type=Branded&n=10&q=" + encodeURIComponent(q), signal); if (ok(r)) return r.j.foods; } catch (e) {}
  try { const r = await getJSON("https://api.nal.usda.gov/fdc/v1/foods/search?api_key=DEMO_KEY&dataType=Branded&pageSize=10&query=" + encodeURIComponent(q), signal); if (ok(r)) return r.j.foods; } catch (e) {}
  return [];
}
async function usdaProduct(code) {
  const b0 = bare(code), c = new AbortController(), t = setTimeout(() => c.abort(), 7000);
  try {
    // (USDA files the same barcode with 12, 13 or 14 digits)
    const f = (await usdaFoods([...new Set([b0.padStart(12, "0"), b0.padStart(13, "0"), b0.padStart(14, "0")])].join(" "), c.signal)).find((x) => bare(x.gtinUpc || "") === b0); if (!f) return null;
    const lab = {}; for (const k of Object.values(USDA)) lab[k] = null; for (const n of f.foodNutrients || []) { const k = USDA[n.nutrientNumber]; if (k && lab[k] == null) lab[k] = n.value; }
    const g = +f.servingSize || 100, ml = /ml|mlt/i.test(f.servingSizeUnit || "");
    return { kind: "off", id: "o:" + code, code, name: nice(f.description), brand: nice(f.brandName || f.brandOwner), cat: "packaged food", lab, servingG: g, servingText: f.householdServingFullText ? f.householdServingFullText.toLowerCase() : g + (ml ? " ml" : " g"), ingredients: f.ingredients ? nice(f.ingredients) : "", allergens: allergensIn(f.ingredients), noAllergenInfo: !f.ingredients, additives: [], labels: [], cats: [], src: "Label: USDA FoodData Central #" + f.fdcId };
  } finally { clearTimeout(t); }
}

const nap = (ms) => new Promise((r) => setTimeout(r, ms));
// every way the code may be filed, at Open Food Facts: { food }, { none } or { down } (no answer at all)
async function atOFF(fs) { let down = 0; for (const c of fs) { try { const p = await offProduct(c); if (p && p.name && p.name !== "Unnamed product") return { food: p, code: c }; } catch (e) { down++; } } return down === fs.length ? { down: true } : { none: true }; }
// -> { food } | { none: true, down, offline }. It asks again by itself when nobody answers; it never says to try again later.
export async function findBarcode(code) {
  const fs = forms(code), b = BRANDS.find((x) => x.code && fs.some((c) => bare(c) === bare(x.code))); if (b) return { food: fromItem(b) };
  for (const c of fs) { const m = mem()[bare(c)] || mem()[c]; if (m) return { food: m }; }
  const us = usdaProduct(fs[0]).catch(() => null); let r;
  for (const wait of [0, 900, 2200]) { if (wait) await nap(wait); r = await atOFF(fs); if (!r.down || navigator.onLine === false) break; }
  if (r.food) { keep(r.code, r.food); return { food: r.food }; }
  const u = await us; if (u && u.name) { keep(fs[0], u); return { food: u }; }
  return { none: true, down: !!r.down, offline: navigator.onLine === false };
}
// a food you read off its label yourself: kept on this phone under its barcode, so the next scan knows it
export function keepFood(code, x) {
  const g = +x.servingG > 0 ? +x.servingG : 100, lab = {}; for (const k of ["kcal", "fat", "sat", "trans", "chol", "na", "carb", "fib", "sug", "add", "pro"]) lab[k] = x[k] === "" || x[k] == null || isNaN(+x[k]) ? null : +x[k] * 100 / g;
  const f = { kind: "off", id: "o:" + code, code, name: x.name || "My food", brand: x.brand || "", cat: "packaged food", lab, servingG: g, servingText: x.serving || g + " g", ingredients: "", allergens: [], noAllergenInfo: true, additives: [], labels: [], cats: [], src: "Label: added by you" };
  keep(code, f); return f;
}
