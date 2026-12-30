// Foods: a searchable database of every market's foods, ranked the ways that matter for your goal:
// protein per calorie (lean protein), protein per dollar, calories per dollar, fiber, sugar, sodium, price per 100 g, and a nutrient score.
// Each market shows what it really sells at a real price (ALDI's shelf, Kroger's live prices, your receipts); "Every food" is all 7,793 USDA foods.
import { S, save, $, $$, esc, money, sheet, toast, CATALOG, BRANDS, CATS, STORES, storeById, priceInfo, myStores, recipeFits, productById, myTargets, KROGER_FAMILY } from "../core.js";
import { icon } from "../icons.js";
import { pic, storeBadge } from "../art.js";
import { aldi, usda, labFromArr, openFood, fromItem, fromAldi, fromUSDA } from "../food.js";

// ---------------------------------------------------------------- the rows
const UNIT_G = { oz: 28.3495, lb: 453.592, lbs: 453.592, g: 1, kg: 1000, "fl oz": 29.57, ml: 1, l: 1000, gal: 3785.4, qt: 946.4, pt: 473.2 };
export function grams(size) {
  if (!size) return null; const s = size.toLowerCase().replace("fl. oz", "fl oz");
  let m = s.match(/(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)\s*(fl oz|oz|lb|lbs|g|kg|ml|l)\b/); if (m) return +m[1] * +m[2] * UNIT_G[m[3]];
  m = s.match(/(\d+(?:\.\d+)?)\s*(fl oz|oz|lbs|lb|kg|g|ml|l|gal|qt|pt)\b/); return m ? +m[1] * UNIT_G[m[2]] : null;
}
const row = (o) => { const L = o.lab || {}, k = L.kcal || 0;
  o.m = { p100k: k > 5 ? (L.pro || 0) / k * 100 : null, kpp: (L.pro || 0) > 0.5 ? k / L.pro : null, f100k: k > 5 ? (L.fib || 0) / k * 100 : null, s100k: k > 5 ? (L.sug || 0) / k * 100 : null,
    na100k: k > 5 && L.na != null ? L.na / k * 100 : null, kcal: k, pro: L.pro || 0, fat: L.fat, carb: L.carb, sug: L.sug, fib: L.fib, na: L.na, sat: L.sat, k: L.k, ca: L.ca, fe: L.fe,
    netc: L.carb != null ? Math.max(0, L.carb - (L.fib || 0)) : null, pctp: k > 5 ? Math.min(100, (L.pro || 0) * 4 / k * 100) : null,
    score: k > 5 ? ((L.pro || 0) * 4 + (L.fib || 0) * 8 + (L.k || 0) / 100 + (L.ca || 0) / 100 + (L.fe || 0) * 2 - (L.sug || 0) * 2 - (L.sat || 0) * 3 - (L.na || 0) / 200) / k * 100 : null };
  if (o.price && o.g) { o.m.per100 = o.price / o.g * 100; o.m.ppd = (L.pro || 0) * o.g / 100 / o.price; o.m.kpd = k * o.g / 100 / o.price; o.m.fpd = (L.fib || 0) * o.g / 100 / o.price; o.m.c30 = (L.pro || 0) >= 1 ? 30 / L.pro * 100 / o.g * o.price : null; }
  return o; };
let USDA_ROWS = null;
export async function rows(market) {
  if (market === "usda") { if (!USDA_ROWS) { const U = await usda(); USDA_ROWS = U.foods.map((f) => row({ key: "u" + f[0], name: f[1], cat: U.cats[f[2]], lab: labFromArr(f[3]), open: () => fromUSDA(f, U), src: "USDA" })); } return USDA_ROWS; }
  const out = [];
  if (market === "aldi") {
    const A = await aldi(), U = await usda(), UF = new Map(U.foods.map((f) => [f[0], f]));
    // shelf items that aren't one of our groceries use their closest USDA food by name (tools/map_usda.py), shown as "≈"
    for (const x of A.items) { const [slug, name, size, price, orig, perLb, cat, cid, fdc] = x; if (cid || !fdc || !UF.get(fdc)) continue; const f = UF.get(fdc), g = perLb ? 453.592 : grams(size) || grams(name);
      out.push(row({ key: "a" + slug, name, cat: U.cats[f[2]], lab: labFromArr(f[3]), price: perLb || price, orig: perLb ? null : orig, g, size: perLb ? "per lb" : size, approx: f[1], src: "ALDI",
        open: () => { const o = fromAldi(x, A); o.lab = labFromArr(f[3]); o.portions = f[4]; o.servingG = (f[4][0] && f[4][0][1]) || 100; o.servingText = f[4][0] ? f[4][0][0] : "100 g"; o.src = "Nutrition: closest USDA food by name, " + f[1] + " (#" + f[0] + ")"; return o; } })); }
    for (const x of A.items) { const [slug, name, size, price, orig, perLb, cat, cid] = x; const c = cid && productById(cid); if (!c) continue;
      const g = perLb ? 453.592 : grams(size); out.push(row({ key: "a" + slug, name, art: cid, cat: c.cat, lab: c.lab, price: perLb || price, orig: perLb ? null : orig, g, size: perLb ? "per lb" : size, item: c, open: () => fromAldi(x, A), src: "ALDI", allergens: c.allergens })); }
    for (const b of BRANDS) if (b.aldi) out.push(row({ key: b.id, name: b.brand + " " + b.name, img: b.img, cat: "Brands", lab: b.lab, price: b.aldi.price, orig: b.aldi.orig, g: b.aldi.g || b.pkgG, size: b.aldi.size, item: b, nova: b.nova, open: () => fromItem(b), src: "ALDI", allergens: b.allergens }));
    return out;
  }
  const ids = market === "all" ? myStores().concat(["aldi"]) : [market];
  for (const p of CATALOG.concat(BRANDS)) {
    const best = ids.map((id) => ({ id, i: priceInfo(p, id) })).filter((x) => x.i).sort((a, b) => a.i.price - b.i.price)[0];
    if (market !== "all" && !best && !S.explore.showAll) continue;
    const g = best ? (best.i.src === "aldi" ? (p.aldi && p.aldi.g) : p.pkgG) : null;
    out.push(row({ key: p.id, name: (p.brand ? p.brand + " " : "") + p.name, art: p.img ? null : p.id, img: p.img, cat: p.cat, lab: p.lab, price: best ? best.i.price : null, orig: best && best.i.sale ? best.i.reg : null, g, size: best ? best.i.size : "",
      store: best && best.id, item: p, nova: p.nova, open: () => fromItem(p), src: best ? best.i.src : "", allergens: p.allergens }));
  }
  return out;
}

