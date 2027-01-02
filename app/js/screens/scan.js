// Scan: a barcode or QR code (live camera), your fridge or pantry (one photo), or a receipt (logs a grocery run).
import { S, save, $, $$, esc, toast, addInv, productById, haveIds, RECIPES, recipeFits, today, sheet, CATALOG } from "../core.js";
import { icon } from "../icons.js";
import { pic, recipePic } from "../art.js";
import { VOCAB, remember, quickIdeas, slugId } from "../vision.js";
import { usda } from "../food.js";
import { aiOn } from "../ai.js";
import { openFood, searchUI, fromItem } from "../food.js";
import { startScanner, nativeScan, nativeReady } from "../scanner.js";
import { logRun, addPicker } from "../receipt.js";

let cam = null, mode = "code";
export function wantBarcode() { mode = "code"; }   // "Log food → Scan it" opens the Barcode scanner straight away
export function stopScan() { if (cam) { cam.stop(); cam = null; } }

export function scan(el, nav, s) {
  if (s) mode = ["fridge", "receipt", "meal"].includes(s) ? s : "code";
  el.innerHTML = `<header class="top"><h1>Scan</h1></header><div class="seg wide" id="sg">${[["code", "Barcode"], ["meal", "Meal"], ["fridge", "Fridge"], ["receipt", "Receipt"]].map(([v, l]) => `<button data-v="${v}" class="${mode === v ? "on" : ""}">${l}</button>`).join("")}</div><div id="sb"></div>`;
  $$("#sg button", el).forEach((b) => b.onclick = () => { stopScan(); mode = b.dataset.v; scan(el, nav); });
  const box = $("#sb", el);
  if (mode === "code") return codeMode(box);
  if (mode === "fridge") return fridgeMode(box, nav);
  if (mode === "meal") { box.innerHTML = `<div class="scan-intro">${icon("camera", 44)}<h2>Snap your meal</h2><p class="muted">Take a photo of your plate (or describe it) and get calories, protein, carbs and fat. Fix anything in plain words, then log it.</p><button class="btn big" id="go">${icon("camera", 20)} Snap a meal</button></div>`;
    $("#go", box).onclick = () => import("./meal.js").then((M) => M.mealSnap(() => nav("today"))); return; }
  box.innerHTML = `<div class="scan-intro">${icon("receipt", 44)}<h2>Log a grocery run</h2><p class="muted">Pick the store, snap the receipt, check the items. Your spending, that store's prices and your kitchen all update.</p><button class="btn big" id="go">${icon("camera", 20)} Start</button></div>`;
  $("#go", box).onclick = () => logRun((to) => nav(to === "cook" ? "cook" : "shop", to === "cook" ? "bought" : "runs"));
}

