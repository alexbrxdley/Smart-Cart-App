// This week's ads for every store near you, read from Flipp (flipp.com), the service that publishes US grocery circulars
// (ALDI, Walmart, Hannaford, Price Chopper, Stop & Shop, Target, Kroger, Publix, ShopRite and ~2,500 more).
// Flipp's public endpoints answer browsers directly, so this needs no server. Everything is cached on the phone:
// the list of flyers for a day, each flyer's items until the flyer ends. Every deal carries its real start and end dates,
// so an ended deal is never shown. (Unofficial endpoints: if Flipp changes them, the app says so and falls back.)
import { S, save, STORES, CATALOG, today } from "./core.js";
import { itemsInText } from "./vision.js";

const DATA = "https://flyers-ng.flippback.com/api/flipp/data?locale=en&postal_code=", ITEMS = "https://flyers-ng.flippback.com/api/flipp/flyers/",
  SEARCH = "https://backflipp.wishabi.com/flipp/items/search?locale=en-us&postal_code=";
const sid = () => (S.flippSid = S.flippSid || Array.from({ length: 16 }, () => Math.floor(Math.random() * 10)).join(""));
const KEY = "cartchart.flipp";
let C = null; const mem = () => C || (C = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })());
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(C)); } catch (e) { C.items = {}; try { localStorage.setItem(KEY, JSON.stringify(C)); } catch (e2) {} } };
const now = () => Date.now();
const live = (x) => (!x.from || Date.parse(x.from) <= now() + 864e5) && (!x.to || Date.parse(x.to) >= now());

