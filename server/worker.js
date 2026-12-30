// Smart Cart data server: a free Cloudflare Worker that keeps the API keys secret and caches answers.
//   /kroger/locations?zip=12206           Kroger-family stores near a ZIP (Kroger, Ralphs, Fred Meyer, Smith's, Harris Teeter, King Soopers...)
//   /kroger/products?term=milk&locationId=  live shelf prices (regular and sale) at that store
//   /fdc/search?q=oreo&type=Branded         USDA FoodData Central search (Branded = the label on the package)
//   /fdc/food/2345678                       one USDA food, every nutrient
//   /push/key                               the public key the app subscribes to push with
//   POST /push/schedule {sub, times}        save a phone's push subscription and when its reminders are due
// Secrets (Cloudflare dashboard > Workers > your worker > Settings > Variables and Secrets):
//   KROGER_CLIENT_ID, KROGER_CLIENT_SECRET (developer.kroger.com), FDC_KEY (api.data.gov/signup)
//   POST /ai/vision {task, image}         what's in a fridge photo / a meal photo (Cal AI-style) / a nutrition label, as JSON
//   POST /ai/text {task, text, ...}       a meal you describe in words, fixes to a meal, recipes from what you have
// AI (optional, pick one): bind Workers AI as AI (free daily allowance, Llama 4 Scout), or add a secret OPENAI_API_KEY
// (most accurate, gpt-4.1-mini) or GROQ_API_KEY (fast, free tier, Llama 4 Scout). Keys stay on Cloudflare.
//   POST /auth/signup|login|logout|reset-start|reset|delete, GET /me   Smart Cart accounts (needs CC_KV)
//   GET|PUT /sync                         back up and restore everything in the app, across phones
//   POST /pro/checkout {plan}, POST /pro/portal, POST /stripe/webhook   Smart Cart Pro subscriptions with Stripe
// Accounts and Pro (optional): CC_KV for storage; STRIPE_SECRET_KEY, STRIPE_PRICE_MONTHLY, STRIPE_PRICE_YEARLY, STRIPE_WEBHOOK_SECRET,
// APP_URL (your site's address) for Pro; RESEND_API_KEY and MAIL_FROM for password-reset emails. FREE_AI_PER_DAY (default 5).
// Reminders (optional): bind a KV namespace as CC_KV and add a Cron Trigger "*/5 * * * *". The push keys are made and kept
// in KV by the worker itself; nothing to paste. Pushes carry no data: the phone's app works out what to show.
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Authorization" };
let token = null, tokenExp = 0;