// ---------------------------------------------------------------- barcode / QR
function codeMode(box) {
  box.innerHTML = `<div class="scanbox" id="sbx"><div class="scan-idle" id="idle">${icon("scan-barcode", 48)}<p>Point your camera at any food's barcode (or a QR code) for its Nutrition Facts label, ingredients and prices.</p><button class="btn big" id="start">${icon("camera", 20)} Start camera</button><label class="btn ghost file">${icon("image", 18)} Use a photo instead<input type="file" id="cph" accept="image/*" capture="environment" hidden></label></div></div>
    <div class="zoomrow" id="zrow" hidden>${icon("zoom-in", 16)}<input type="range" id="zm" step="0.1"><span class="small muted">Zoom in and hold the phone farther away if it won't focus</span></div>
    <div class="scan-tools" id="stools" hidden><span id="sst">Hold steady about 6 inches away</span><button class="round" id="torch" hidden aria-label="Light">${icon("flashlight", 20)}</button><button class="round" id="stop" aria-label="Stop">${icon("x", 20)}</button></div>
    <div class="row2"><input class="search" id="code" inputmode="numeric" placeholder="Or type the barcode numbers"><button class="btn" id="look">Look up</button></div>
    <div id="srch"></div><div id="res"></div>`;
  const camOff = () => { const nat = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
    $("#res", box).innerHTML = `<div class="card"><b>The camera is turned off for Smart Cart</b><p class="small muted">${nat ? "Open your phone's Settings, tap Smart Cart, and turn Camera on." : "Allow the camera for this site in your browser's settings."} Or use a photo of the barcode, or type its numbers.</p></div>`; };
  let asking = false;
  $("#start", box).onclick = async () => {
    // (the camera opens here, in this window, with the barcode's rectangle in the middle: never over the whole screen)
    if (asking) return; asking = true;
    const full = async () => { const n = await nativeScan(); if (n && n.code) lookup(n.code, box); else if (n && n.blocked) camOff(); return !!n; };
    const sbx = $("#sbx", box), idle = $("#idle", box); idle.hidden = true; $("#stools", box).hidden = false;
    const holder = document.createElement("div"); holder.className = "cam"; sbx.appendChild(holder); $("#res", box).innerHTML = "";
    try { cam = await startScanner(holder, (code) => { stopScan(); holder.remove(); idle.hidden = false; $("#stools", box).hidden = true; lookup(code, box); },
      { onStatus: (s) => { if (s === "blocked" || s === "nocamera") { holder.remove(); if (s === "nocamera" && nativeReady()) { idle.hidden = false; $("#stools", box).hidden = true; full(); return; } idle.hidden = false; $("#stools", box).hidden = true; const nat = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
        $("#res", box).innerHTML = `<div class="card"><b>${s === "blocked" ? "The camera is turned off for Smart Cart" : "The camera didn't start"}</b><p class="small muted">${s === "blocked" ? (nat ? "Open your phone's Settings, tap Smart Cart, and turn Camera on." : "Allow the camera for this site in your browser's settings.") + " Or use a photo of the barcode, or type its numbers." : "Close other apps that use the camera and try again, use a photo of the barcode, or type its numbers."}</p></div>`; }
      if (s === "slow") { const t = $("#sst", box); if (t) t.textContent = "Not reading? Move back a little, or use a photo instead"; } } }); } finally { asking = false; }
    if (cam && cam.hasTorch) { const t = $("#torch", box); t.hidden = false; t.onclick = async () => t.classList.toggle("on", await cam.torch()); }
    if (cam && cam.zoom) { const z = $("#zm", box); z.min = cam.zoom.min; z.max = cam.zoom.max; z.value = cam.zoom.v; $("#zrow", box).hidden = false; z.oninput = () => cam.setZoom(+z.value); }
  };
  $("#cph", box).onchange = async (e) => { const f = e.target.files[0]; if (!f) return; $("#res", box).innerHTML = `<p class="muted center">Reading the photo…</p>`;
    try { const { readPhoto } = await import("../scanner.js"); const c = await readPhoto(f); if (c) lookup(c, box); else $("#res", box).innerHTML = `<p class="center">No barcode found. Fill the photo with the barcode, keep it sharp, and try again, or type the numbers below.</p>`; } catch (err) { $("#res", box).innerHTML = `<p class="bad center">Couldn't read that photo.</p>`; } };
  $("#stop", box).onclick = () => { const zr = $("#zrow", box); if (zr) zr.hidden = true; stopScan(); const h = $(".cam", box); if (h) h.remove(); $("#idle", box).hidden = false; $("#stools", box).hidden = true; };
  $("#look", box).onclick = () => { const c = $("#code", box).value.replace(/\D/g, ""); if (c) lookup(c, box); };
  searchUI($("#srch", box), { placeholder: "Or search any food: Oreos, panko, hummus, Big Mac…", chains: true });
}
export async function lookup(code, box) {
  const res = $("#res", box); res.innerHTML = `<p class="muted center">Looking up ${esc(code)}…</p>`;
  try {
    if (!/^\d{6,14}$/.test(code)) { res.innerHTML = `<div class="card"><b>QR code</b><p class="small qrtext">${esc(code)}</p>${/^https?:\/\//i.test(code) ? `<a class="btn" href="${esc(code)}" target="_blank" rel="noopener noreferrer">${icon("arrow-right", 16)} Open link</a>` : ""}<button class="btn ghost sm" id="qrcopy">Copy</button></div>`;
      $("#qrcopy", res).onclick = () => import("../feel.js").then((F) => F.copy($("#qrcopy", res), code)); return; }
    const { findBarcode } = await import("../barcode.js"), r = await findBarcode(code);
    if (r.food) { res.innerHTML = ""; openFood(r.food); return; }
    if (r.offline) { res.innerHTML = `<div class="card"><b>You're offline</b><p class="small muted">We'll look up ${esc(code)} as soon as you're back online.</p></div>`; window.addEventListener("online", () => { if (res.isConnected) lookup(code, box); }, { once: true }); return; }
    // nobody has listed it: read its label (the camera does the typing), type it, or search its name. Never a dead end
    res.innerHTML = `<div class="card"><b>${r.down ? "Add this food" : "This one is new to us"}</b><p class="small muted">${r.down ? `We couldn't get the label for ${esc(code)} just now.` : `Barcode ${esc(code)} isn't in the food databases yet.`} Add it once from its Nutrition Facts label and your phone knows it from then on.${r.down && r.why ? ` <span style="opacity:.55">(${esc(r.why)})</span>` : ""}</p>
      ${aiOn() ? `<div class="newf"><label class="btn file">${icon("camera", 18)} Read its label<input type="file" id="lph" accept="image/*" capture="environment" hidden></label>` : `<div class="newf">`}<button class="btn ghost" id="ltype">Type it in</button></div><button class="link small center-b" id="byname">Or search by name</button></div>`;
    res.scrollIntoView({ block: "center", behavior: "smooth" });
    $("#byname", res).onclick = () => { const q = $("#fsq", box); if (q) { q.scrollIntoView({ block: "center" }); q.focus(); } };
    $("#ltype", res).onclick = () => labelForm(code, {}, res);
    const lp = $("#lph", res); if (lp) lp.onchange = async () => { const f = lp.files[0]; if (!f) return; const t = lp.closest("label"), was = t.innerHTML; t.firstChild && (t.innerHTML = "Reading the label…");
      let x = {}; try { x = await (await import("../ai.js")).vision("label", f, 1400); } catch (e) { toast("Couldn't read that photo. Check the numbers below"); } if (t.isConnected) t.innerHTML = was; labelForm(code, x || {}, res); };
  } catch (e) { console.warn(e); res.innerHTML = ""; labelForm(code, {}, res); }
}
// the label's numbers, to check or type: then it's a food like any other
function labelForm(code, x, res) {
  const F = [["kcal", "Calories", ""], ["pro", "Protein", "g"], ["carb", "Total carbs", "g"], ["fat", "Total fat", "g"], ["sat", "Saturated fat", "g"], ["fib", "Fiber", "g"], ["sug", "Total sugars", "g"], ["na", "Sodium", "mg"]], v = (k) => x[k] == null || x[k] === "" ? "" : esc(String(x[k]));
  sheet(`<h2>${x.kcal != null ? "Check the label" : "Add this food"}</h2><p class="small muted">${x.kcal != null ? "This is what the photo says. Fix anything that's off." : "Copy these from the Nutrition Facts label, for one serving."}</p>
    <label>Name<input id="lf-name" maxlength="80" value="${v("name")}" placeholder="e.g. Peanut butter pretzels"></label><label>Brand (optional)<input id="lf-brand" maxlength="60" value="${v("brand")}"></label>
    <div class="lfg"><label>Serving size<input id="lf-serving" maxlength="40" value="${v("serving")}" placeholder="e.g. 11 pieces"></label><label>Serving in grams<input id="lf-servingG" inputmode="decimal" value="${+x.servingG > 0 ? v("servingG") : ""}" placeholder="e.g. 30"></label>
    ${F.map(([k, l, u]) => `<label>${l}${u ? ` (${u})` : ""}<input id="lf-${k}" inputmode="decimal" value="${v(k)}"></label>`).join("")}</div><button class="btn big" id="lf-go">${icon("check", 18)} Save this food</button>`, (sh, close) => {
    $("#lf-go", sh).onclick = async () => { const o = Object.assign({}, x); for (const k of ["name", "brand", "serving"]) o[k] = $("#lf-" + k, sh).value.trim(); for (const k of ["servingG"].concat(F.map((f) => f[0]))) o[k] = $("#lf-" + k, sh).value.replace(",", ".").replace(/[^\d.]/g, "");
      if (!o.name) { $("#lf-name", sh).focus(); return toast("Give it a name"); } if (o.kcal === "") { $("#lf-kcal", sh).focus(); return toast("Add its calories"); }
      const f = (await import("../barcode.js")).keepFood(code, o); close(); if (res) res.innerHTML = ""; openFood(f); }; });
}