// ---------------------------------------------------------------- what we can sort by
export const SORTS = [
  ["p100k", "Protein per 100 calories", "g", 1, "Lean protein: the most protein for the fewest calories"],
  ["ppd", "Protein per dollar", "g/$", 1, "The cheapest way to get protein"],
  ["kpd", "Calories per dollar", "kcal/$", 1, "Cheapest energy (for bulking or a tight budget)"],
  ["score", "Nutrient score", "", 1, "Protein, fiber, potassium, calcium and iron, minus sugar, saturated fat and sodium, per 100 calories"],
  ["f100k", "Fiber per 100 calories", "g", 1, "Keeps you full longer"],
  ["pro", "Protein per 100 g", "g", 1, ""],
  ["kcal", "Fewest calories per 100 g", "kcal", -1, "Eat more volume for fewer calories"],
  ["s100k", "Least sugar per 100 calories", "g", -1, ""],
  ["na100k", "Least sodium per 100 calories", "mg", -1, ""],
  ["per100", "Cheapest per 100 g", "$", -1, ""],
  ["kpp", "Calories per gram of protein", "kcal/g", -1, "The calorie-to-protein ratio: lower means leaner"],
  ["pctp", "% of calories from protein", "%", 1, ""],
  ["c30", "Cost of 30 g of protein", "$", -1, "What one solid serving of protein costs"],
  ["netc", "Fewest net carbs per 100 g", "g", -1, "Carbs minus fiber (keto and low-carb)"],
  ["fpd", "Fiber per dollar", "g/$", 1, ""]];
const BOARDS = [["p100k", "Leanest protein", "dumbbell"], ["ppd", "Protein per $", "coins"], ["kpd", "Cheapest calories", "flame"], ["score", "Most nutritious", "leaf"], ["f100k", "Most fiber", "wheat"], ["kcal", "Most filling, fewest calories", "salad"]];
const fmt = (k, v) => v == null ? "—" : k === "per100" ? money(v) : k === "kpd" ? Math.round(v).toLocaleString() : k === "na100k" || k === "kcal" ? Math.round(v) : v >= 100 ? Math.round(v) : v.toFixed(1);

