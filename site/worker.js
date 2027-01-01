// smart-cart-app.com: the website's own small Worker. /api/* goes to Smart Cart's data server (the API service binding in
// wrangler.jsonc); www. goes to the bare address; everything else is a file from this repository (the landing page, the
// web view at /account, the app at /app/).
// /api/food/<barcode> is answered here: one address the app asks for a scanned food. This Worker asks Open Food Facts and USDA
// (through the data server, which has the key) at the same time, and keeps what it finds for a week, so the phone never depends
// on reaching either of them itself. -> { off, usda, down }   (down: nobody answered)
const FH = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type, Authorization", "Content-Type": "application/json" };
const FIELDS = "code,product_name,brands,quantity,product_quantity,product_quantity_unit,serving_size,serving_quantity,nutriments,allergens_tags,nutriscore_grade,nova_group,image_front_small_url,ingredients_text_en,ingredients_text,labels_tags,additives_tags,categories_tags,nutrition_data_per";
const bare = (c) => String(c || "").replace(/\D/g, "").replace(/^0+/, "");
async function off(code) {
  let err = null;
  for (const host of ["world", "us", "world"]) {
    try {
      const r = await fetch(`https://${host}.openfoodfacts.org/api/v2/product/${code}.json?fields=${FIELDS}`, { headers: { "User-Agent": "SmartCart/1.0 (https://smart-cart-app.com/support)", Accept: "application/json" }, signal: AbortSignal.timeout(6000) });
      if (r.ok || r.status === 404) { const j = await r.json(); if (j.status === 1 && j.product && j.product.product_name) return j.product; return null; }
      err = new Error("off " + r.status);
    } catch (e) { err = e; }
  }
  throw err;
}
async function usda(code, env, url) {
  if (!env.API) throw new Error("no data server");
  const b = bare(code), q = [...new Set([12, 13, 14].map((n) => b.padStart(n, "0")))].join(" ");
  const r = await env.API.fetch(new Request(`${url.origin}/api/fdc/search?type=Branded&n=10&q=${encodeURIComponent(q)}`, { signal: AbortSignal.timeout(7000) })); if (!r.ok) throw new Error("usda " + r.status);
  return ((await r.json()).foods || []).find((f) => bare(f.gtinUpc) === b) || null;
}
async function food(code, env, ctx, url) {
  const key = new Request(`${url.origin}/api/food/${bare(code) || "0"}?v=1`), cache = globalThis.caches && caches.default, hit = cache && await cache.match(key); if (hit) return hit;
  const [a, b] = await Promise.allSettled([off(bare(code).padStart(bare(code).length <= 8 ? 8 : 13, "0")), usda(code, env, url)]);
  const out = { off: a.status === "fulfilled" ? a.value : null, usda: b.status === "fulfilled" ? b.value : null, down: a.status === "rejected" && b.status === "rejected" }, found = !!(out.off || out.usda);
  const res = new Response(JSON.stringify(out), { headers: Object.assign({ "Cache-Control": found ? "public, max-age=604800" : "no-store" }, FH) });
  if (found && cache) ctx.waitUntil(cache.put(key, res.clone())); return res;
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