// ---------------------------------------------------------------- fridge & pantry photo
// Every find is outlined on the photo. Green: we know what it is. Amber: a container we can see but can't read ("What's this?").
// Dashed: something colorful that might be food. Tap any outline to name it, or drag on the photo to outline something we missed.
const SYN = [["jam", /\b(jam|jelly|preserves|marmalade)\b/i], ["bread", /\bbread\b|\bloaf\b/i], ["cheddar", /\b(cheddar|american cheese|cheese slices|sliced cheese|singles)\b/i], ["milk", /^(?!.*(almond|oat|soy|coconut|chocolate syrup)).*\bmilk\b/i],
  ["chickenbreast", /chicken breast/i], ["eggs", /\beggs?\b/i], ["greekyogurt", /greek yogurt/i], ["salsa", /\bsalsa\b/i], ["tortilla", /tortilla/i], ["butter", /\bbutter\b(?!.*peanut)/i], ["peanutbutter", /peanut butter/i], ["turkeydeli", /turkey (breast|slices|deli)|sliced turkey/i], ["bacon", /\bbacon\b/i], ["mayo", /mayo/i], ["ketchup", /ketchup/i], ["mustard", /mustard/i]];
// only the ingredients a recipe can't do without (oil, spices, garlic and the like don't count as missing)
const MINOR = /oil|salt|pepper$|sugar|flour|chilipowder|currypowder|garlic|broth|vegbroth|honey|maple|mustard|ketchup|mayo|soysauce|lemon|lime|cilantro|greenonion|ginger|breadcrumbs|chiaseeds|butter/;
function fridgeMode(box, nav) {
  const tips = `<ul class="ftips"><li><b>Closer is better.</b> One photo per shelf (and one of the door) reads far more labels than one of the whole fridge.</li><li>Turn bottles and jars so their labels face you. Keep it bright, no flash glare.</li><li>Anything it can't read, tap and tell it once: it remembers next time.</li></ul>`;
  box.innerHTML = `<div class="scan-intro">${icon("refrigerator", 44)}<h2>What's in your fridge?</h2><p class="muted">Take a photo of a shelf, the door or the pantry. We outline every food and container, read the labels up close, and ask about anything we can't name. Add as many photos as you like. It all runs on your phone.</p>
    <label class="btn big file">${icon("camera", 20)} Take a photo<input type="file" id="ff" accept="image/*" capture="environment" hidden></label>
    <label class="btn ghost file">${icon("images", 18)} Choose photos<input type="file" id="ff2" accept="image/*" multiple hidden></label>
    ${aiOn() ? `<p class="small good">${icon("sparkles", 14)} AI vision is on: it reads the whole photo like a person would.</p>` : `<div class="note-card"><p class="small"><b>For far better results, turn on AI vision</b> (free on your Cloudflare server). Without it, the phone can only read labels it can see clearly and has to ask about the rest. Account → AI shows how.</p></div>`}${tips}</div>
    <div id="fstages"></div><div id="fmore" hidden><label class="btn ghost file">${icon("camera", 18)} Add another photo (next shelf, door, pantry)<input type="file" id="ff3" accept="image/*" capture="environment" hidden></label></div>
    <div id="fq"></div><div id="frev"></div><div id="fideas"></div>`;
  const stages = [], extra = [], pick = new Set(), off = new Set(); let busy = 0;
  const allBoxes = () => stages.flatMap((g) => g.boxes);
  const named = () => { const out = []; for (const b of allBoxes()) if (b.state === "known" && !out.find((o) => o.name === b.name)) out.push(b); for (const x of extra) if (!out.find((o) => o.name === x.name)) out.push(x); return out; };
  const refresh = () => { stages.forEach(drawStage); if (!busy) { questions(); review(); ideas(); } };
  const drawStage = (g) => {
    $(".fboxes", g.el).innerHTML = g.boxes.filter((b) => b.state !== "gone" && !b.hidden).map((b, i) => `<button class="fbox ${b.state}" data-b="${g.boxes.indexOf(b)}" style="left:${(b.x / g.W * 100).toFixed(2)}%;top:${(b.y / g.H * 100).toFixed(2)}%;width:${(b.w / g.W * 100).toFixed(2)}%;height:${(b.h / g.H * 100).toFixed(2)}%">
      <span>${b.state === "known" ? esc(b.name.length > 20 ? b.name.slice(0, 19) + "…" : b.name) : b.state === "ask" ? "What's this?" : "?"}</span></button>`).join("");
    $$("[data-b]", g.el).forEach((el) => el.onclick = (e) => { e.stopPropagation(); label(g, g.boxes[+el.dataset.b]); });
  };
  const label = (g, b) => labelSheet(b, g.img, (res) => { if (res === "gone") b.state = "gone"; else { Object.assign(b, res, { state: "known", src: b.src === "added" ? "added" : "you" }); remember(b); } refresh(); });
  const go = async (file) => {
    $(".scan-intro", box).classList.add("done"); busy++;
    const url = URL.createObjectURL(file), el = document.createElement("section"); el.className = "card fscan";
    el.innerHTML = `<div class="fstage"><img src="${url}" alt="Your photo"><div class="fboxes"></div><div class="fdraw" hidden></div></div>
      <div class="fstat"><p class="small fst">Looking…</p><div class="bar"><i class="fp" style="width:3%;background:var(--green)"></i></div></div>
      <div class="flegend small"><span><i class="lg known"></i>Identified</span><span><i class="lg ask"></i>What's this?</span><span><i class="lg maybe"></i>Maybe food</span></div>
      <button class="btn ghost sm fout">${icon("scan", 16)} Outline something we missed</button>`;
    $("#fstages", box).appendChild(el);
    const img = $("img", el); await img.decode().catch(() => {});
    const g = { el, img, boxes: [], W: img.naturalWidth, H: img.naturalHeight }; stages.push(g);
    $(".fout", el).onclick = () => outline(g);
    // AI vision (when your server has it) looks at the whole photo at once, like a person would; the phone's own readers run alongside
    const aiP = aiOn() ? import("../ai.js").then((A) => A.vision("fridge", file, 1536)).catch((e) => ({ error: e.message })) : null;
    if (aiP) $(".fst", el).textContent = "AI is looking at your photo…";
    const { readFridge } = await import("../vision.js");
    try { const res = await readFridge(file, (p, msg) => { $(".fp", el).style.width = Math.round(p * 100) + "%"; $(".fst", el).textContent = msg; }, (b) => { if (!g.boxes.includes(b)) g.boxes.push(b); drawStage(g); });
      for (const x of res.extra) if (!extra.find((y) => y.name === x.name)) extra.push(x); } catch (e) { console.warn(e); }
    if (aiP) { $(".fst", el).textContent = "Finishing the AI look…"; const r = await aiP; if (r && r.items) aiMerge(g, r.items); else if (r && r.error) toast("AI: " + r.error); }
    busy--; const k = g.boxes.filter((b) => b.state === "known").length, q = g.boxes.filter((b) => b.state === "ask" || b.state === "maybe").length;
    $(".fstat", el).innerHTML = `<p class="small"><b>${k} identified</b>${q ? `, ${q} to name` : ""}. Tap any outline to change it.</p>`;
    $("#fmore", box).hidden = false; refresh();
  };
  // drag on the photo to add a box
  const outline = (g) => { const d = $(".fdraw", g.el); d.hidden = false; toast("Drag a box around the item"); let s0 = null, sel = null;
    const pt = (e) => { const r = $(".fstage", g.el).getBoundingClientRect(); return { x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), y: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)) }; };
    d.onpointerdown = (e) => { s0 = pt(e); sel = document.createElement("i"); sel.className = "fsel"; d.appendChild(sel); d.setPointerCapture(e.pointerId); };
    d.onpointermove = (e) => { if (!s0) return; const q = pt(e); Object.assign(sel.style, { left: Math.min(s0.x, q.x) * 100 + "%", top: Math.min(s0.y, q.y) * 100 + "%", width: Math.abs(q.x - s0.x) * 100 + "%", height: Math.abs(q.y - s0.y) * 100 + "%" }); };
    d.onpointerup = async (e) => { if (!s0) return; const q = pt(e), b = { x: Math.min(s0.x, q.x) * g.W, y: Math.min(s0.y, q.y) * g.H, w: Math.abs(q.x - s0.x) * g.W, h: Math.abs(q.y - s0.y) * g.H, state: "ask", src: "added", shape: "thing" };
      d.hidden = true; d.innerHTML = ""; s0 = null; if (b.w < g.W * 0.02 || b.h < g.H * 0.02) return toast("That box was too small. Try again");
      const { describe } = await import("../vision.js"); describe(g.img, b); g.boxes.push(b); refresh(); label(g, b); }; };
  const questions = () => { const q = stages.flatMap((g) => g.boxes.filter((b) => b.state === "ask" || b.state === "maybe").map((b) => [g, b])), fq = $("#fq", box);
    fq.innerHTML = q.length ? `<section class="card"><div class="card-h"><b>${q.length} thing${q.length > 1 ? "s" : ""} we couldn't name</b><button class="link" id="fskip">Skip the rest</button></div><p class="small muted">Tap one to tell us what it is. Our best guesses come first.</p>
      <div class="fqrow">${q.map(([g, b], i) => `<button class="fq" data-q="${i}">${crop(g.img, b, 64)}<span>${b.state === "ask" ? "What's this?" : "Food?"}</span></button>`).join("")}</div></section>` : "";
    $$("[data-q]", fq).forEach((el) => el.onclick = () => { const [g, b] = q[+el.dataset.q]; label(g, b); });
    const sk = $("#fskip", fq); if (sk) sk.onclick = () => { q.forEach(([, b]) => b.state = "gone"); refresh(); }; };
  const review = () => { const items = named(), rv = $("#frev", box); items.forEach((x) => { if (!off.has(x.name)) pick.add(x.name); });
    rv.innerHTML = `<section class="card"><div class="card-h"><b>${items.length ? `You have ${items.length} thing${items.length > 1 ? "s" : ""}` : "Nothing named yet"}</b></div>
      ${items.length ? `<p class="small muted">Untick anything that's wrong.</p>` : `<p class="small muted">Tap the outlines above, or add what you see below.</p>`}
      <div id="fl">${items.map((x) => fitem(x, pick.has(x.name))).join("")}</div><div id="fadd"></div>
      <button class="btn big" id="fsave">${icon("check", 20)} Add to my kitchen</button></section>`;
    $$("[data-t]", rv).forEach((b) => b.onclick = () => { const n = b.dataset.t; if (pick.has(n)) { pick.delete(n); off.add(n); } else { pick.add(n); off.delete(n); } b.classList.toggle("on", pick.has(n)); ideas(); });
    addPicker($("#fadd", rv), (p) => { extra.push({ id: p.id, name: (p.brand ? p.brand + " " : "") + p.name, src: "added" }); refresh(); }, "Add something we missed");
    $("#fsave", rv).onclick = () => { const chosen = named().filter((x) => pick.has(x.name)); if (!chosen.length) return toast("Pick at least one item");
      for (const x of chosen) {
        if (x.off) { const p = { id: x.off.id, name: x.name, img: x.off.img, cat: "Other", lab: x.off.lab, allergens: x.off.allergens, tags: [] }; if (!S.inv.find((i) => i.id === p.id)) S.inv.push({ id: p.id, name: p.name, qty: 1, at: today(), exp: null, src: "photo", p }); }
        else if (x.id && productById(x.id) && !String(x.id).startsWith("x:")) addInv([{ id: x.id, name: x.name }], "photo");
        else { const id = x.id || slugId(x.name); if (!S.inv.find((i) => i.id === id)) S.inv.push({ id, name: x.name, qty: 1, at: today(), exp: null, src: "photo", p: { id, name: x.name, img: x.img, cat: "Other", tags: [], custom: true } }); } }
      save(); toast(`${chosen.length} item${chosen.length > 1 ? "s" : ""} added to your kitchen`); nav("cook", "have"); }; };
  // what you can make: everything you named here plus what the app already knows you have (your kitchen and staples)
  const ideas = () => { const items = named().filter((x) => pick.has(x.name)), fi = $("#fideas", box);
    // by default only what's in these photos (plus the staples you said you always keep); your saved kitchen counts only if you switch it on
    const useK = !!S.ideasKitchen, here = new Set(items.map((x) => x.id).filter(Boolean));
    // the same ingredient by another name: grape jelly does the job of jam, American slices of cheddar, any loaf of bread
    for (const x of items) for (const [id, rx] of SYN) if (rx.test(x.name)) here.add(id);
    const kitchen = new Set(useK ? haveIds() : S.answers.pantry), ids = new Set([...here, ...kitchen]);
    const names = items.map((x) => x.name).concat(useK ? S.inv.map((x) => x.name || "") : []);
    const scored = RECIPES.map((r) => { const need = r.ing.filter(([id]) => !MINOR.test(id)), miss = need.filter(([id]) => !ids.has(id)), used = r.ing.filter(([id]) => here.has(id)).length, fit = recipeFits(r); return { r, miss, used, fit: fit.ok, why: fit.why }; })
      .filter((x) => x.fit && x.miss.length <= 2 && (x.used || !here.size)).sort((a, b) => a.miss.length - b.miss.length || b.used - a.used || a.r.min - b.r.min);
    const ready = scored.filter((x) => !x.miss.length).slice(0, 8), close = scored.filter((x) => x.miss.length).slice(0, 8), quick = quickIdeas(ids, names);
    const nm = (id) => esc(((productById(id) || {}).name || id).replace(/\s*\(.*?\)/, "").toLowerCase());
    const row = ({ r, miss }) => { const fromK = r.ing.filter(([id]) => !here.has(id) && kitchen.has(id) && !MINOR.test(id)).map(([id]) => nm(id));
      return `<div class="meal"><button class="grow mrow" data-rc="${r.id}">${recipePic(r, "sm")}<span class="grow"><b>${esc(r.name)}</b><em>Uses ${r.ing.filter(([id]) => here.has(id)).map(([id]) => nm(id)).join(", ") || "your staples"}${fromK.length ? ` + ${fromK.join(", ")} from ${useK ? "your kitchen" : "your staples"}` : ""}${miss.length ? ` · <b class="miss">missing ${miss.map(([id]) => nm(id)).join(" and ")}</b>` : ""} · ${r.min} min</em></span></button>${miss.length ? `<button class="round sm" data-addm="${r.id}" aria-label="Add missing to list">${icon("plus", 16)}</button>` : icon("chevron-right", 18)}</div>`; };
    fi.innerHTML = `<section class="card"><div class="card-h"><b>${icon("chef-hat", 18)} What you can make</b></div>
      <label class="small row-i kchk"><input type="checkbox" id="usek" ${useK ? "checked" : ""}> Also use what's already in my kitchen (${S.inv.length} items saved)</label>
      ${aiOn() ? `<button class="btn ghost sm" id="aichef">${icon("sparkles", 16)} Invent recipes with AI from what I have</button><div id="aichefr"></div>` : ""}
      ${ready.length ? `<h4 class="fh">Ready now</h4>${ready.map(row).join("")}` : ""}
      ${close.length ? `<h4 class="fh">One or two things away</h4>${close.map(row).join("")}` : ""}
      ${quick.length ? `<h4 class="fh">Quick ideas</h4>${quick.map((q) => `<div class="meal static"><span class="pic sm">${icon("sparkle", 20)}</span><span class="grow"><b>${esc(q.name)}</b><em>${esc(q.how)}</em></span></div>`).join("")}` : ""}
      ${!ready.length && !close.length && !quick.length ? `<p class="small muted">Name a few more things above (or add another photo) and recipes will show up here.</p>` : ""}</section>`;
    $("#usek", fi).onchange = (e) => { S.ideasKitchen = e.target.checked; save(); ideas(); };
    const ac = $("#aichef", fi); if (ac) ac.onclick = () => aiChef($("#aichefr", fi), items.map((x) => x.name).concat([...kitchen].map((id) => (productById(id) || {}).name).filter(Boolean)), ac);
    $$("[data-rc]", fi).forEach((b) => b.onclick = async () => { const { openRecipe } = await import("./cook.js"); openRecipe(RECIPES.find((r) => r.id === b.dataset.rc)); });
    $$("[data-addm]", fi).forEach((b) => b.onclick = () => { const x = scored.find((y) => y.r.id === b.dataset.addm); for (const [id] of x.miss) if (!S.list.find((l) => l.id === id)) S.list.push({ id, qty: 1 }); save(); toast("Added to your shopping list"); }); };
  const fitem = (x, on) => { const p = x.id ? productById(x.id) : null, im = p && p.img ? p : x.off ? { img: x.off.img } : x.img ? { img: x.img } : x.id && !String(x.id).startsWith("x:") ? { id: x.id } : { name: x.name };
    return `<button class="ftog${on ? " on" : ""}" data-t="${esc(x.name)}">${pic(im, "sm")}<span class="grow"><b>${esc(x.name)}</b><em>${{ ai: "seen by AI", seen: "spotted in the photo", label: "read on the label", barcode: "from its barcode", added: "added by you", you: "named by you", remembered: "you named this before" }[x.src] || ""}</em></span><i class="tick">${icon("check", 14)}</i></button>`; };
  const many = async (files) => { for (const f of files) await go(f); };
  $("#ff", box).onchange = (e) => e.target.files[0] && go(e.target.files[0]);
  $("#ff2", box).onchange = (e) => e.target.files.length && many([...e.target.files]);
  $("#ff3", box).onchange = (e) => { if (e.target.files[0]) go(e.target.files[0]); e.target.value = ""; };
}

// a small picture of one box, for the questions row and the "What's this?" sheet
function crop(img, b, size) { const c = document.createElement("canvas"), k = size / Math.max(b.w, b.h); c.width = Math.max(1, Math.round(b.w * k)); c.height = Math.max(1, Math.round(b.h * k));
  c.getContext("2d").drawImage(img, b.x, b.y, b.w, b.h, 0, 0, c.width, c.height); return `<img class="fcrop" src="${c.toDataURL("image/jpeg", 0.8)}" alt="">`; }
// "What's this?": guesses first, then type anything (catalog, everyday foods and the full USDA list as you type; or keep exactly what you typed)
function labelSheet(b, img, done) {
  const g = b.guesses || [];
  sheet(`<div class="fls">${crop(img, b, 220)}<h2>${b.state === "known" ? "Is this " + esc(b.name) + "?" : b.state === "ask" ? "What's this?" : "Is this food?"}</h2>
    ${b.state !== "known" && b.color ? `<p class="small muted">Looks like a ${esc(b.color)} ${esc(b.kind || (b.shape === "bottle" ? "bottle" : b.shape === "jar" ? "jar or tub" : "item"))}.</p>` : ""}
    ${g.length ? `<p class="small"><b>Best guesses</b></p><div class="chips-row">${g.map((x, i) => `<button class="fchip${x.mine ? " mine" : ""}" data-g="${i}">${x.mine ? icon("sparkle", 12) + " " : ""}${esc(x.name)}</button>`).join("")}</div>` : ""}
    <p class="small"><b>Or type what it is</b></p><input class="search" id="lq" placeholder="e.g. apple cider, BBQ sauce, leftovers" autocomplete="off"><div id="lr" class="lr"></div>
    <div class="row gap"><button class="btn ghost" id="lgone">${b.state === "known" ? "Remove this" : "Not food"}</button><button class="btn ghost" data-close>Cancel</button></div></div>`, (el, close) => {
  const fin = (r) => { close(); done(r); };
  $$("[data-g]", el).forEach((x) => x.onclick = () => { const v = g[+x.dataset.g]; fin({ name: v.name, id: v.id || slugId(v.name) }); });
  $("#lgone", el).onclick = () => fin("gone");
  const q = $("#lq", el), r = $("#lr", el); let U = null; usda().then((d) => U = d).catch(() => {});
  q.oninput = () => { const v = q.value.trim(), lv = v.toLowerCase(); if (v.length < 2) { r.innerHTML = ""; return; }
    const hits = [], seen = new Set(), addH = (name, id, sub) => { const k = name.toLowerCase(); if (seen.has(k)) return; seen.add(k); hits.push({ name, id, sub }); };
    for (const [n, id] of VOCAB) if (n.toLowerCase().includes(lv)) addH(n, id || slugId(n), "");
    for (const p of CATALOG) if (p.name.toLowerCase().includes(lv)) addH(p.name, p.id, "");
    if (U) for (const row of U.rows) { if (hits.length >= 9) break; if (row.low.includes(lv)) addH(row.f[1], "u:" + row.f[0], "USDA"); }
    r.innerHTML = `<button class="lopt mine" data-n="${esc(v)}">${icon("plus", 14)} Use “${esc(v)}”</button>` + hits.slice(0, 9).map((h, i) => `<button class="lopt" data-h="${i}">${esc(h.name)}${h.sub ? `<small> ${h.sub}</small>` : ""}</button>`).join("");
    $$("[data-h]", r).forEach((x) => x.onclick = () => { const h = hits[+x.dataset.h]; fin({ name: h.name, id: h.id }); });
    $("[data-n]", r).onclick = () => { const n = v.charAt(0).toUpperCase() + v.slice(1); const m = VOCAB.find((x) => x[0].toLowerCase() === lv); fin({ name: m ? m[0] : n, id: m && m[1] ? m[1] : slugId(n) }); }; };
  q.onkeydown = (e) => { if (e.key === "Enter" && q.value.trim()) $("[data-n]", r) ? $("[data-n]", r).click() : null; };
  });
}

// ---------------------------------------------------------------- AI chef: new recipes from exactly what you have
async function aiChef(box, have, btn) {
  btn.disabled = true; btn.textContent = "Thinking up recipes…";
  try { const A = await import("../ai.js"); const r = await A.text("recipe", { text: [...new Set(have)].join(", "), restrictions: (S.answers.restrictions || []).concat((S.answers.dislikes || []).map((d) => "no " + d)).join(", ") || "none",
      goal: ({ lose: "lose weight: high protein, filling, lower calorie", gain: "build muscle: high protein, enough calories", maintain: "balanced", health: "eat healthier" })[S.answers.members[0].goal] || "balanced", tools: (S.answers.tools || []).join(", ") });
    box.innerHTML = (r.recipes || []).map((x, i) => `<details class="aichef"><summary><b>${esc(x.name)}</b><em>${x.minutes ? x.minutes + " min · " : ""}${x.kcal ? Math.round(x.kcal) + " kcal · " : ""}${x.protein ? Math.round(x.protein) + " g protein" : ""}</em></summary>
      ${x.why ? `<p class="small">${esc(x.why)}</p>` : ""}<p class="small"><b>Uses:</b> ${esc((x.uses || []).join(", "))}${(x.extra || []).length ? `<br><b>Also needs:</b> ${esc(x.extra.join(", "))}` : ""}</p><ol class="small">${(x.steps || []).map((st) => `<li>${esc(st)}</li>`).join("")}</ol>
      ${(x.extra || []).length ? `<button class="btn ghost sm" data-ex="${i}">${icon("plus", 14)} Add what's missing to my list</button>` : ""}</details>`).join("") || `<p class="small muted">No ideas came back. Try again.</p>`;
    $$("[data-ex]", box).forEach((b) => b.onclick = () => { for (const n of r.recipes[+b.dataset.ex].extra) { const id = "ai:" + n.toLowerCase().replace(/[^a-z0-9]+/g, "-"); if (!S.list.find((l) => l.id === id)) S.list.push({ id, name: n, qty: 1, p: { id, name: n, cat: "Other", tags: [] } }); } save(); toast("Added to your list"); });
    btn.remove();
  } catch (e) { btn.disabled = false; btn.textContent = "Invent recipes with AI from what I have"; toast(e.message); }
}

// fold the AI's list into the outlines: a name for an outline it agrees on, a new outline where it saw something, a question where it's unsure
const sigw = (n) => String(n || "").toLowerCase().replace(/['’]/g, "").split(/[^a-z]+/).filter((w) => w.length >= 3 && !/^(the|and|with|sauce|bottle|jar|pack)$/.test(w));
function aiMerge(g, items) {
  for (const it of items) { if (!it || !it.name) continue;
    const nm = it.name.charAt(0).toUpperCase() + it.name.slice(1), conf = +it.confidence || 0.6, words = sigw(nm + " " + (it.brand || ""));
    let b = null; if (Array.isArray(it.box) && it.box.length === 4) { const [x0, y0, x1, y1] = it.box.map(Number); if (x1 > x0 && y1 > y0) b = { x: x0 / 1000 * g.W, y: y0 / 1000 * g.H, w: (x1 - x0) / 1000 * g.W, h: (y1 - y0) / 1000 * g.H }; }
    // already named by the phone (from its label)? keep the label's reading
    const same = g.boxes.find((o) => o.state === "known" && sigw(o.name).some((w) => words.includes(w))); if (same) { same.ai = true; continue; }
    const under = b && g.boxes.find((o) => o.state !== "known" && o.state !== "gone" && overlap(o, b) > 0.35);
    const v = VOCAB.find((x) => x[0].toLowerCase() === nm.toLowerCase()), id = v && v[1] ? v[1] : slugId(nm), label = (it.brand && !nm.toLowerCase().includes(it.brand.toLowerCase()) ? it.brand + " " : "") + nm;
    const info = { name: label, id, src: "ai", conf, aiText: it.label || "" };
    if (conf < 0.45) { const tgt = under || (b && Object.assign(b, { state: "ask", src: "ai", shape: "thing" })); if (tgt) { tgt.guesses = [{ name: label, id }].concat(tgt.guesses || []); if (!under) g.boxes.push(tgt); } continue; }
    if (under) Object.assign(under, info, { state: "known" }); else if (b) g.boxes.push(Object.assign(b, info, { state: "known", shape: "thing" })); else g.boxes.push(Object.assign({ x: 0, y: 0, w: 0, h: 0, state: "known", hidden: true }, info)); }
}
const overlap = (a, b) => { const x0 = Math.max(a.x, b.x), y0 = Math.max(a.y, b.y), x1 = Math.min(a.x + a.w, b.x + b.w), y1 = Math.min(a.y + a.h, b.y + b.h); const i = Math.max(0, x1 - x0) * Math.max(0, y1 - y0); return i / Math.min(a.w * a.h, b.w * b.h || 1); };