export default {
  scheduled(ev, env, ctx) { ctx.waitUntil(scheduled(ev, env, ctx)); },
  async fetch(req, env, ctx) {
    if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
    // (reached as smart-cart-app.com/api/... through the website's worker, or straight at its own workers.dev address)
    const url = new URL(req.url), p = url.pathname.replace(/^\/api(?=\/|$)/, "") || "/", q = url.searchParams;
    try {
      if (p === "/" || p === "/health") return json({ ok: true, kroger: !!(env.KROGER_CLIENT_ID && env.KROGER_CLIENT_SECRET), usda: !!env.FDC_KEY, push: !!env.CC_KV, families: !!env.CC_KV, ai: aiName(env), accounts: !!env.CC_KV, pro: !!(env.CC_KV && env.STRIPE_SECRET_KEY) });
      if (p === "/push/key") { if (!env.CC_KV) return json({ error: "Reminders need a KV namespace bound as CC_KV" }, 501); return json({ key: (await vapid(env)).pub }); }
      if (p === "/push/schedule" && req.method === "POST") {
        if (!env.CC_KV) return json({ error: "Reminders need a KV namespace bound as CC_KV" }, 501);
        const b = await req.json(); if (!b.sub || !b.sub.endpoint || !/^https:\/\//.test(b.sub.endpoint)) return json({ error: "bad subscription" }, 400);
        const times = (b.times || []).filter((t) => typeof t === "number" && t > Date.now() - 6e5 && t < Date.now() + 9 * 864e5).sort((x, y) => x - y).slice(0, 80);
        const id = await sha(b.sub.endpoint); await env.CC_KV.put("sub:" + id, JSON.stringify({ sub: b.sub, times }), { expirationTtl: 30 * 86400 }); return json({ ok: true, n: times.length }); }
      if (p.startsWith("/auth/") || p === "/me" || p === "/sync" || p.startsWith("/pro/") || p === "/stripe/webhook") { if (!env.CC_KV) return json({ error: "Accounts need a KV namespace bound as CC_KV (see the README)" }, 501); const [o, st] = await account(p, req, env); return json(o, st || 200); }
      if ((p === "/ai/vision" || p === "/ai/text") && req.method === "POST") { const lim = await aiAllowed(req, env); if (lim) return json(lim, 402); if (!aiName(env)) return json({ error: "AI isn't set up on your server yet (see the README: Workers AI binding or an API key)" }, 501);
        const b = await req.json(); if (p === "/ai/vision" && !photoOK(String(b.image || ""))) return json({ error: "That file isn't a photo we can read. Use a JPG, PNG or WebP under 3 MB." }, 415); return json(await ai(p.slice(4), b, env)); }
      if (p.startsWith("/family/") && req.method === "POST") { if (!env.CC_KV) return json({ error: "Families need a KV namespace bound as CC_KV (see the README)" }, 501); return json(...await family(p.slice(8), await req.json(), env)); }
      // answers are cached at the edge (stores for a day, prices for an hour, foods for a week)
      const cache = caches.default, key = new Request(url.toString(), { method: "GET" });
      const hit = await cache.match(key); if (hit) return hit;
      let res;
      if (p === "/kroger/locations") {
        const zip = (q.get("zip") || "").replace(/\D/g, "").slice(0, 5); if (zip.length !== 5) return json({ error: "zip" }, 400);
        res = await kroger(env, `/v1/locations?filter.zipCode.near=${zip}&filter.radiusInMiles=${Math.min(50, +q.get("radius") || 15)}&filter.limit=${Math.min(50, +q.get("limit") || 20)}`);
        res = json({ stores: (res.data || []).map((s) => ({ id: s.locationId, chain: s.chain, name: s.name, address: s.address, lat: s.geolocation && s.geolocation.latitude, lon: s.geolocation && s.geolocation.longitude, phone: s.phone, hours: s.hours && s.hours.open24 ? "Open 24 hours" : null })) }, 200, 86400);
      } else if (p === "/kroger/products") {
        const term = (q.get("term") || "").slice(0, 80), loc = (q.get("locationId") || "").replace(/\D/g, "").slice(0, 10); if (!term || !loc) return json({ error: "term and locationId" }, 400);
        res = await kroger(env, `/v1/products?filter.term=${encodeURIComponent(term)}&filter.locationId=${loc}&filter.limit=${Math.min(50, +q.get("limit") || 12)}`);
        res = json({ at: new Date().toISOString(), products: (res.data || []).map((x) => { const it = (x.items || [])[0] || {}; const img = ((x.images || []).find((i) => i.perspective === "front") || (x.images || [])[0] || {}).sizes || [];
          return { upc: x.upc, name: x.description, brand: x.brand, size: it.size, price: it.price ? it.price.regular : null, sale: it.price && it.price.promo ? it.price.promo : null, perLb: it.soldBy === "WEIGHT", stock: it.inventory ? it.inventory.stockLevel : null, aisle: (x.aisleLocations || [])[0] ? x.aisleLocations[0].description : null, image: (img.find((s) => s.size === "medium") || img[0] || {}).url || null, cats: x.categories }; }) }, 200, 3600);
      } else if (p === "/fdc/search") {
        if (!env.FDC_KEY) return json({ error: "FDC_KEY not set" }, 501);
        const type = ["Branded", "Foundation", "SR Legacy", "Survey (FNDDS)"].includes(q.get("type")) ? q.get("type") : "Branded";
        res = await fetch(`https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${env.FDC_KEY}&query=${encodeURIComponent((q.get("q") || "").slice(0, 80))}&dataType=${encodeURIComponent(type)}&pageSize=${Math.min(50, +q.get("n") || 25)}`);
        res = json(await res.json(), res.status, 604800);
      } else if (p.startsWith("/fdc/food/")) {
        if (!env.FDC_KEY) return json({ error: "FDC_KEY not set" }, 501);
        res = await fetch(`https://api.nal.usda.gov/fdc/v1/food/${p.split("/").pop().replace(/\D/g, "")}?api_key=${env.FDC_KEY}`);
        res = json(await res.json(), res.status, 604800);
      } else return json({ error: "not found" }, 404);
      if (res.status === 200) ctx.waitUntil(cache.put(key, res.clone()));
      return res;
    } catch (e) { return json({ error: String(e && e.message || e) }, 502); }
  }
};

async function kroger(env, path) {
  if (!env.KROGER_CLIENT_ID || !env.KROGER_CLIENT_SECRET) throw new Error("Kroger keys not set");
  if (!token || Date.now() > tokenExp) {
    const r = await fetch("https://api.kroger.com/v1/connect/oauth2/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Authorization: "Basic " + btoa(env.KROGER_CLIENT_ID + ":" + env.KROGER_CLIENT_SECRET) }, body: "grant_type=client_credentials&scope=product.compact" });
    const j = await r.json(); if (!j.access_token) throw new Error("Kroger sign-in failed"); token = j.access_token; tokenExp = Date.now() + (j.expires_in - 60) * 1000;
  }
  const r = await fetch("https://api.kroger.com" + path, { headers: { Authorization: "Bearer " + token, Accept: "application/json" } });
  if (!r.ok) throw new Error("Kroger " + r.status); return r.json();
}
// ---------------------------------------------------------------- reminders: every 5 minutes, wake the phones that have something due
async function scheduled(ev, env, ctx) {
  if (!env.CC_KV) return; const now = Date.now(), keys = await vapid(env); let cursor;
  do { const l = await env.CC_KV.list({ prefix: "sub:", cursor }); cursor = l.list_complete ? null : l.cursor;
    for (const k of l.keys) { const v = JSON.parse(await env.CC_KV.get(k.name) || "null"); if (!v) continue; const due = v.times.filter((t) => t <= now + 60000);
      if (!due.length) continue; const r = await push(v.sub, keys).catch(() => ({ status: 0 }));
      if (r.status === 404 || r.status === 410) { await env.CC_KV.delete(k.name); continue; }                     // the phone unsubscribed
      v.times = v.times.filter((t) => t > now + 60000); await env.CC_KV.put(k.name, JSON.stringify(v), { expirationTtl: 30 * 86400 }); } } while (cursor);
}
// an empty Web Push (no payload, so no encryption needed), signed with VAPID (RFC 8292)
async function push(sub, keys) {
  const aud = new URL(sub.endpoint).origin, head = b64u(JSON.stringify({ typ: "JWT", alg: "ES256" })), body = b64u(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "mailto:reminders@cartchart.app" }));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, keys.priv, new TextEncoder().encode(head + "." + body));
  return fetch(sub.endpoint, { method: "POST", headers: { TTL: "3600", Urgency: "normal", "Content-Length": "0", Authorization: `vapid t=${head}.${body}.${b64u(sig)}, k=${keys.pub}` } });
}
let VK = null;
async function vapid(env) {
  if (VK) return VK; let k = JSON.parse(await env.CC_KV.get("vapid") || "null");
  if (!k) { const p = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    k = { jwk: await crypto.subtle.exportKey("jwk", p.privateKey), pub: b64u(await crypto.subtle.exportKey("raw", p.publicKey)) }; await env.CC_KV.put("vapid", JSON.stringify(k)); }
  VK = { pub: k.pub, priv: await crypto.subtle.importKey("jwk", k.jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]) }; return VK;
}
function b64u(x) { const b = typeof x === "string" ? new TextEncoder().encode(x) : new Uint8Array(x); let s = ""; for (const c of b) s += String.fromCharCode(c); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
async function sha(s) { return [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join(""); }
// ---------------------------------------------------------------- accounts, backup, Pro, referrals
// The app sends a key it derived from your password on the phone (PBKDF2, 210,000 rounds); the server stores only a salted hash of
// that key, so your password never leaves the phone. Sessions are random tokens kept 90 days.
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const sha256 = async (s) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
const uidOf = (email) => sha256("cc-user:" + String(email).trim().toLowerCase());
const DAY = 864e5, SESS = { expirationTtl: 365 * 86400 };   // a year, renewed each time the app opens (/me): you stay signed in
async function session(req, env) { const t = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, ""); if (!/^[0-9a-f]{40,}$/.test(t)) return null; const uid = await env.CC_KV.get("sess:" + t); if (!uid) return null; const u = JSON.parse(await env.CC_KV.get("user:" + uid) || "null"); return u ? { uid, u, t } : null; }
const proOf = (u) => { const until = Math.max(u.proUntil || 0, u.bonusUntil || 0), active = u.subStatus === "active" || u.subStatus === "trialing" || until > Date.now(); return { active, until: until || null, plan: u.plan || (until ? "bonus" : null), sub: u.subStatus || null }; };
const pub = (u) => ({ email: u.email, name: u.name, created: u.created, pro: proOf(u), ref: u.ref, refCount: u.refCount || 0 });
// wrong passwords and codes are counted: after a few, that person (and later that account) has to wait
const WAIT = 900;
const whoIs = async (req, uid) => [["try:" + uid + ":" + (await sha256("ip" + (req.headers.get("CF-Connecting-IP") || "x"))).slice(0, 16), 6], ["try:" + uid, 40]];
async function blocked(K, keys) { for (const [k, max] of keys) if (+(await K.get(k) || 0) >= max) return [{ error: "Too many tries. Wait 15 minutes, then try again." }, 429]; return null; }
const miss = (K, keys) => Promise.all(keys.map(async ([k]) => K.put(k, String(+(await K.get(k) || 0) + 1), { expirationTtl: WAIT })));
// a photo has to really be a photo (by its own first bytes, not its name) and no bigger than 3 MB
function photoOK(s) { const m = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(s); if (!m || m[2].length > 4e6) return false; let h; try { h = atob(m[2].slice(0, 24)); } catch (e) { return false; }
  return h.startsWith("\xFF\xD8\xFF") || h.startsWith("\x89PNG\r\n\x1a\n") || (h.startsWith("RIFF") && h.slice(8, 12) === "WEBP"); }
async function account(p, req, env) {
  if (p === "/stripe/webhook") return stripeHook(req, env);
  const K = env.CC_KV, b = req.method === "POST" || req.method === "PUT" ? await req.json().catch(() => ({})) : {};
  const putU = (uid, u) => K.put("user:" + uid, JSON.stringify(u));
  if (p === "/auth/signup") { const email = String(b.email || "").trim().toLowerCase(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return [{ error: "Enter a real email address" }, 400]; if (!/^[0-9a-f]{64}$/.test(b.key || "")) return [{ error: "bad key" }, 400];
    const uid = await uidOf(email); if (await K.get("user:" + uid)) return [{ error: "There's already an account with that email. Sign in instead." }, 409];
    const salt = hex(crypto.getRandomValues(new Uint8Array(16))), ref = [...crypto.getRandomValues(new Uint8Array(6))].map((x) => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[x % 31]).join("");
    const u = { email, name: String(b.name || "").slice(0, 40), salt, h: await sha256(salt + b.key), created: Date.now(), ref, refCount: 0, bonusUntil: Date.now() + 7 * DAY };
    // a friend's code: both of you get 14 more days of Pro
    const by = String(b.ref || "").toUpperCase().trim(); if (by) { const rid = await K.get("ref:" + by); if (rid && rid !== uid) { const r = JSON.parse(await K.get("user:" + rid) || "null"); if (r) { r.refCount = (r.refCount || 0) + 1; r.bonusUntil = Math.max(r.bonusUntil || 0, Date.now()) + 14 * DAY; await putU(rid, r); u.bonusUntil += 14 * DAY; u.referredBy = rid; } } }
    await putU(uid, u); await K.put("ref:" + ref, uid); const t = hex(crypto.getRandomValues(new Uint8Array(24))); await K.put("sess:" + t, uid, SESS); return [{ token: t, me: pub(u) }]; }
  if (p === "/auth/login") { const uid = await uidOf(b.email || ""), keys = await whoIs(req, uid), stop = await blocked(K, keys); if (stop) return stop; const u = JSON.parse(await K.get("user:" + uid) || "null"); if (!u || u.h !== await sha256(u.salt + String(b.key || ""))) { await miss(K, keys); return [{ error: "That email and password don't match" }, 401]; }
    const t = hex(crypto.getRandomValues(new Uint8Array(24))); await K.put("sess:" + t, uid, SESS); return [{ token: t, me: pub(u) }]; }
  if (p === "/auth/reset-start") { if (!env.RESEND_API_KEY) return [{ error: "Password reset by email isn't set up on this server yet" }, 501]; const email = String(b.email || "").trim().toLowerCase(), uid = await uidOf(email), sent = +(await K.get("mail:" + uid) || 0);
    if (sent >= 4) return [{ error: "We've sent a few codes already. Check your spam folder, or try again in an hour." }, 429]; await K.put("mail:" + uid, String(sent + 1), { expirationTtl: 3600 });
    if (await K.get("user:" + uid)) { await K.delete("codetry:" + uid); const code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000)); await K.put("reset:" + uid, code, { expirationTtl: 900 });
      await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: "Bearer " + env.RESEND_API_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ from: env.MAIL_FROM || "Smart Cart <onboarding@resend.dev>", to: email, subject: "Your Smart Cart code: " + code, text: "Your Smart Cart password reset code is " + code + ". It works for 15 minutes. If you didn't ask for it, ignore this email." }) }); }
    return [{ ok: true }]; }
  if (p === "/auth/reset") { const uid = await uidOf(b.email || ""), code = await K.get("reset:" + uid), u = JSON.parse(await K.get("user:" + uid) || "null"); if (!u || !code || code !== String(b.code || "").trim() || !/^[0-9a-f]{64}$/.test(b.key || "")) {   // (a six-digit code is thrown away after 5 wrong guesses)
      if (code) { const n = +(await K.get("codetry:" + uid) || 0) + 1; if (n >= 5) { await K.delete("reset:" + uid); await K.delete("codetry:" + uid); return [{ error: "Too many wrong codes. Ask for a new one." }, 429]; } await K.put("codetry:" + uid, String(n), { expirationTtl: WAIT }); }
      return [{ error: "That code isn't right or has expired" }, 400]; }
    u.salt = hex(crypto.getRandomValues(new Uint8Array(16))); u.h = await sha256(u.salt + b.key); await putU(uid, u); await K.delete("reset:" + uid); const t = hex(crypto.getRandomValues(new Uint8Array(24))); await K.put("sess:" + t, uid, SESS); return [{ token: t, me: pub(u) }]; }
  const me = await session(req, env); if (!me) return [{ error: "Sign in again" }, 401];
  if (p === "/auth/logout") { await K.delete("sess:" + me.t); return [{ ok: true }]; }
  if (p === "/me") { await K.put("sess:" + me.t, me.uid, SESS); return [pub(me.u)]; }
  if (p === "/auth/delete") { await K.delete("data:" + me.uid); await K.delete("ref:" + me.u.ref); await K.delete("user:" + me.uid); await K.delete("sess:" + me.t); return [{ ok: true }]; }
  if (p === "/sync") { if (req.method === "GET") { const d = await K.get("data:" + me.uid); return [d ? JSON.parse(d) : { state: null, at: 0 }]; }
    const body = JSON.stringify({ state: b.state, at: +b.at || Date.now() }); if (body.length > 20e6) return [{ error: "too big" }, 413]; await K.put("data:" + me.uid, body); return [{ ok: true, at: +b.at || Date.now() }]; }
  if (p === "/pro/checkout") { if (!env.STRIPE_SECRET_KEY) return [{ error: "Pro isn't set up on this server yet" }, 501];
    const price = b.plan === "yearly" ? env.STRIPE_PRICE_YEARLY : env.STRIPE_PRICE_MONTHLY, app = (env.APP_URL || "").replace(/\/$/, "");
    const f = new URLSearchParams({ mode: "subscription", "line_items[0][price]": price, "line_items[0][quantity]": "1", client_reference_id: me.uid, customer_email: me.u.email, success_url: app + "/#account?pro=1", cancel_url: app + "/#account", "subscription_data[metadata][uid]": me.uid, allow_promotion_codes: "true" });
    if (me.u.customer) { f.delete("customer_email"); f.set("customer", me.u.customer); }
    const r = await fetch("https://api.stripe.com/v1/checkout/sessions", { method: "POST", headers: { Authorization: "Bearer " + env.STRIPE_SECRET_KEY, "Content-Type": "application/x-www-form-urlencoded" }, body: f }); const j = await r.json(); return j.url ? [{ url: j.url }] : [{ error: (j.error && j.error.message) || "Stripe error" }, 502]; }
  if (p === "/pro/portal") { if (!env.STRIPE_SECRET_KEY || !me.u.customer) return [{ error: "No subscription to manage yet" }, 400];
    const r = await fetch("https://api.stripe.com/v1/billing_portal/sessions", { method: "POST", headers: { Authorization: "Bearer " + env.STRIPE_SECRET_KEY, "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ customer: me.u.customer, return_url: (env.APP_URL || "").replace(/\/$/, "") + "/#account" }) }); const j = await r.json(); return j.url ? [{ url: j.url }] : [{ error: "Stripe error" }, 502]; }
  return [{ error: "unknown" }, 404];
}
// Stripe tells the server when someone subscribes, renews or cancels (signature checked with STRIPE_WEBHOOK_SECRET)
async function stripeHook(req, env) {
  const raw = await req.text().catch(() => ""), sig = req.headers.get("Stripe-Signature") || "", parts = Object.fromEntries(sig.split(",").map((x) => x.split("=")));
  if (!env.STRIPE_WEBHOOK_SECRET || !parts.t || !parts.v1) return [{ error: "no signature" }, 400];
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.STRIPE_WEBHOOK_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(parts.t + "." + raw))); if (mac !== parts.v1 || Math.abs(Date.now() / 1000 - +parts.t) > 600) return [{ error: "bad signature" }, 400];
  const ev = JSON.parse(raw), o = ev.data.object, K = env.CC_KV;
  const uid = o.client_reference_id || (o.metadata && o.metadata.uid) || (o.customer && await K.get("cust:" + o.customer)); if (!uid) return [{ ok: true }];
  const u = JSON.parse(await K.get("user:" + uid) || "null"); if (!u) return [{ ok: true }];
  if (ev.type === "checkout.session.completed") { u.customer = o.customer; u.subStatus = "active"; await K.put("cust:" + o.customer, uid); }
  if (/^customer\.subscription\./.test(ev.type)) { u.subStatus = o.status; u.proUntil = (o.current_period_end || (o.items && o.items.data[0] && o.items.data[0].current_period_end) || 0) * 1000; u.plan = o.items && o.items.data[0] && o.items.data[0].price && o.items.data[0].price.recurring && o.items.data[0].price.recurring.interval; }
  await K.put("user:" + uid, JSON.stringify(u)); return [{ ok: true }];
}
// AI is free up to FREE_AI_PER_DAY uses a day per account (or per phone when signed out); unlimited with Pro
async function aiAllowed(req, env) {
  if (!env.CC_KV || !env.STRIPE_SECRET_KEY || env.FREE_AI_PER_DAY === "unlimited") return null;   // limits only once you sell Pro
  const me = await session(req, env); if (me && proOf(me.u).active) return null;
  const who = me ? me.uid : "ip:" + (req.headers.get("CF-Connecting-IP") || "x"), k = "aiuse:" + who + ":" + new Date().toISOString().slice(0, 10), n = +(await env.CC_KV.get(k) || 0), max = +(env.FREE_AI_PER_DAY || 5);
  if (n >= max) return { error: `You've used today's ${max} free AI scans. Smart Cart Pro makes them unlimited.`, pro: true };
  await env.CC_KV.put(k, String(n + 1), { expirationTtl: 2 * 86400 }); return null;
}

// ---------------------------------------------------------------- AI: photos and words to food
const aiName = (env) => env.OPENAI_API_KEY ? "openai" : env.GROQ_API_KEY ? "groq" : env.AI ? "workers-ai" : null;
const JSON_ONLY = "Answer with one JSON object only, no prose, no code fences.";
const PROMPTS = {
  fridge: `You are looking at a photo of a fridge, freezer or pantry. List every distinct food or drink you can actually see. Read the labels: the brand and product name printed on a package tell you exactly what it is (a bottle that says "Hershey's" and "Syrup" is chocolate syrup; "Sweet Baby Ray's" is BBQ sauce). If you can't read a label, name it only from what is clearly visible (a gallon jug of white liquid is milk) and lower the confidence. Never list things that aren't visible, never guess hidden items, and don't list the same package twice.
${JSON_ONLY} Shape: {"items":[{"name":"generic grocery name, e.g. BBQ sauce","brand":"brand if readable or empty","label":"exact text you can read on it, or empty","container":"bottle|jar|jug|carton|box|bag|tub|can|loose|package|other","count":1,"confidence":0.0-1.0,"box":[x0,y0,x1,y1]}]} where box is the item's position in 0-1000 coordinates of the image (x0,y0 top-left).`,
  meal: `You are a nutrition assistant like Cal AI. Look at this photo of a meal or snack. Identify each food on the plate and estimate its weight in grams from the portion size (use the plate, utensils and hands for scale). Include cooking fats and sauces you can see. ${JSON_ONLY}
Shape: {"dish":"short name of the meal","items":[{"name":"food, e.g. grilled chicken breast","usda":"a USDA FoodData Central style description, e.g. Chicken, broiler, breast, meat only, cooked, roasted","grams":0,"kcal":0,"protein":0,"carbs":0,"fat":0,"fiber":0,"confidence":0.0-1.0}],"notes":"one sentence on anything uncertain"} with nutrients for that item's grams. If there is no food in the photo, return {"dish":"","items":[]}.`,
  label: `This is a photo of a Nutrition Facts label (and maybe the package). Read it exactly. ${JSON_ONLY} Shape: {"name":"product name if visible","brand":"","serving":"serving size text","servingG":0,"kcal":0,"fat":0,"sat":0,"trans":0,"chol":0,"na":0,"carb":0,"fib":0,"sug":0,"add":0,"pro":0} all per serving, numbers only.`,
  meal_text: `The user describes what they ate. Break it into foods with realistic gram weights for the amounts given (a "slice of toast" is about 30 g, "2 eggs" about 100 g, a "bowl of cereal" about 40 g plus 240 g milk). ${JSON_ONLY}
Shape: {"dish":"short name","items":[{"name":"","usda":"USDA FoodData Central style description","grams":0,"kcal":0,"protein":0,"carbs":0,"fat":0,"fiber":0,"confidence":0.0-1.0}]}`,
  meal_fix: `Here is a meal estimate as JSON and the user's correction. Apply the correction (change foods, amounts or add/remove items) and return the full corrected estimate in the same JSON shape. ${JSON_ONLY}`,
  recipe: `You are a creative home cook and dietitian. Invent 3 recipes using mainly the ingredients the user has (pantry staples like oil, salt, pepper and spices are fine). Respect every restriction exactly. Fit the user's goal. Keep steps short and practical. ${JSON_ONLY}
Shape: {"recipes":[{"name":"","minutes":0,"servings":1,"uses":["ingredients from the list"],"extra":["anything else needed"],"steps":["..."],"kcal":0,"protein":0,"why":"one line on why it fits the goal"}]}`
};
async function ai(kind, b, env) {
  const task = String(b.task || ""), sys = PROMPTS[task]; if (!sys) return { error: "unknown task" };
  let user = kind === "vision" ? "Here is the photo." : String(b.text || "").slice(0, 4000);
  if (task === "meal_fix") user = "Estimate: " + JSON.stringify(b.estimate || {}).slice(0, 6000) + "\nCorrection: " + String(b.text || "").slice(0, 1000);
  if (task === "recipe") user = "Ingredients I have: " + String(b.text || "").slice(0, 2000) + "\nRestrictions: " + String(b.restrictions || "none") + "\nGoal: " + String(b.goal || "eat well") + "\nTools: " + String(b.tools || "stove, oven, microwave");
  const img = kind === "vision" ? String(b.image || "") : null;
  if (img && (!/^data:image\/(jpeg|png|webp);base64,/.test(img) || img.length > 4e6)) return { error: "send a JPEG, PNG or WebP under 3 MB as a data URL" };
  const content = img ? [{ type: "text", text: user }, { type: "image_url", image_url: { url: img } }] : user;
  const messages = [{ role: "system", content: sys }, { role: "user", content }];
  let text = "";
  if (env.OPENAI_API_KEY || env.GROQ_API_KEY) {
    const openai = !!env.OPENAI_API_KEY, url = openai ? "https://api.openai.com/v1/chat/completions" : "https://api.groq.com/openai/v1/chat/completions";
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + (openai ? env.OPENAI_API_KEY : env.GROQ_API_KEY) },
      body: JSON.stringify({ model: openai ? (env.OPENAI_MODEL || "gpt-4.1-mini") : "meta-llama/llama-4-scout-17b-16e-instruct", messages, temperature: 0.2, max_tokens: 1800, response_format: { type: "json_object" } }) });
    const j = await r.json(); if (!r.ok) return { error: (j.error && j.error.message) || "AI error " + r.status }; text = j.choices[0].message.content;
  } else {
    const r = await env.AI.run("@cf/meta/llama-4-scout-17b-16e-instruct", { messages, max_tokens: 1800, temperature: 0.2 });
    text = typeof r.response === "string" ? r.response : JSON.stringify(r.response || r);
  }
  try { const s = text.indexOf("{"), e = text.lastIndexOf("}"); return Object.assign(JSON.parse(text.slice(s, e + 1)), { by: aiName(env) }); } catch (e) { return { error: "The AI's answer wasn't readable. Try again.", raw: text.slice(0, 400) }; }
}