// ---------------------------------------------------------------- which store is which
const norm = (s) => String(s || "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]/g, "");
const ALIAS = { aldi: "aldi", walmart: "walmart", walmartsupercenter: "walmart", target: "target", kroger: "kroger", hannaford: "hannaford", pricechopper: "pricechopper", marketbasket: "marketbasket",
  stopandshop: "stopandshop", shoprite: "shoprite", publix: "publix", safeway: "safeway", albertsons: "albertsons", wegmans: "wegmans", meijer: "meijer", heb: "heb", foodlion: "foodlion", giantfood: "giant", giant: "giant",
  lidl: "lidl", sprouts: "sprouts", sproutsfarmersmarket: "sprouts", wholefoodsmarket: "wholefoods", wholefoods: "wholefoods", costco: "costco", samsclub: "sams", bjs: "bjs", bjswholesaleclub: "bjs", harristeeter: "harristeeter",
  hyvee: "hyvee", gianteagle: "gianteagle", jewelosco: "jewelosco", smiths: "smiths", fredmeyer: "fredmeyer", schnucks: "schnucks", foodcity: "foodcity", wincofoods: "winco", dollargeneral: "dollargeneral" };
export const storeOf = (merchant) => ALIAS[norm(merchant)] || null;
const GROCERY = /groceries|grocery/i;

// ---------------------------------------------------------------- the flyers near you
export async function flyers(zip = S.answers.zip) {
  if (!/^\d{5}$/.test(zip || "")) throw new Error("Add your ZIP code (Shop → Stores) to see this week's ads");
  const c = mem(); if (c.zip === zip && c.day === today() && c.flyers) return c;
  const j = await fetch(DATA + zip + "&sid=" + sid()).then((r) => { if (!r.ok) throw new Error("Flipp " + r.status); return r.json(); });
  const fl = (j.flyers || []).filter((f) => (f.categories || []).some((k) => GROCERY.test(k)) || storeOf(f.merchant))
    .map((f) => ({ id: f.id, merchant: String(f.merchant).trim(), mid: f.merchant_id, logo: f.merchant_logo, name: f.name, from: f.valid_from, to: f.valid_to, thumb: f.mobile_thumbnail_url, store: storeOf(f.merchant) }));
  // digital coupons Flipp knows about, with the stores whose ads they attach to
  const fm = Object.fromEntries((j.flyers || []).map((f) => [f.id, String(f.merchant).trim()])), att = {};
  for (const x of j.flyer_item_coupons || []) (att[x.coupon_id] = att[x.coupon_id] || []).push(fm[x.flyer_id]);
  const cps = (j.coupons || []).filter((k) => (k.categories || []).some((g) => /grocery|food|beverage|baby/i.test(g)))
    .map((k) => ({ id: "fc" + k.coupon_id, brand: k.brand, text: k.promotion_text || k.sale_story, off: k.dollars_off, pct: k.percent_off, from: k.valid_from, to: k.valid_to, img: k.coupon_image_url, how: k.redemption_method, at: [...new Set(att[k.coupon_id] || [])] }));
  C = { zip, day: today(), flyers: fl, coupons: cps, items: (c.zip === zip && c.items) || {}, search: (c.zip === zip && c.search) || {} }; keep(); return C;
}
// one flyer's items (food only), cached until it ends
export async function flyerItems(f) {
  const c = mem(); if (c.items[f.id]) return c.items[f.id];
  const it = await fetch(ITEMS + f.id + "/flyer_items?locale=en&sid=" + sid()).then((r) => { if (!r.ok) throw new Error("Flipp " + r.status); return r.json(); });
  const seen = new Set(), out = [];
  for (const x of it) { if (x.display_type !== 1 || !x.name || !x.price) continue; const k = norm(x.name); if (seen.has(k)) continue; seen.add(k);
    const kind = foodKind(x.name); if (kind === "no") continue;
    out.push({ id: x.id, name: x.name.trim(), brand: x.brand || "", price: +x.price, img: x.cutout_image_url, from: x.valid_from, to: x.valid_to, food: kind, cid: matchCatalog(x.name) }); }
  // drop old flyers so the cache stays small
  for (const k of Object.keys(c.items)) if (!c.flyers.some((g) => String(g.id) === k)) delete c.items[k];
  c.items[f.id] = out; keep();
  // remember this store's ad prices for groceries in the app's catalog, so your list can show "on sale at…"
  if (f.store) { S.adDeals = S.adDeals || {}; const m = {}; for (const x of out) if (x.cid && (!m[x.cid] || x.price < m[x.cid].price)) m[x.cid] = { price: x.price, name: x.name, to: x.to || f.to };
    S.adDeals[f.store] = Object.assign({}, Object.fromEntries(Object.entries(S.adDeals[f.store] || {}).filter(([, v]) => Date.parse(v.to) >= now())), m); save(); }
  return out;
}
// a list item on sale anywhere near you: Flipp's search (has regular prices, "SAVE $2" and units), cached for 12 hours
export async function searchDeals(q, zip = S.answers.zip) {
  const c = mem(), k = norm(q); if (!k || !/^\d{5}$/.test(zip || "")) return [];
  const hit = c.search && c.search[k]; if (hit && now() - hit.at < 12 * 3600e3) return hit.r.filter(live);
  const j = await fetch(SEARCH + zip + "&q=" + encodeURIComponent(q)).then((r) => r.json());
  const r = (j.items || []).filter((x) => x.current_price && (!x._L1 || /food|beverage/i.test(x._L1))).map((x) => ({ id: x.flyer_item_id || x.id, merchant: x.merchant_name, store: storeOf(x.merchant_name), logo: x.merchant_logo, name: x.name, price: +x.current_price, was: x.original_price ? +x.original_price : null,
    pre: x.pre_price_text || "", unit: x.post_price_text || "", story: x.sale_story || "", from: x.valid_from, to: x.valid_to, img: x.clean_image_url || x.clipping_image_url })).slice(0, 40);
  c.search = c.search || {}; c.search[k] = { at: now(), r }; const ks = Object.keys(c.search); if (ks.length > 80) delete c.search[ks[0]]; keep(); return r.filter(live);
}
export const isLive = live;

// ---------------------------------------------------------------- is it food? which grocery is it?
const NONFOOD = /\b(storage|box|bin|tote|sheets?|pillow|comforter|blanket|mat|rug|brush|sponge|soap|shampoo|conditioner|lotion|deodorant|toothpaste|razor|detergent|bleach|cleaner|wipes|paper towels?|toilet|tissue|napkins|foil|plastic wrap|trash|garbage|bags?\b(?! of)|container|gadget|shelving|shelf|sealer|board|bouquet|flowers?|plant|plush|toy|game|candle|ornament|wrapping|gift card|battery|batteries|bulbs?|charger|cable|headphones|diapers?|underwear|socks|shirt|pants|shoes|boots|jacket|tools?|drill|kitchen mat|cookware|pan set|knife set|vacuum|fan|heater|lamp|frame|vitamins?|supplement|medicine|pain relief|allergy|cough|pet food|dog food|cat food|cat litter|litter|dog treats|bird seed|tray\b(?!.*(?:egg|cheese|meat|veg|fruit|shrimp|cookie|party))|figurine|dinnerware|glassware|mug|tumbler|bottle opener|cutting board|bowl\b(?!.*(?:salad|fruit|poke|noodle|soup|burrito|rice))|pinterest|twitter|instagram|facebook|banner)\b/i;
const FOODWORDS = /\b(fresh|organic|frozen|chicken|beef|pork|turkey|ham|bacon|sausage|steak|roast|ribs?|ground|fillets?|salmon|shrimp|fish|tuna|crab|lobster|cod|tilapia|eggs?|milk|cheese|yogurt|butter|cream|sour cream|ice cream|juice|soda|water|tea|coffee|cola|pepsi|coke|beer|wine|bread|rolls?|buns?|bagels?|muffins?|tortillas?|cereal|oats|oatmeal|pasta|rice|beans|soup|sauce|salsa|chips|crackers|cookies?|cake|pie|candy|chocolate|snacks?|nuts|almonds|peanut|popcorn|pretzels|pizza|entrees?|dinners?|meals?|fruit|apples?|bananas?|oranges?|mandarins|clementines|grapes|berries|strawberries|blueberries|raspberries|blackberries|lemons?|limes?|avocados?|pineapple|mango|melon|watermelon|cherries|pears?|peaches|potatoes|onions|carrots|broccoli|lettuce|salad|spinach|kale|tomatoes|peppers|cucumbers?|squash|corn|mushrooms|celery|garlic|cabbage|cauliflower|asparagus|green beans|vegetables|veggies|herbs|spices|seasoning|gravy|stuffing|mix|flour|sugar|oil|vinegar|ketchup|mustard|mayo|mayonnaise|dressing|dip|hummus|spread|jam|jelly|honey|syrup|marshmallows|morsels|chips|deli|sliced|tray|platter|wings|nuggets|hot dogs|franks|wieners|hummus|tofu|broth|stock|noodles|ramen|dumplings|waffles|pancake|creamer|eggnog|sparkling|lemonade|kombucha|energy drink|sports drink|gatorade|protein|bar|bars|granola|jerky|olives|pickles|gherkins|relish|cranberry|stuffed|baked|cooked|rotisserie|smoked|cured|seafood|poultry|meat|produce|bakery|dairy)\b/i;
export function foodKind(name) { const n = String(name); if (FOODWORDS.test(n) && !/\b(storage|plush|wrapping|figurine|soap)\b/i.test(n)) return "yes"; if (NONFOOD.test(n)) return "no"; return "maybe"; }
export function matchCatalog(name) { try { const r = itemsInText(String(name)); const c = r.find((x) => CATALOG.some((p) => p.id === x.id)); return c ? c.id : null; } catch (e) { return null; } }

// load this week's ads for your stores in the background (once a day), so the list and coupons know what's on sale
export async function prefetch(stores) {
  try { const c = await flyers(); for (const f of c.flyers.filter((f) => stores.includes(f.store) && live(f))) await flyerItems(f).catch(() => {}); return true; } catch (e) { return false; }
}
export function adDeal(id, stores) { let best = null; for (const st of stores) { const d = S.adDeals && S.adDeals[st] && S.adDeals[st][id]; if (d && Date.parse(d.to) >= now() && (!best || d.price < best.price)) best = Object.assign({ store: st }, d); } return best; }
