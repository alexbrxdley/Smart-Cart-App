// smart-cart-app.com: the website's own small Worker. /api/* goes to Smart Cart's data server (the API service binding in
// wrangler.jsonc); www. goes to the bare address; everything else is a file from this repository (the landing page, the
// web view at /account, the app at /app/).
// /api/food/<barcode> is answered here: one address the app asks for a scanned food. This Worker asks Open Food Facts (twice: its main address and its search) and USDA
// (through the data server, which has the key) at the same time, and keeps what it finds for a week, so the phone never depends
// on reaching either of them itself. -> { off, usda, down }   (down: nobody answered)
const FH = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type, Authorization", "Content-Type": "application/json" };
const FIELDS = "code,product_name,brands,quantity,product_quantity,product_quantity_unit,serving_size,serving_quantity,nutriments,allergens_tags,nutriscore_grade,nova_group,image_front_small_url,ingredients_text_en,ingredients_text,labels_tags,additives_tags,categories_tags,nutrition_data_per";
const bare = (c) => String(c || "").replace(/\D/g, "").replace(/^0+/, "");
const AG = { "User-Agent": "SmartCart/1.0 (https://smart-cart-app.com/support)", Accept: "application/json" }, wait = (ms, v) => new Promise((r) => setTimeout(r, ms, v));
async function off(code) {
  let err = null;
  for (const host of ["world", "us"]) {
    try {
      const r = await fetch(`https://${host}.openfoodfacts.org/api/v2/product/${code}.json?fields=${FIELDS}`, { headers: AG, signal: AbortSignal.timeout(12000) });
      if (r.ok || r.status === 404) { const j = await r.json(); if (j.status === 1 && j.product && j.product.product_name) return j.product; return null; }
      err = new Error("off " + r.status);
    } catch (e) { err = e; }
  }
  throw err;
}
// Open Food Facts' search runs on other computers, and answers in a fifth of a second even when the main one takes a minute. It
// has the whole label but the allergens, so those are read from the ingredients, as for USDA's labels.
const ALLERGENS = [["en:milk", /\b(milk|whey|casein\w*|cheese|cream|yogurt|lactose|ghee)\b|(?<!peanut |almond |cashew |cocoa |shea |nut )\bbutter\b/i], ["en:eggs", /\beggs?\b|albumen/i], ["en:gluten", /wheat|barley|\brye\b|\bmalt|semolina|spelt|farro/i], ["en:soybeans", /\bsoy/i], ["en:peanuts", /peanut/i],
  ["en:nuts", /almond|cashew|walnut|pecan|pistachio|hazelnut|macadamia|brazil nut|pine nut|tree nut/i], ["en:sesame-seeds", /sesame|tahini/i], ["en:crustaceans", /shrimp|crab|lobster/i], ["en:molluscs", /clam|oyster|scallop|mussel|shellfish|squid/i], ["en:fish", /\bfish\b|salmon|tuna|anchov|\bcod\b|tilapia|pollock|sardine/i]];
async function quick(code) {
  const r = await fetch(`https://search.openfoodfacts.org/search?q=code%3A${code}&page_size=1&fields=${FIELDS}`, { headers: AG, signal: AbortSignal.timeout(7000) }); if (!r.ok) throw new Error("search " + r.status);
  const p = ((await r.json()).hits || [])[0]; if (!p || bare(p.code) !== bare(code) || !p.product_name) return null;
  const ing = [p.ingredients_text_en, p.ingredients_text].filter(Boolean).join(" ");
  p.brands = [].concat(p.brands || []).map((x) => String(x).replace(/^[a-z]{2}:/, "").replace(/(^|[\s-])([a-z])/g, (m, x1, x2) => x1 + x2.toUpperCase())).join(","); if (!p.allergens_tags) { p.allergens_tags = ALLERGENS.filter((x) => x[1].test(ing)).map((x) => x[0]); p.no_allergens = !ing; } delete p._score; return p;
}
async function usda(code, env, url) {
  if (!env.API) throw new Error("no data server");
  const b = bare(code), q = [...new Set([12, 13, 14].map((n) => b.padStart(n, "0")))].join(" ");
  const r = await env.API.fetch(new Request(`${url.origin}/api/fdc/search?type=Branded&n=10&q=${encodeURIComponent(q)}`, { signal: AbortSignal.timeout(7000) })); if (!r.ok) throw new Error("usda " + r.status);
  return ((await r.json()).foods || []).find((f) => bare(f.gtinUpc) === b) || null;
}
// Everyone is asked at once and the first good answer is sent: nobody waits for a database that's slow today.
async function food(code, env, ctx, url) {
  const c = bare(code), key = new Request(`${url.origin}/api/food/${c || "0"}?v=2`), cache = globalThis.caches && caches.default, hit = cache && await cache.match(key); if (hit) return hit;
  const full = c.padStart(c.length <= 8 ? 8 : 13, "0"), got = {}, run = (k, p) => p.then((v) => { got[k] = v; return v; }, () => { got[k] = undefined; return undefined; });
  const main = run("main", off(full)), fast = run("fast", quick(full)), fed = run("fed", usda(code, env, url));
  const first = (ps) => new Promise((ok) => { let n = ps.length; ps.forEach((p) => p.then((v) => { if (v) ok(v); else if (!--n) ok(null); })); });
  // (their search and USDA both say they don't have it: the slow one gets four more seconds to say otherwise)
  const nope = Promise.all([fast, fed]).then(([x, y]) => x === null && y === null ? wait(4000, null) : new Promise(() => {}));
  const v = await Promise.race([first([main, fast, fed]), nope, wait(15000, null)]);
  if (v && !got.main) await Promise.race([main, wait(got.fast ? 500 : 900)]);              // (a moment for the fullest label, and the picture)
  if (v && !got.main && !got.fast) await Promise.race([fast, wait(900)]);
  const pack = () => { const o = got.main || got.fast || null, out = { off: o, usda: got.fed || null, down: !o && !got.fed && !("main" in got && got.main === null) && !("fast" in got && got.fast === null) }; return new Response(JSON.stringify(out), { headers: Object.assign({ "Cache-Control": !o && !got.fed ? "no-store" : `public, max-age=${got.main ? 604800 : 3600}` }, FH) }); };
  const res = pack(), found = !!(got.main || got.fast || got.fed), had = !!got.main;
  if (found && cache) { const keep = cache.put(key, res.clone()); ctx.waitUntil(had ? keep : Promise.all([keep, main]).then(() => got.main && cache.put(key, pack())).catch(() => {})); } return res;
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.hostname.startsWith("www.")) { url.hostname = url.hostname.slice(4); return Response.redirect(url.toString(), 301); }
    const fm = /^\/api\/food\/(\d{6,14})$/.exec(url.pathname);
    if (fm && (req.method === "GET" || req.method === "OPTIONS")) return req.method === "OPTIONS" ? new Response(null, { headers: FH }) : food(fm[1], env, ctx, url);
    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      if (!env.API) return new Response(JSON.stringify({ error: "The data server isn't connected yet (wrangler.jsonc → services)." }), { status: 503, headers: { "Content-Type": "application/json" } });
      return env.API.fetch(req);
    }
    return env.ASSETS.fetch(req);
  }
};