// ---------------------------------------------------------------- families
// fam:<id> = { name, code, members: { <mid>: { name, kcal, protein, extra, restrictions, dislikes, needs, got, at, tok (sha of the member's token) } } }
// code:<CODE> = <id>. Anyone with the 6-letter code can join, so share it like a house key. Kept 180 days after the last sync.
const FTTL = { expirationTtl: 180 * 86400 }, rnd = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, "0")).join("");
const CODE_AB = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function clean(m) { const s = (v, n) => String(v || "").slice(0, n), arr = (a, n) => (Array.isArray(a) ? a : []).slice(0, n);
  return { name: s(m.name, 40) || "Someone", kcal: +m.kcal || null, protein: +m.protein || null, extra: arr(m.extra, 8).map((x) => ({ name: s(x.name, 40), kind: x.kind === "kid" ? "kid" : "adult" })),
    restrictions: arr(m.restrictions, 20).map((x) => s(x, 30)), dislikes: arr(m.dislikes, 60).map((x) => s(x, 60)),
    needs: arr(m.needs, 150).map((n) => ({ id: s(n.id, 80), name: s(n.name, 120), qty: Math.max(1, Math.min(99, +n.qty || 1)), got: !!n.got, p: n.p ? { id: s(n.p.id, 80), name: s(n.p.name, 120), brand: s(n.p.brand, 60), img: /^https:\/\//.test(n.p.img || "") ? s(n.p.img, 300) : "", cat: s(n.p.cat, 30) } : null })),
    got: arr(m.got, 150).map((g) => ({ id: s(g.id, 80), for: s(g.for, 40) })), at: Date.now() }; }
const view = (f) => ({ name: f.name, code: f.code, members: Object.entries(f.members).map(([mid, m]) => Object.assign({ mid }, m, { tok: undefined })) });
async function family(op, b, env) {
  const K = env.CC_KV, load = async (id) => JSON.parse(await K.get("fam:" + id) || "null");
  if (op === "create") { let code; do { code = [...crypto.getRandomValues(new Uint8Array(6))].map((x) => CODE_AB[x % CODE_AB.length]).join(""); } while (await K.get("code:" + code));
    const id = rnd(12), mid = rnd(6), token = rnd(16), f = { name: String(b.name || "Our family").slice(0, 40), code, members: { [mid]: Object.assign(clean(b.member || {}), { tok: await sha(token) }) } };
    await K.put("fam:" + id, JSON.stringify(f), FTTL); await K.put("code:" + code, id, FTTL); return [{ id, code, mid, token, name: f.name }]; }
  if (op === "join") { const id = await K.get("code:" + String(b.code || "").toUpperCase()); const f = id && await load(id); if (!f) return [{ error: "No family has that code. Check the letters with whoever shared it." }, 404];
    if (Object.keys(f.members).length >= 12) return [{ error: "That family is full (12 people)." }, 409];
    const mid = rnd(6), token = rnd(16); f.members[mid] = Object.assign(clean(b.member || {}), { tok: await sha(token) }); await K.put("fam:" + id, JSON.stringify(f), FTTL); await K.put("code:" + f.code, id, FTTL); return [{ id, code: f.code, mid, token, name: f.name }]; }
  const f = await load(b.id), m = f && f.members[b.mid]; if (!m || m.tok !== await sha(String(b.token || ""))) return [{ error: "You're not in that family anymore." }, 403];
  if (op === "sync") { f.members[b.mid] = Object.assign(clean(b.member || {}), { tok: m.tok }); await K.put("fam:" + b.id, JSON.stringify(f), FTTL); await K.put("code:" + f.code, b.id, FTTL); return [view(f)]; }
  if (op === "leave") { delete f.members[b.mid]; if (Object.keys(f.members).length) await K.put("fam:" + b.id, JSON.stringify(f), FTTL); else { await K.delete("fam:" + b.id); await K.delete("code:" + f.code); } return [{ ok: true }]; }
  return [{ error: "unknown" }, 404];
}

function json(o, status = 200, maxAge = 0) { return new Response(JSON.stringify(o), { status, headers: Object.assign({ "Content-Type": "application/json", "Cache-Control": maxAge ? `public, max-age=${maxAge}` : "no-store" }, CORS) }); }
