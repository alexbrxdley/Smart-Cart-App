// Receipts: photograph a grocery receipt, read it on the phone (Tesseract OCR, nothing is uploaded), match each line to a
// grocery item, and keep those real prices in your own price book for that store. This is how every store gets real prices.
import { S, save, $, $$, esc, toast, sheet, money, CATALOG, BRANDS, STORES, storeById, today, fmtDate, productById, priceInfo, myStores, addInv } from "./core.js";
import { icon } from "./icons.js";
import { pic, storeBadge } from "./art.js";

const TESS = "vendor/tesseract/";
let tessLoading = null;
function loadTess() { if (window.Tesseract) return Promise.resolve(); if (!tessLoading) tessLoading = new Promise((ok, no) => { const s = document.createElement("script"); s.src = TESS + "tesseract.min.js"; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); return tessLoading; }

// read the text in a photo, on the phone (progress: 0..1)
// Tesseract 7 gives words inside blocks > paragraphs > lines
const wordsOf = (d) => d.words || (d.blocks || []).flatMap((b) => (b.paragraphs || []).flatMap((p) => (p.lines || []).flatMap((l) => l.words || [])));
export async function ocr(file, progress = () => {}, o = {}) {
  await loadTess();
  const w = await window.Tesseract.createWorker("eng", 1, { workerPath: TESS + "worker.min.js", corePath: TESS, langPath: TESS, gzip: true, workerBlobURL: false,
    logger: (m) => { if (m.progress != null) progress(m.status === "recognizing text" ? 0.5 + m.progress * 0.5 : m.progress * 0.5); } });
  if (o.sparse) await w.setParameters({ tessedit_pageseg_mode: "11" });   // scattered words (package labels), not lines of a page
  const parts = Array.isArray(file) ? file : [file]; let text = ""; const each = [];
  for (let i = 0; i < parts.length; i++) { const { data } = await w.recognize(parts[i], {}, o.words ? { text: true, blocks: true } : undefined); text += (data.text || "") + "\n"; each.push(data.text || ""); if (parts.length > 1) progress((i + 1) / parts.length);
    // where each word sits (for outlining labels on a photo); o.frames maps each part back to the original picture
    if (o.words) { const f = (o.frames && o.frames[i]) || { ox: 0, oy: 0, sx: 1, sy: 1 }; for (const wd of wordsOf(data)) if (wd.text && wd.bbox) o.words.push({ t: wd.text.toLowerCase(), c: wd.confidence, x0: f.ox + wd.bbox.x0 * f.sx, y0: f.oy + wd.bbox.y0 * f.sy, x1: f.ox + wd.bbox.x1 * f.sx, y1: f.oy + wd.bbox.y1 * f.sy }); } }
  await w.terminate(); return o.each ? each : text;
}
const ABBR = { chkn: "chicken", chk: "chicken", ckn: "chicken", brst: "breast", bnls: "boneless", sknls: "skinless", grd: "ground", gr: "ground", bf: "beef", tky: "turkey", trky: "turkey", mlk: "milk", yog: "yogurt", ygrt: "yogurt", yogrt: "yogurt",
  strwb: "strawberries", strw: "strawberries", stwb: "strawberries", blueb: "blueberries", blub: "blueberries", brd: "bread", wht: "wheat", ww: "whole wheat", pb: "peanut butter", oj: "orange juice", chs: "cheese", shrd: "shredded", mozz: "mozzarella", ched: "cheddar", chdr: "cheddar",
  parm: "parmesan", tort: "tortillas", tortl: "tortillas", pot: "potatoes", pots: "potatoes", grn: "green", let: "lettuce", rom: "romaine", spin: "spinach", avoc: "avocados", avo: "avocados", tom: "tomatoes", toms: "tomatoes", cuc: "cucumbers", cuke: "cucumbers", broc: "broccoli",
  crt: "carrots", crts: "carrots", appl: "apples", aple: "apples", pepr: "pepper", pep: "pepper", butr: "butter", btr: "butter", crm: "cream", pst: "pasta", spag: "spaghetti", rce: "rice", bns: "beans", blk: "black", sal: "salmon", slmn: "salmon", shrmp: "shrimp", bcn: "bacon",
  org: "", lg: "large", lrg: "large", gal: "", dz: "", ea: "", ct: "", oz: "", lb: "", lbs: "", bnna: "bananas", ban: "bananas", bnn: "bananas", banana: "bananas", egg: "eggs", ice: "ice", crmchs: "cream cheese", srcrm: "sour cream", hmus: "hummus", gran: "granola", ot: "oats", oat: "oats",
  pnt: "peanut", ptb: "peanut butter", hny: "honey", syr: "syrup", brth: "broth", veg: "vegetable", vegs: "vegetables", frz: "frozen", frzn: "frozen", pza: "pizza", piz: "pizza", chp: "chips", chps: "chips", ckie: "cookies", ckies: "cookies", cky: "cookies", jrk: "jerky", cof: "coffee", cofe: "coffee" };
const NOT_ITEMS = /\b(sub ?total|total|tax|change|cash|visa|mastercard|debit|credit|amex|balance|tend|payment|approved|savings|you saved|card|auth|ref|terminal|store|thank|items? sold|loyalty|coupon total|bottle dep)\b/i;

export function parseReceipt(text) {
  const lines = text.split(/\n/).map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean), out = [];
  let store = null, total = null, date = null;
  for (const s of STORES) if (new RegExp("\\b" + s.name.replace(/[^A-Za-z ]/g, "").split(" ")[0] + "\\b", "i").test(text.slice(0, 400))) { store = s.id; break; }
  const dm = text.match(/\b(\d{1,2})[\/-](\d{1,2})[\/-](\d{2,4})\b/); if (dm) { const y = dm[3].length === 2 ? "20" + dm[3] : dm[3]; date = y + "-" + dm[1].padStart(2, "0") + "-" + dm[2].padStart(2, "0"); }
  for (const l of lines) {
    const m = l.match(/^(.*?[A-Za-z].*?)\s+\$?(-?\d{1,3}[.,]\d{2})\s*(?:[A-Z]{1,2}|\*|F|T|N)?$/); if (!m) continue;
    const name = m[1].replace(/^\d{4,}\s*/, "").replace(/\s+\d{6,}.*$/, "").trim(), price = +m[2].replace(",", ".");
    if (/\btotal\b/i.test(name) && !/sub/i.test(name)) total = price;
    if (NOT_ITEMS.test(name) || price <= 0 || name.length < 2) continue;
    out.push({ raw: name, price, match: guess(name) });
  }
  return { store, date, total, lines: out };
}
function norm(s) { return s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean).map((w) => ABBR[w] !== undefined ? ABBR[w] : w).join(" ").split(" ").filter((w) => w.length > 1); }
export function guess(raw) {
  const ws = norm(raw); if (!ws.length) return null; let best = null, bs = 0;
  for (const p of CATALOG.concat(BRANDS)) {
    const own = norm((p.brand ? p.brand + " " : "") + p.name), nm = own.concat(p.aldi ? norm(p.aldi.name) : []);
    const eq = (w, n) => n === w || (w.length >= 3 && (n.startsWith(w) || (w.startsWith(n) && n.length >= 4)));
    const got = ws.filter((w) => nm.some((n) => eq(w, n))).length; if (!got) continue;
    const s = got / ws.length + own.filter((n) => ws.some((w) => eq(w, n))).length / own.length;   // covers the receipt line, and the item's own name
    if (s > bs) { bs = s; best = p.id; }
  }
  return bs >= 0.9 ? best : null;
}