export function explore(box, redraw) {
  S.explore = S.explore || {}; if (S.explore.market === "usda" && ["ppd", "kpd", "per100"].includes(S.explore.sort)) S.explore.sort = "p100k";
  const E = Object.assign({ market: "aldi", sort: S.answers.members[0].goal === "gain" ? "ppd" : "p100k", cat: "", q: "", fit: true, priced: false, noUPF: false, view: "list", cmp: [] }, S.explore); S.explore = E;
  const markets = [["aldi", "ALDI"]].concat(myStores().filter((x) => x !== "aldi").map((id) => [id, storeById(id).name])).concat([["all", "All my stores"], ["usda", "Every food (USDA)"]]);
  // Two short rows: what you're looking for, then where, ranked by what, and the filters. Each opens a sheet with its
  // choices, so the foods themselves start near the top of the screen.
  const mk = markets.find((m) => m[0] === E.market) || markets[0], SHORT = Object.fromEntries(BOARDS.map(([k, l]) => [k, l]));
  const mbadge = (id, n) => id === "all" ? `<span class="sbadge" style="width:${n}px;height:${n}px;background:#17261D">${icon("store", n * 0.55)}</span>` : id === "usda" ? `<span class="sbadge" style="width:${n}px;height:${n}px;background:#2F9E5F">${icon("book-open", n * 0.55)}</span>` : storeBadge(storeById(id), n, S.logo);
  const sortName = () => SHORT[E.sort] || (SORTS.find((x) => x[0] === E.sort) || SORTS[0])[1];
  const nOn = () => (E.cat ? 1 : 0) + (E.noUPF ? 1 : 0) + (E.fit ? 0 : 1) + (S.explore.showAll && !["aldi", "usda"].includes(E.market) ? 1 : 0) + (E.view !== "list" ? 1 : 0);
  box.innerHTML = `<div class="xbar1"><div class="xfind">${icon("search", 17)}<input id="xq" type="search" enterkeyhint="search" placeholder="Search foods" aria-label="Search foods" value="${esc(E.q)}"></div>
      <button class="xfil" id="xfil" aria-label="Filters and view"><svg class="ic" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/></svg><i id="xn"></i></button></div>
    <div class="xbar2"><button class="xpick" id="xmk">${mbadge(mk[0], 22)}<span>${esc(mk[1])}</span>${icon("chevron-right", 14)}</button><button class="xpick" id="xso"><span id="xsl"></span>${icon("chevron-right", 14)}</button></div>
    ${E.view === "finder" ? finderUI(E) : ""}${E.view === "chart" ? `<div class="sortrow"><label class="srv">X <select id="cxk">${AXES.map(([k, l]) => `<option value="${k}"${(E.cx || "kcal") === k ? " selected" : ""}>${l}</option>`).join("")}</select></label><label class="srv">Y <select id="cyk">${AXES.map(([k, l]) => `<option value="${k}"${(E.cy || "pro") === k ? " selected" : ""}>${l}</option>`).join("")}</select></label></div>` : ""}
    <div id="xins"></div><p class="small muted" id="xsub"></p><div id="xr"><p class="muted center">Loading…</p></div><div id="cmpbar"></div>`;
  const heads = () => { $("#xsl", box).textContent = sortName(); const n = nOn(); $("#xn", box).textContent = n || ""; $("#xfil", box).classList.toggle("on", n > 0); };
  const set = (k, v) => { E[k] = v; save(); heads(); draw(); };
  const priced = ["ppd", "kpd", "per100", "c30", "fpd"], sorts = SORTS.filter(([k]) => E.market !== "usda" || !priced.includes(k));
  $("#xmk", box).onclick = () => sheet(`<h2>Where</h2><div class="xlist">${markets.map(([id, l]) => `<button class="xopt${E.market === id ? " on" : ""}" data-m="${id}">${mbadge(id, 30)}<span><b>${esc(l)}</b></span>${E.market === id ? icon("check", 18) : ""}</button>`).join("")}</div>`, (sh, close) => {
    $$("[data-m]", sh).forEach((b) => b.onclick = () => { E.market = b.dataset.m; save(); close(); redraw(); }); });
  $("#xso", box).onclick = () => { const top = BOARDS.map((b) => b[0]), li = ([k, l, , , why]) => `<button class="xopt${E.sort === k ? " on" : ""}" data-s="${k}"><span><b>${SHORT[k] || l}</b>${why ? `<em>${why}</em>` : ""}</span>${E.sort === k ? icon("check", 18) : ""}</button>`;
    sheet(`<h2>Rank foods by</h2><div class="xlist">${sorts.filter((x) => top.includes(x[0])).map(li).join("")}</div><h3>More</h3><div class="xlist">${sorts.filter((x) => !top.includes(x[0])).map(li).join("")}</div>`, (sh, close) => {
      $$("[data-s]", sh).forEach((b) => b.onclick = () => { close(); set("sort", b.dataset.s); }); }); };
  $("#xfil", box).onclick = () => sheet(`<h2>Filters</h2><h3>Kind of food</h3><div class="xchips">${[["", "All"]].concat(CATS.map((c) => [c, c]), [["Brands", "Brands"]]).map(([k, l]) => `<button class="fchip${E.cat === k ? " on" : ""}" data-c="${esc(k)}">${l}</button>`).join("")}</div>
    <h3>Show</h3><label class="chkrow"><input type="checkbox" id="xf" ${E.fit ? "checked" : ""}> Only what fits my diet</label><label class="chkrow"><input type="checkbox" id="xu" ${E.noUPF ? "checked" : ""}> Hide ultra-processed</label>${E.market !== "aldi" && E.market !== "usda" ? `<label class="chkrow"><input type="checkbox" id="xa" ${S.explore.showAll ? "checked" : ""}> Include foods with no price yet</label>` : ""}
    <h3>View</h3><div class="seg wide vseg" id="vw">${[["list", "Ranked"], ["table", "Table"], ["finder", "Finder"], ["chart", "Chart"]].map(([v, l]) => `<button data-v="${v}" class="${E.view === v ? "on" : ""}">${l}</button>`).join("")}</div>
    <button class="btn big" data-close>Show foods</button>`, (sh, close) => {
    $$("[data-c]", sh).forEach((b) => b.onclick = () => { $$("[data-c]", sh).forEach((x) => x.classList.toggle("on", x === b)); set("cat", b.dataset.c); });
    $("#xf", sh).onchange = (e) => set("fit", e.target.checked); $("#xu", sh).onchange = (e) => set("noUPF", e.target.checked);
    const xa = $("#xa", sh); if (xa) xa.onchange = (e) => { S.explore.showAll = e.target.checked; save(); redraw(); };
    $$("#vw button", sh).forEach((b) => b.onclick = () => { E.view = b.dataset.v; save(); close(); redraw(); }); });
  heads();
  let tm; $("#xq", box).oninput = (e) => { clearTimeout(tm); tm = setTimeout(() => set("q", e.target.value.toLowerCase()), 200); };
  const cxk = $("#cxk", box); if (cxk) { cxk.onchange = (e) => set("cx", e.target.value); $("#cyk", box).onchange = (e) => set("cy", e.target.value); }
  if (E.view === "finder") bindFinder(box, E, () => draw());
  let all = [];
  const draw = () => {
    const [k, label, unit, dir, why] = SORTS.find((s) => s[0] === E.sort), mine = S.answers.restrictions || [];
    let r = all.filter((x) => x.m[k] != null && (!E.cat || x.cat === E.cat || (E.market === "usda" && x.cat && x.cat.toLowerCase().includes(E.cat.split(" ")[0].toLowerCase()))) && (!E.q || x.name.toLowerCase().includes(E.q)));
    if (E.fit) r = r.filter((x) => !(x.allergens || []).some((a) => mine.includes(a)) && (!x.item || !x.item.tags || !mine.some((d) => ["vegan", "vegetarian"].includes(d)) || recipeFits({ ing: [[x.item.id, 100]], tools: [], meals: [], serves: 1 }).ok));
    if (E.noUPF) r = r.filter((x) => x.nova !== 4);
    if (E.view === "finder") r = r.filter((x) => (E.rules || []).every(([mk, op, v]) => x.m[mk] != null && (op === ">=" ? x.m[mk] >= v : x.m[mk] <= v)));
    if (["p100k", "kpp"].includes(k)) r = r.filter((x) => x.m.kcal >= 20);          // skip near-zero-calorie items that make ratios meaningless
    if (k === "ppd") r = r.filter((x) => x.m.p100k >= 4);                            // a protein source: at least 16% of its calories from protein (not flour or rice)
    r.sort((a, b) => dir * (b.m[k] - a.m[k]));
    const top = r[0] ? r[0].m[k] : 1, shown = r.slice(0, 120);
    // quick answers: the cheapest 30 g of protein, the cheapest lean protein, and what a day of calories costs
    const pr = r.filter((x) => x.price && x.g && x.m.pro >= 5 && x.m.p100k >= 4), ins = [], c30 = (x) => 30 / x.m.pro * 100 / x.g * x.price;
    const a1 = pr.slice().sort((x, y) => c30(x) - c30(y))[0], a2 = pr.filter((x) => x.m.p100k >= 10).sort((x, y) => c30(x) - c30(y))[0];
    if (a1) ins.push(["dumbbell", "Cheapest 30 g of protein", `<strong>${money(c30(a1))}</strong> ${esc(a1.name)}`]);
    if (a2 && a2 !== a1) ins.push(["flame", "Cheapest lean protein", `<strong>${money(c30(a2))}</strong> ${esc(a2.name)}, per 30 g`]);
    $("#xins", box).innerHTML = ins.length ? `<div class="insights two">${ins.map(([ic, h, t]) => `<div class="ins">${icon(ic, 18)}<span><b>${h}</b><em>${t}</em></span></div>`).join("")}</div>` : "";
    $("#xsub", box).textContent = `${r.length.toLocaleString()} foods · ${(label[0] + label.slice(1))}`;
    const about = `${["ppd", "kpd", "per100", "c30", "fpd"].includes(k) ? "Uses each package's real price and size. " : ""}${E.market === "aldi" ? "ALDI products use the USDA nutrition of the matching food; brands use their own label." : ""}`;
    const X = $("#xr", box);
    if (!r.length) { X.innerHTML = `<div class="empty-state">${icon("search", 36)}<p>${E.market !== "aldi" && E.market !== "usda" && !S.explore.showAll ? "No real prices at this store yet. Log a grocery run there, or turn on “Include foods with no price yet” in the filters." : "Nothing matches. Try fewer filters."}</p></div>`; return; }
    if (E.view === "chart") { const pts = r.filter((x) => x.m[E.cx || "kcal"] != null && x.m[E.cy || "pro"] != null).slice(0, 300); X.innerHTML = scatter(pts, E.cx || "kcal", E.cy || "pro"); $$("[data-i]", X).forEach((d) => d.onclick = () => profile(pts[+d.dataset.i], all, E)); return; }
    if (E.view === "table") { X.innerHTML = table(r, E, k); bindTable(X, r, all, E, draw); return; }
    X.innerHTML = shown.map((x, i) => { const v = x.m[k], w = dir > 0 ? Math.max(4, v / top * 100) : Math.max(4, (r[r.length - 1].m[k] ? top / Math.max(v, 1e-6) : 1) * 100);
      return `<div class="xrow"><span class="xn">${i + 1}</span><button class="xmain" data-i="${i}">${pic(x.img ? x : { id: x.art, cat: x.cat, name: x.name }, "sm")}<span class="grow"><b>${esc(x.name)}</b>${x.approx ? `<small class="approx">≈ ${esc(x.approx)}</small>` : ""}
        <em>${x.price != null ? `${money(x.price)}${x.size ? " · " + esc(x.size) : ""}${x.orig ? ` <i class="pill good">sale</i>` : ""}` : esc(x.cat || "")}</em>
        <span class="xstats"><i>${Math.round(x.m.kcal)} kcal</i><i>${x.m.pro.toFixed(1)} g protein</i>${x.m.per100 != null ? `<i>${money(x.m.per100)}/100 g</i>` : ""}<small>per 100 g</small></span></span>
        <span class="xv"><b>${fmt(k, v)}</b><small>${unit}</small><span class="xbar"><i style="width:${Math.min(100, w)}%"></i></span></span></button>
        <button class="xc${E.cmp.includes(x.key) ? " on" : ""}" data-k="${esc(x.key)}" aria-label="Compare">${icon(E.cmp.includes(x.key) ? "check" : "plus", 16)}</button></div>`; }).join("") + (r.length > 120 ? `<p class="small muted center">Top 120 of ${r.length.toLocaleString()}. Search or filter to dig deeper.</p>` : "") + (about ? `<p class="small muted center">${about}</p>` : "");
    $$(".xmain", X).forEach((b) => b.onclick = () => profile(shown[+b.dataset.i], all, E));
    $$(".xc", X).forEach((b) => b.onclick = () => { const key = b.dataset.k, j = E.cmp.indexOf(key); if (j >= 0) E.cmp.splice(j, 1); else { if (E.cmp.length >= 3) E.cmp.shift(); E.cmp.push(key); } save(); draw(); });
    cmpBar();
  };
  const cmpBar = () => { const sel = E.cmp.map((key) => all.find((x) => x.key === key)).filter(Boolean), cb = $("#cmpbar", box);
    cb.innerHTML = sel.length ? `<div class="cmpbar">${sel.map((x) => pic(x.img ? x : { id: x.art, cat: x.cat }, "xs")).join("")}<span class="grow">${sel.length} to compare</span><button class="btn sm" id="cgo" ${sel.length < 2 ? "disabled" : ""}>Compare</button><button class="round sm" id="cx" aria-label="Clear">${icon("x", 16)}</button></div>` : "";
    if (!sel.length) return; $("#cx", cb).onclick = () => { E.cmp = []; save(); draw(); }; $("#cgo", cb).onclick = () => compare(sel); };
  rows(E.market).then((r) => { all = r; draw(); }).catch(() => { $("#xr", box).innerHTML = `<p class="bad center">Couldn't load the food data.</p>`; });
}