// ---------------------------------------------------------------- log a grocery run: store -> receipt photo -> check the items -> saved
// Saves the trip (what you spent, where, what you bought), updates that store's prices, stocks your kitchen, and checks items off your list.
export function logRun(after, o = {}) {
  const st = { store: o.store || null, date: today(), lines: [], total: null, step: o.store ? 2 : 1 };
  const close = sheet(`<div class="run" id="run"></div>`, (sh, cl) => { st.sh = sh; draw(); });
  function draw() {
    const box = $("#run", st.sh); if (!box) return;
    const steps = `<div class="run-steps">${["Store", "Receipt", "Check", "Done"].map((l, i) => `<i class="${i + 1 < st.step ? "done" : i + 1 === st.step ? "on" : ""}">${i + 1 < st.step ? icon("check", 12) : i + 1}</i><span>${l}</span>`).join("")}</div>`;
    if (st.step === 1) {
      const near = S.nearby ? [...new Set(S.nearby.stores.map((x) => x.chain).filter((c) => c !== "local"))] : [];
      const order = [...new Set(myStores().concat(near, STORES.map((s) => s.id)))].map(storeById).filter(Boolean);
      box.innerHTML = steps + `<h2>Where did you shop?</h2><div class="store-grid">${order.map((s) => `<button class="sg" data-s="${s.id}">${storeBadge(s, 44, S.logo)}<span>${esc(s.name)}</span></button>`).join("")}</div>`;
      $$("[data-s]", box).forEach((b) => b.onclick = () => { st.store = b.dataset.s; st.step = 2; draw(); });
    } else if (st.step === 2) {
      const s = storeById(st.store);
      box.innerHTML = steps + `<div class="run-store">${storeBadge(s, 36, S.logo)}<b>${esc(s.name)}</b><button class="link" id="chg">Change</button></div>
        <h2>Snap your receipt</h2><p class="muted">Lay it flat in good light and get the whole thing in. It's read on your phone; nothing is uploaded.</p>
        <label class="btn big file">${icon("camera", 20)} Take a photo of the receipt<input type="file" id="rf" accept="image/*" capture="environment" hidden></label>
        <label class="btn ghost file">${icon("image", 18)} Choose a photo<input type="file" id="rf2" accept="image/*" hidden></label>
        <button class="btn ghost" id="man">${icon("list", 18)} Type the items in instead</button><div id="rs"></div>`;
      $("#chg", box).onclick = () => { st.step = 1; draw(); };
      $("#man", box).onclick = () => { st.step = 3; draw(); };
      const go = async (file) => { const rs = $("#rs", box); rs.innerHTML = `<p class="muted center">Reading your receipt…</p><div class="bar"><i id="rp" style="width:2%;background:var(--green)"></i></div>`;
        try { const r = parseReceipt(await ocr(file, (p) => { const b = $("#rp", box); if (b) b.style.width = Math.round(p * 100) + "%"; }));
          st.lines = r.lines.map((l) => ({ raw: l.raw, price: l.price, id: l.match, qty: 1 })); st.total = r.total; if (r.date) st.date = r.date; if (r.store && !o.store) st.store = r.store;
          if (!st.lines.length) { rs.innerHTML = `<p class="bad">We couldn't find prices on that photo. Try a brighter, flatter photo, or type the items in.</p>`; return; }
          st.step = 3; draw(); } catch (err) { rs.innerHTML = `<p class="bad">Couldn't read that photo. Try again, or type the items in.</p>`; } };
      $("#rf", box).onchange = (e) => e.target.files[0] && go(e.target.files[0]); $("#rf2", box).onchange = (e) => e.target.files[0] && go(e.target.files[0]);
    } else if (st.step === 3) {
      const s = storeById(st.store), sum = st.lines.reduce((t, l) => t + (l.id ? (+l.price || 0) : 0), 0);
      box.innerHTML = steps + `<div class="run-store">${storeBadge(s, 36, S.logo)}<b>${esc(s.name)}</b><input type="date" id="rdt" value="${st.date}"></div>
        <h2>Check your items</h2><p class="small muted">${st.lines.length ? "Fix any match that's wrong, or set it to “not food”." : "Add what you bought and what each cost."}</p>
        <div class="rlines">${st.lines.map((l, i) => { const p = l.id && productById(l.id); return `<div class="rl2${l.id ? "" : " skip"}" data-i="${i}">${pic(p ? (p.img ? p : { id: p.id }) : null, "sm")}
          <div class="rl2-m"><select data-m="${i}"><option value="">Not food / skip</option>${optList()}</select>${l.raw ? `<small>${esc(l.raw)}</small>` : ""}</div>
          <input type="number" step="0.01" inputmode="decimal" data-p="${i}" value="${(+l.price || 0).toFixed(2)}" aria-label="Price"></div>`; }).join("")}</div>
        <div id="addi"></div>
        <div class="run-tot"><span>Items found</span><b>${money(sum)}</b></div>
        <label class="run-tot"><span>Receipt total (with tax)</span><input type="number" step="0.01" inputmode="decimal" id="rtot" value="${st.total != null ? st.total.toFixed(2) : sum.toFixed(2)}"></label>
        <label class="chkrow"><input type="checkbox" id="stock" checked> Add these to my kitchen</label>
        <button class="btn big" id="rsave">Save this grocery run</button>`;
      st.lines.forEach((l, i) => { const sel = $(`[data-m="${i}"]`, box); sel.value = l.id || ""; sel.onchange = () => { l.id = sel.value || null; draw(); }; const pr = $(`[data-p="${i}"]`, box); pr.onchange = () => { l.price = +pr.value || 0; draw(); }; });
      $("#rdt", box).onchange = (e) => st.date = e.target.value || today();
      $("#rtot", box).onchange = (e) => st.total = +e.target.value || null;
      addPicker($("#addi", box), (p) => { st.lines.push({ id: p.id, price: (priceInfo(p, st.store) || {}).price || 0, qty: 1 }); draw(); });
      $("#rsave", box).onclick = () => saveRun($("#stock", box).checked);
    } else {
      const t = st.saved, s = storeById(t.store), cats = {}; for (const it of t.items) { const p = productById(it.id); const c = p ? p.cat : "Other"; cats[c] = (cats[c] || 0) + it.price; }
      const tot = Object.values(cats).reduce((a, b) => a + b, 0) || 1, CC = { "Produce": "#7CC46A", "Meat & Seafood": "#E4533A", "Dairy & Eggs": "#F3D36B", "Bakery & Grains": "#C8955F", "Pantry": "#8A5A3B", "Frozen": "#7FB8E0", "Snacks & Drinks": "#B583D8", "Brands": "#F3B23C", "Other": "#9AA79F" };
      box.innerHTML = steps + `<div class="done-hero">${icon("circle-check", 44)}<h2>Grocery run saved</h2><p class="muted">${esc(s.name)} · ${fmtDate(t.day)}</p></div>
        <div class="stat-grid"><div><b>${money(t.total)}</b><span>spent</span></div><div><b>${t.items.length}</b><span>items</span></div><div><b>${Math.round((cats["Produce"] || 0) / tot * 100)}%</b><span>on produce</span></div><div><b>${st.newPrices}</b><span>prices updated</span></div></div>
        <div class="stack">${Object.entries(cats).map(([c, v]) => `<i style="flex:${v.toFixed(2)};background:${CC[c] || "#9AA79F"}"></i>`).join("")}</div>
        <div class="legend">${Object.entries(cats).sort((a, b) => b[1] - a[1]).map(([c, v]) => `<span><i style="background:${CC[c] || "#9AA79F"}"></i>${c} <b>${money(v)}</b></span>`).join("")}</div>
        <button class="btn big" id="cookb">${icon("chef-hat", 20)} Recipes with what you bought</button><button class="btn ghost" id="fin">Done</button>`;
      $("#fin", box).onclick = () => { close(); after && after(); };
      $("#cookb", box).onclick = () => { close(); after && after("cook"); };
    }
  }
  function saveRun(stock) {
    const items = st.lines.filter((l) => l.id).map((l) => { const p = productById(l.id); return { id: l.id, name: l.raw || (p ? (p.brand ? p.brand + " " : "") + p.name : l.id), price: +l.price || 0, qty: l.qty || 1 }; });
    if (!items.length) return toast("Add at least one item");
    const sum = items.reduce((t, x) => t + x.price, 0), total = st.total || sum, book = S.prices[st.store] = S.prices[st.store] || {}; let n = 0;
    for (const it of items) if (it.price > 0) { book[it.id] = { price: it.price, at: st.date, name: it.name }; n++; }
    const trip = { id: "t" + Date.now(), day: st.date, store: st.store, total: +total.toFixed(2), items, receipt: true, saved: 0 };
    S.spent.push(trip); if (stock) addInv(items, "run");
    const ids = new Set(items.map((x) => x.id)); S.list = S.list.filter((x) => !ids.has(x.id)); save();
    st.saved = trip; st.newPrices = n; st.step = 4; draw();
  }
  function optList() { if (!optList.c) optList.c = CATALOG.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("") + `<optgroup label="Brands">` + BRANDS.map((b) => `<option value="${b.id}">${esc(b.brand + " " + b.name)}</option>`).join("") + `</optgroup>`; return optList.c; }
}
// a small "add an item" search over groceries and brands
export function addPicker(box, onPick, label = "Add an item") {
  box.innerHTML = `<div class="addpick"><span>${icon("plus", 18)}</span><input class="search" placeholder="${esc(label)}" id="apq"></div><div id="apr"></div>`;
  const q = $("#apq", box), r = $("#apr", box);
  q.oninput = () => { const v = q.value.trim().toLowerCase(); if (v.length < 2) { r.innerHTML = ""; return; }
    const hits = CATALOG.filter((p) => p.name.toLowerCase().includes(v)).concat(BRANDS.filter((b) => (b.brand + " " + b.name).toLowerCase().includes(v))).slice(0, 6);
    r.innerHTML = hits.map((p) => `<button class="meal" data-id="${p.id}">${pic(p.img ? p : { id: p.id }, "sm")}<span><b>${esc((p.brand ? p.brand + " " : "") + p.name)}</b></span>${icon("plus", 18)}</button>`).join("") || `<p class="small muted">No match.</p>`;
    $$("[data-id]", r).forEach((b) => b.onclick = () => { onPick(productById(b.dataset.id)); q.value = ""; r.innerHTML = ""; }); };
}
export function priceBook(box, redraw) {
  const stores = Object.keys(S.prices).filter((k) => Object.keys(S.prices[k]).length);
  box.innerHTML = stores.length ? stores.map((sid) => { const b = S.prices[sid]; return `<section class="card"><div class="card-h"><span class="row-i">${storeBadge(storeById(sid), 28, S.logo)}<b>${esc(storeById(sid).name)}</b></span><span class="small muted">${Object.keys(b).length} prices</span></div>
    ${Object.entries(b).map(([id, x]) => { const p = productById(id); return `<div class="ln">${pic(p ? (p.img ? p : { id: p.id }) : null, "xs")}<span class="grow">${esc(p ? (p.brand ? p.brand + " " : "") + p.name : id)}<small class="muted"> ${esc(x.name)} · ${fmtDate(x.at)}</small></span><b>${money(x.price)}</b><button class="x" data-s="${sid}" data-id="${esc(id)}" aria-label="Remove">${icon("x", 16)}</button></div>`; }).join("")}</section>`; }).join("")
    : `<div class="empty-state">${icon("receipt", 40)}<p>No prices yet. Every grocery run you log adds that store's real prices.</p></div>`;
  $$(".x", box).forEach((b) => b.onclick = () => { delete S.prices[b.dataset.s][b.dataset.id]; save(); redraw(); });
}