// any two measures against each other, every food a dot (default: protein vs calories; the upper-left is the lean-protein corner)
export const AXES = [["kcal", "Calories /100 g"], ["pro", "Protein /100 g"], ["fat", "Fat /100 g"], ["carb", "Carbs /100 g"], ["sug", "Sugar /100 g"], ["fib", "Fiber /100 g"], ["na", "Sodium mg /100 g"],
  ["p100k", "Protein per 100 kcal"], ["pctp", "% calories from protein"], ["per100", "$ per 100 g"], ["ppd", "Protein per $"], ["kpd", "Calories per $"], ["score", "Nutrient score"]];
function scatter(r, kx = "kcal", ky = "pro") {
  const W = 340, H = 300, pad = 38, vx = r.map((x) => x.m[kx]), vy = r.map((x) => x.m[ky]), mx = Math.max(1e-6, ...vx) * 1.04, my = Math.max(1e-6, ...vy) * 1.04;
  const X = (v) => pad + v / mx * (W - pad - 8), Y = (v) => H - pad - v / my * (H - pad - 8), lx = (AXES.find((a) => a[0] === kx) || [0, kx])[1], ly = (AXES.find((a) => a[0] === ky) || [0, ky])[1];
  const COL = { "Produce": "#7CC46A", "Meat & Seafood": "#E4533A", "Dairy & Eggs": "#E0B12E", "Bakery & Grains": "#C8955F", "Pantry": "#8A5A3B", "Frozen": "#4FA3D9", "Snacks & Drinks": "#B583D8", "Brands": "#F3B23C" };
  const t = (v) => v >= 100 ? Math.round(v) : v >= 10 ? v.toFixed(0) : v.toFixed(1);
  return `<svg class="chart scatter" viewBox="0 0 ${W} ${H}">${kx === "kcal" && ky === "pro" ? `<rect x="${pad}" y="8" width="${(W - pad - 8) * 0.35}" height="${(H - pad - 8) * 0.45}" fill="#EAF6EE" rx="6"/><text x="${pad + 6}" y="22" font-size="10" fill="#1F7A47" font-weight="700">lean protein</text>` : ""}
    ${[0, 0.5, 1].map((f) => `<line x1="${pad}" x2="${W - 8}" y1="${Y(my * f)}" y2="${Y(my * f)}" stroke="#E6ECE8"/><text x="${pad - 4}" y="${Y(my * f) + 3}" font-size="9" text-anchor="end" fill="#6B7A71">${t(my * f)}</text><text x="${X(mx * f)}" y="${H - pad + 14}" font-size="9" text-anchor="middle" fill="#6B7A71">${t(mx * f)}</text>`).join("")}
    <text x="${W / 2}" y="${H - 4}" font-size="10" text-anchor="middle" fill="#6B7A71">${esc(lx)}</text><text x="10" y="${H / 2}" font-size="10" text-anchor="middle" fill="#6B7A71" transform="rotate(-90 10 ${H / 2})">${esc(ly)}</text>
    ${r.map((x, i) => `<circle data-i="${i}" cx="${X(x.m[kx]).toFixed(1)}" cy="${Y(x.m[ky]).toFixed(1)}" r="5" fill="${COL[x.cat] || "#2F9E5F"}" fill-opacity=".75" stroke="#fff" stroke-width="1"><title>${esc(x.name)}</title></circle>`).join("")}</svg>
    <div class="legend">${Object.entries(COL).map(([c, v]) => `<span><i style="background:${v}"></i>${c}</span>`).join("")}</div><p class="small muted center">${r.length} foods. Tap a dot for its profile.</p>`;
}

// ---------------------------------------------------------------- the table: every food, sortable columns, measure per 100 g / per 100 kcal / per $ (best in each column in gold)
const MEASURES = { g: ["Per 100 g", [["kcal", "Cal"], ["pro", "Protein"], ["carb", "Carbs"], ["fat", "Fat"], ["fib", "Fiber"], ["sug", "Sugar"], ["na", "Sodium"], ["per100", "$/100g"]]],
  k: ["Per 100 kcal", [["p100k", "Protein"], ["pctp", "% prot"], ["f100k", "Fiber"], ["s100k", "Sugar"], ["na100k", "Sodium"], ["kpp", "Cal/g prot"], ["score", "Score"]]],
  d: ["Per $", [["ppd", "Protein"], ["kpd", "Calories"], ["fpd", "Fiber"], ["c30", "30 g prot"], ["per100", "$/100g"]]] };
const LOWER = new Set(["kcal", "sug", "na", "sat", "s100k", "na100k", "kpp", "per100", "c30", "netc"]);
function table(r, E, k) {
  const ms = E.meas || "k", cols = MEASURES[ms][1], sk = E.tsort || k, dir = E.tdir || (LOWER.has(sk) ? 1 : -1);
  const rr = r.filter((x) => x.m[sk] != null).sort((a, b) => dir * (a.m[sk] - b.m[sk])).slice(0, E.tn || 60), best = {};
  for (const [c] of cols) { const v = rr.map((x) => x.m[c]).filter((v) => v != null); if (v.length > 1) best[c] = LOWER.has(c) ? Math.min(...v) : Math.max(...v); }
  const f = (c, v) => v == null ? "–" : ["per100", "c30"].includes(c) ? money(v) : v >= 100 ? Math.round(v).toLocaleString() : v >= 10 ? v.toFixed(0) : v.toFixed(1);
  return `<div class="seg sm mseg">${Object.entries(MEASURES).map(([id, [l]]) => `<button data-ms="${id}" class="${ms === id ? "on" : ""}">${l}</button>`).join("")}</div>
    <div class="dbt-wrap"><table class="dbt"><thead><tr><th class="l">Food</th>${cols.map(([c, l]) => `<th data-sk="${c}" class="${sk === c ? "on" : ""}">${l}${sk === c ? (dir > 0 ? " ▲" : " ▼") : ""}</th>`).join("")}</tr></thead>
    <tbody>${rr.map((x, i) => `<tr data-i="${i}"><td class="l"><span class="dbt-n">${i + 1}</span>${esc(x.name.length > 34 ? x.name.slice(0, 33) + "…" : x.name)}</td>${cols.map(([c]) => `<td class="${best[c] != null && x.m[c] === best[c] ? "best" : ""}">${f(c, x.m[c])}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
    <p class="small muted">Tap a column to sort; tap again to flip. Gold = the best in that column. Tap a row for the food's profile.</p>
    ${r.length > rr.length ? `<button class="btn ghost" id="tmore">Show more (${rr.length} of ${r.length})</button>` : ""}`;
}
function bindTable(X, r, all, E, draw) {
  $$("[data-ms]", X).forEach((b) => b.onclick = () => { E.meas = b.dataset.ms; E.tsort = null; E.tdir = null; save(); draw(); });
  $$("[data-sk]", X).forEach((b) => b.onclick = () => { const c = b.dataset.sk; if (E.tsort === c) E.tdir = -(E.tdir || (LOWER.has(c) ? 1 : -1)); else { E.tsort = c; E.tdir = LOWER.has(c) ? 1 : -1; } save(); draw(); });
  const ms = E.meas || "k", sk = E.tsort || E.sort, dir = E.tdir || (LOWER.has(sk) ? 1 : -1), rr = r.filter((x) => x.m[sk] != null).sort((a, b) => dir * (a.m[sk] - b.m[sk]));
  $$("tr[data-i]", X).forEach((t) => t.onclick = () => profile(rr[+t.dataset.i], all, E));
  const tm = $("#tmore", X); if (tm) tm.onclick = () => { E.tn = (E.tn || 60) + 100; draw(); };
}

// ---------------------------------------------------------------- the finder: foods that meet every rule you set
const PRESETS = [["Lean & cheap protein", [["p100k", ">=", 15], ["c30", "<=", 1.5]]], ["High-protein snacks", [["p100k", ">=", 8], ["kcal", "<=", 400], ["s100k", "<=", 5]]], ["Keto-friendly", [["netc", "<=", 5], ["kcal", ">=", 50]]],
  ["High fiber, low sugar", [["f100k", ">=", 3], ["s100k", "<=", 4]]], ["Low sodium", [["na100k", "<=", 50]]], ["Bulking on a budget", [["kpd", ">=", 800], ["pro", ">=", 8]]], ["Volume eating", [["kcal", "<=", 60], ["fib", ">=", 1.5]]]];
function finderUI(E) {
  E.rules = E.rules || [["p100k", ">=", 15]];
  return `<div class="finder"><div class="chips-row">${PRESETS.map(([l], i) => `<button class="fchip" data-pre="${i}">${esc(l)}</button>`).join("")}</div>
    <div id="rules">${E.rules.map(([k, op, v], i) => `<div class="rule"><select data-rk="${i}">${SORTS.concat([["fat", "Fat per 100 g"], ["carb", "Carbs per 100 g"], ["sug", "Sugar per 100 g"], ["fib", "Fiber per 100 g"], ["na", "Sodium mg per 100 g"]]).map(([kk, l]) => `<option value="${kk}"${kk === k ? " selected" : ""}>${esc(l.replace(/^(Fewest|Least|Cheapest|Most) /, ""))}</option>`).join("")}</select>
      <select data-ro="${i}"><option value=">="${op === ">=" ? " selected" : ""}>at least</option><option value="<="${op === "<=" ? " selected" : ""}>at most</option></select><input type="number" step="any" inputmode="decimal" data-rv="${i}" value="${v}"><button class="x" data-rx="${i}" aria-label="Remove rule">${icon("x", 16)}</button></div>`).join("")}</div>
    <button class="link" id="radd">${icon("plus", 14)} Add a rule</button></div>`;
}
function bindFinder(box, E, draw) {
  const re = () => { save(); const f = $(".finder", box); f.outerHTML = finderUI(E); bindFinder(box, E, draw); draw(); };
  $$("[data-pre]", box).forEach((b) => b.onclick = () => { E.rules = PRESETS[+b.dataset.pre][1].map((r) => r.slice()); re(); });
  $$("[data-rk]", box).forEach((s) => s.onchange = () => { E.rules[+s.dataset.rk][0] = s.value; re(); });
  $$("[data-ro]", box).forEach((s) => s.onchange = () => { E.rules[+s.dataset.ro][1] = s.value; re(); });
  $$("[data-rv]", box).forEach((s) => s.onchange = () => { E.rules[+s.dataset.rv][2] = +s.value; save(); draw(); });
  $$("[data-rx]", box).forEach((s) => s.onclick = () => { E.rules.splice(+s.dataset.rx, 1); re(); });
  $("#radd", box).onclick = () => { E.rules.push(["kcal", "<=", 200]); re(); };
}

// ---------------------------------------------------------------- a food's profile: where it ranks at this market, percentiles, better swaps
const PROF = [["p100k", "Protein per 100 kcal"], ["pro", "Protein /100 g"], ["kcal", "Calories /100 g"], ["kpp", "Calories per g protein"], ["f100k", "Fiber per 100 kcal"], ["s100k", "Sugar per 100 kcal"], ["na100k", "Sodium per 100 kcal"], ["score", "Nutrient score"], ["ppd", "Protein per $"], ["per100", "$ per 100 g"]];
function rankOf(all, x, k) { const v = all.filter((y) => y.m[k] != null && (k !== "p100k" && k !== "kpp" || y.m.kcal >= 20)); if (x.m[k] == null || !v.length) return null; const low = LOWER.has(k);
  const better = v.filter((y) => low ? y.m[k] < x.m[k] : y.m[k] > x.m[k]).length; return { rank: better + 1, of: v.length, pct: Math.round((1 - better / v.length) * 100) }; }
function profile(x, all, E) {
  const sameCat = all.filter((y) => y !== x && y.cat === x.cat), k = E.sort, low = LOWER.has(k);
  const swaps = sameCat.filter((y) => y.m[k] != null && x.m[k] != null && (low ? y.m[k] < x.m[k] * 0.9 : y.m[k] > x.m[k] * 1.1) && y.m.kcal >= 20).sort((a, b) => low ? a.m[k] - b.m[k] : b.m[k] - a.m[k]).slice(0, 4);
  const sortName = (SORTS.find((s) => s[0] === k) || [0, k])[1], mk = E.market === "usda" ? "all USDA foods" : E.market === "all" ? "your stores" : (storeById(E.market) || { name: E.market }).name;
  const ft = (kk, v) => v == null ? "–" : ["per100", "c30"].includes(kk) ? money(v) : v >= 100 ? Math.round(v).toLocaleString() : v.toFixed(1);
  sheet(`<div class="dbx-hero">${pic(x.img ? x : { id: x.art, cat: x.cat, name: x.name }, "lg")}<div><small class="muted">${esc(x.cat || "")}${x.src ? " · " + esc(x.src) : ""}</small><h2>${esc(x.name)}</h2>${x.approx ? `<p class="small approx">Nutrition ≈ ${esc(x.approx)} (closest USDA food)</p>` : ""}
      <p class="small muted">${x.price != null ? `${money(x.price)}${x.size ? " · " + esc(x.size) : ""}${x.orig ? ` · was ${money(x.orig)}` : ""}` : "No real price here yet"}</p></div></div>
    <div class="stat-grid six">${[["kcal", "calories /100 g"], ["pro", "g protein /100 g"], ["p100k", "g protein /100 kcal"], ["kpp", "calories per g protein"], ["ppd", "g protein per $"], ["c30", "for 30 g protein"]].map(([kk, l]) => { const rk = rankOf(all, x, kk);
      return `<div><b>${ft(kk, x.m[kk])}</b><span>${l}</span>${rk ? `<i>#${rk.rank} of ${rk.of.toLocaleString()}</i>` : ""}</div>`; }).join("")}</div>
    <h3>Percentiles at ${esc(mk)}</h3><div class="pcts">${PROF.map(([kk, l]) => { const rk = rankOf(all, x, kk); if (!rk) return ""; const c = rk.pct >= 75 ? "#2F9E5F" : rk.pct >= 40 ? "#F3B23C" : "#E4533A";
      return `<div class="pct"><span>${l}</span><div class="bar"><i style="width:${rk.pct}%;background:${c}"></i></div><b>${rk.pct}</b></div>`; }).join("")}</div>
    <p class="small muted">100 = best of all ${all.length.toLocaleString()} foods here (for sugar, sodium, calories per gram of protein and price, lower is better).</p>
    ${swaps.length ? `<h3>Better swaps for “${esc(sortName.toLowerCase())}”</h3>${swaps.map((y, i) => `<button class="meal" data-sw="${i}">${pic(y.img ? y : { id: y.art, cat: y.cat, name: y.name }, "sm")}<span><b>${esc(y.name)}</b><em>${ft(k, y.m[k])} vs ${ft(k, x.m[k])}${y.price != null ? " · " + money(y.price) : ""}</em></span>${icon("chevron-right", 16)}</button>`).join("")}` : ""}
    <button class="btn big" id="lbl">${icon("info", 18)} Nutrition label, prices & log</button>`, (sh, close) => {
    $("#lbl", sh).onclick = () => { close(); openFood(x.open(), {}); };
    $$("[data-sw]", sh).forEach((b) => b.onclick = () => { close(); profile(swaps[+b.dataset.sw], all, E); });
  });
}

function compare(sel) {
  const T = myTargets(), rowsDef = [["Price", (x) => x.price != null ? money(x.price) + (x.size ? `<small> ${esc(x.size)}</small>` : "") : "—"], ["Calories /100 g", (x) => Math.round(x.m.kcal)], ["Protein /100 g", (x) => x.m.pro.toFixed(1) + " g"],
    ["Protein per 100 kcal", (x) => fmt("p100k", x.m.p100k) + " g", "p100k", 1], ["Protein per $", (x) => fmt("ppd", x.m.ppd) + " g", "ppd", 1], ["Calories per $", (x) => fmt("kpd", x.m.kpd), "kpd", 1],
    ["Fiber per 100 kcal", (x) => fmt("f100k", x.m.f100k) + " g", "f100k", 1], ["Sugar per 100 kcal", (x) => fmt("s100k", x.m.s100k) + " g", "s100k", -1], ["Sodium per 100 kcal", (x) => fmt("na100k", x.m.na100k) + " mg", "na100k", -1], ["Nutrient score", (x) => fmt("score", x.m.score), "score", 1]];
  sheet(`<h2>Compare</h2><div class="cmpt" style="--n:${sel.length}"><div></div>${sel.map((x) => `<div class="cmph">${pic(x.img ? x : { id: x.art, cat: x.cat }, "sm")}<b>${esc(x.name)}</b></div>`).join("")}
    ${rowsDef.map(([l, f, k, dir]) => { const vals = sel.map((x) => k ? x.m[k] : null), best = k ? vals.reduce((b, v, i) => v != null && (b < 0 || dir * (v - vals[b]) > 0) ? i : b, -1) : -1;
      return `<div class="cmpl">${l}</div>${sel.map((x, i) => `<div class="cmpv${i === best ? " best" : ""}">${f(x)}</div>`).join("")}`; }).join("")}</div>
    <p class="small muted">Green marks the best in each row. Per-dollar numbers use each package's real price and size.</p>`);
}
