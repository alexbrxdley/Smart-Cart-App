// Account & settings: your answers (each opens its setup question again), data sources, sign out.
import * as Scene from "../scene.js";
import { APP, S, save, reset, $, $$, esc, money0, makePlan, toast, storeById, sheet } from "../core.js";
import { STEPS, flow } from "../onboarding.js";
import { icon } from "../icons.js";
import { hashPassword, checkPassword, strength, pwField, bindPw } from "../auth.js";
import { GOALS, planSentence } from "../core.js";
import { wipe, hold } from "../feel.js";

const SUM = {
  goals: () => S.answers.goals.length + " picked", blockers: () => S.answers.blockers.length + " picked",
  stores: () => (S.answers.zip ? S.answers.zip + " · " : "") + S.answers.stores.map((s) => storeById(s).name).slice(0, 3).join(", ") + (S.answers.stores.length > 3 ? " +" + (S.answers.stores.length - 3) : "") || "none",
  members: () => (GOALS[S.answers.members[0].goal] || "") + " · " + S.answers.members.map((m) => m.name).join(", "), meals: () => S.answers.meals.join(", "),
  days: () => S.answers.mealPrep ? "Meal prep once a week" : Object.values(S.answers.days).filter(Boolean).length + " days", restrictions: () => (S.answers.restrictions.length + S.answers.dislikes.length) + " set",
  tools: () => S.answers.tools.length + " tools", budget: () => money0(S.answers.budget) + "/week", pantry: () => S.answers.pantry.length + " items"
};

export function account(el, nav, _, root) {
  const a = S.account || { name: "Guest", email: "" };
  el.innerHTML = `<header class="top"><button class="back" id="b" aria-label="Back">${icon("chevron-left", 22)}</button><h1>Account</h1></header>
    <section class="card prof"><label class="avatar lg edit" title="Change your photo">${a.photo ? `<img src="${a.photo}" alt="">` : `<span class="av-i">${esc((a.name || "?").trim()[0] || "?").toUpperCase()}</span>`}<i class="cam">${icon("camera", 13)}</i><input type="file" id="pp" accept="image/*" hidden></label>
      <div class="grow"><b>${esc(a.name)}</b><p class="small muted">${esc(a.email)}</p><div class="row gap"><label class="link small">${a.photo ? "Change photo" : "Add a profile photo"}<input type="file" id="pp2" accept="image/*" hidden></label>${a.photo ? `<button class="link small bad" id="pprm">Remove</button>` : ""}</div></div></section>
    <section class="card" id="cloudc"></section>
    <section class="card"><div class="card-h"><b>${icon("sparkles", 18)} Appearance</b></div>
      <div class="looks">${[["light", "Light"], ["dark", "Black"], ["spatial", "Spatial"]].map(([k, l]) => `<button class="look${(localStorage.getItem("sc.look") || "light") === k ? " on" : ""}" data-look="${k}"><i class="l-${k}"></i>${l}</button>`).join("")}</div></section>
    <section class="card"><div class="card-h"><b>${icon("sparkles", 18)} AI</b><span class="small ${S.ai && S.ai.on ? "good" : "muted"}">${S.ai && S.ai.on ? "on" : "not available right now"}</span></div>
      <p class="small">AI powers meal photos (calories from a picture), describing meals in words, the fridge scan's best reading and AI recipes from what you have. Your photos go only to the AI service, never anywhere else.</p></section>
    <section class="card"><div class="card-h"><b>Your plan</b></div><p>${planSentence()}</p></section>
    <section class="card"><button class="setrow" id="fprefs">${icon("sliders", 18)}<span>Food settings</span><em>nutrients, kitchen tools, time</em>${icon("chevron-right", 16)}</button></section>
    <section class="card"><div class="card-h"><b>Your answers</b></div>${STEPS.slice(0, -1).map((s, i) => `<button class="setrow" data-i="${i}"><span>${esc(s.title)}</span><em>${esc(SUM[s.key] ? SUM[s.key]() : "")}</em>${icon("chevron-right", 16)}</button>`).join("")}</section>
    <section class="card" id="famcard"><div class="card-h"><b>${icon("users", 18)} Family</b><span class="small ${S.family ? "good" : "muted"}">${S.family ? esc(S.family.name) : "not in one"}</span></div>
      ${S.family ? `<div class="faces" tabindex="0" aria-hidden="true">${[(a.name || "?")].concat(S.family.people.map((p) => p.name || "?")).slice(0, 7).map((n, i) => `<span class="avatar" style="background:${["#2F9E5F", "#8A5A3B", "#E4533A", "#B07A12", "#3F7FA8", "#7A5CA8", "#4B7A52"][i % 7]}">${esc(n[0].toUpperCase())}</span>`).join("")}</div><p class="small">You're in <b>${esc(S.family.name)}</b> with ${S.family.people.length ? esc(S.family.people.map((p) => p.name).join(", ")) : "nobody else yet"}. Share the code so others can join from their own Smart Cart.</p>
        <div class="famcode"><b>${esc(S.family.code)}</b><button class="btn ghost sm" id="fcopy">${icon("copy", 16)} Copy invite</button></div>
        ${modeSeg()}<div class="row gap"><button class="btn ghost sm" id="fsync">${icon("refresh-cw", 16)} Sync now</button><button class="btn ghost sm bad" id="fleave">Leave family</button></div>`
      : `<p class="small">Living together or home for the holidays? Join your family's group to plan and shop for everyone. Switch to <b>Just me</b> any time and the app only uses your own needs again.</p>
        <div class="row gap"><button class="btn" id="fnew">${icon("house-plus", 18)} Start a family</button><button class="btn ghost" id="fjoin">${icon("user-plus", 18)} Join with a code</button></div>`}
      <p class="small muted">Shared with your family: your first name, calorie and protein targets, food restrictions and dislikes, and your shopping list. Never your weight, body details, password or logs. ${S.server ? "" : "Families need your Smart Cart server (below), because phones share through it."}</p></section>
    <section class="card"><div class="card-h"><b>Reminders</b><span class="small ${S.notify && S.notify.on ? "good" : "muted"}">${S.notify && S.notify.on ? "on" : "off"}</span></div>
      <p class="small">Heads-ups before you shop and cook, thaw reminders, food about to go bad, coupons about to expire, items running low, price drops, protein left for the day, and a calendar you can add to your phone.</p><button class="btn ghost" id="rem">Reminder settings</button></section>
    <section class="card"><div class="card-h"><b>${icon("rocket", 18)} Automation</b><span class="small ${S.auto && (S.auto.autopilot || S.auto.autoAdd) ? "good" : "muted"}">${S.auto && S.auto.autopilot ? "autopilot on" : S.auto && S.auto.autoAdd ? "auto-restock on" : "suggestions only"}</span></div>
      <p class="small">Learns how often you buy things and adds them before you run out, finds the cheapest way to shop your list, watches prices on what you buy, and can plan your week and build your list by itself.</p><button class="btn ghost" id="auto">Automation settings</button></section>
    <section class="card"><div class="card-h"><b>${icon("layers", 18)} Home Screen widgets</b></div>
      <p class="small">Calories and protein left, your list, deals and what's running low, your next reminder and your weekly budget, right on your Home Screen and Lock Screen.</p><button class="btn ghost" id="wgt">See the widgets</button></section>
    <details class="card adv"><summary><b>${icon("settings", 18)} Advanced</b><span class="small muted">for the app's owner</span></summary>
    <div class="adv-in"><div class="card-h"><b>Data server</b><span class="small ${S.server ? "good" : "muted"}" id="sst">${S.server ? "on" : "off"}</span></div>
      <p class="small">The server the app talks to (accounts, backup, AI, live Kroger prices). Normally <b>https://smart-cart-app.com/api</b>.</p>
      <div class="row2"><input class="search" id="srv" placeholder="https://smart-cart-app.com/api" value="${esc(S.server)}"><button class="btn" id="srvs">Save</button></div></div>
    <div class="adv-in"><div class="card-h"><b>AI setup</b><span class="small ${S.ai && S.ai.on ? "good" : "muted"}">${S.ai && S.ai.on ? "on · " + esc(S.ai.by) : "off"}</span></div>
      <p class="small">AI powers meal photos (calories from a picture), describing meals in words, the fridge scan's best reading, and AI recipes from what you have. It runs on your own Smart Cart server, so your photos go only to the AI service you pick.</p>
      ${S.ai && S.ai.on ? `<button class="btn ghost sm" id="aichk">${icon("refresh-cw", 14)} Check again</button>` : `<ol class="small howto"><li>Open your worker on dash.cloudflare.com → <b>Settings → Bindings → Add → Workers AI</b>, name it <b>AI</b>, save. (Free daily allowance.)</li><li>Paste the new <b>server/worker.js</b> from this version and deploy.</li><li>Come back here and tap <b>Check again</b>.</li></ol><p class="small muted">More accurate option: add a secret <b>OPENAI_API_KEY</b> to the worker instead (paid per photo, a fraction of a cent).</p><button class="btn ghost sm" id="aichk">${icon("refresh-cw", 14)} Check again</button>`}</div>
    <div class="adv-in"><div class="card-h"><b>Store logos</b><span class="small ${S.logo ? "good" : "muted"}">${S.logo ? "on" : "off"}</span></div>
      <p class="small">Stores show as color badges. To show their official logos, get a free Brandfetch Logo API client ID (brandfetch.com/developers) and paste it here; logos then load from Brandfetch under its terms.</p>
      <div class="row2"><input class="search" id="lk" placeholder="Brandfetch client ID" value="${esc(S.logo || "")}"><button class="btn" id="lks">Save</button></div></div>
    </details>
    <section class="card"><div class="card-h"><b>About the data</b></div>
      <p class="small"><b>Nutrition</b>: USDA FoodData Central (SR Legacy, 7,793 foods) for groceries and restaurant foods; real package labels from <b>Open Food Facts</b> (ODbL) for brands and anything you scan.</p>
      <p class="small"><b>Prices</b>: ALDI's online shelf at aldi.us (one store, Rensselaer NY, read Dec 24, 2026; online prices can differ from the shelf), Kroger's official API when your server is on, and your own receipts. Nothing is estimated: an item without a real price says so.</p>
      <p class="small"><b>Stores near you</b>: OpenStreetMap. <b>ZIP lookup</b>: Zippopotam.us.</p></section>
    <section class="card"><div class="card-h"><b>Security</b><span class="small ${a.pw ? "good" : "bad"}">${a.pw ? "password set" : "no password"}</span></div>
      <p class="small">${a.pw ? "Your password is stored only as a salted PBKDF2 hash. Signing out locks the app until it's entered." : "Add a password so nobody else using this phone can open your account."}</p><button class="btn ghost" id="pwc">${icon("key-round", 18)} ${a.pw ? "Change password" : "Create a password"}</button></section>
    <section class="card"><div class="card-h"><b>Help</b></div>${[["support", "Support"], ["privacy", "Privacy policy"], ["terms", "Terms"]].map(([p, l]) => `<a class="setrow" href="https://smart-cart-app.com/${p}" target="_blank" rel="noopener"><span>${l}</span>${icon("chevron-right", 16)}</a>`).join("")}</section>
    <section class="card"><button class="setrow" id="out"><span>Sign out</span>${icon("log-out", 16)}</button><button class="setrow bad" id="wipe"><span>Hold to delete everything on this phone</span>${icon("trash-2", 16)}</button></section>
    <p class="small muted center"><img src="assets/logo.svg" alt="" class="foot-logo"><br>${APP.name} · version 1.0 (update 26)</p>`;
  $("#b", el).onclick = () => nav("today");
  $("#fprefs", el).onclick = () => import("../prefs.js").then((P) => P.prefsSheet(() => nav("account")));
  $("#rem", el).onclick = () => import("../remind.js").then((R) => R.remindersSheet(() => nav("account")));
  $$("[data-look]", el).forEach((b) => b.onclick = (e) => wipe(() => { setLook(b.dataset.look); $$("[data-look]", el).forEach((x) => x.classList.toggle("on", x === b)); }, { x: e.clientX || innerWidth / 2, y: e.clientY || 200 }));   // (stays where you are on the page)
  $("#auto", el).onclick = () => import("./smartui.js").then((M) => M.automationSheet(() => nav("account")));
  $("#wgt", el).onclick = () => import("../widgets.js").then((W) => W.widgetsSheet()); import("../widgets.js").then((W) => { if (!W.widgetsReady()) $("#wgt", el).closest("section").hidden = true; });
  $("#lks", el).onclick = () => { S.logo = $("#lk", el).value.trim(); save(); toast(S.logo ? "Store logos on" : "Store logos off"); nav("account"); };
  $("#srvs", el).onclick = async () => { const v = $("#srv", el).value.trim().replace(/\/$/, ""); if (v && !/^https:\/\//.test(v)) return toast("Use the https:// address");
    S.server = v; save(); if (!v) { toast("Server off"); return nav("account"); }
    try { const r = await fetch(v + "/health").then((x) => x.json()); S.ai = { on: !!r.ai, by: r.ai || "", day: "" }; save(); toast(r.ok ? "Connected: " + (r.kroger ? "Kroger on" : "Kroger keys missing") : "Server answered, but not OK"); } catch (e) { toast("Couldn't reach that server"); } nav("account"); };
  $$(".setrow[data-i]", el).forEach((b) => b.onclick = () => flow(root, +b.dataset.i, () => { S.plan = makePlan(); save(); toast("Saved. Your plan was updated"); nav("account"); }, true));
  $("#out", el).onclick = async () => {
    const C = await import("../cloud.js");
    if (!C.signedIn() && !S.account.pw) return toast("Create a password first, so you can sign back in");
    if (!confirm(C.signedIn() ? "Sign out? Sign back in with your email and password, on this phone or any other." : "Sign out of this phone?")) return;
    if (C.signedIn()) { await C.push(true).catch(() => {}); await C.signOutCloud(); }
    S.signedOut = true; save(); location.reload(); };
  $("#pwc", el).onclick = () => pwSheet(() => nav("account"));
  const setPhoto = async (f) => { if (!f) return; toast("Saving your photo…");
    try { const src = await loadImage(f), W = src.width || src.naturalWidth, H = src.height || src.naturalHeight, n = Math.min(W, H), c = document.createElement("canvas"); c.width = c.height = 256;
      c.getContext("2d").drawImage(src, (W - n) / 2, (H - n) / 2, n, n, 0, 0, 256, 256);
      S.account = S.account || { name: "Me", email: "" }; S.account.photo = c.toDataURL("image/jpeg", 0.85); save(); if (S.account.photo.length < 1000) throw new Error("empty"); toast("Profile photo saved"); nav("account"); }
    catch (e) { toast("That photo format didn't work. Try a screenshot or a JPEG"); } };
  $("#pp", el).onchange = (e) => setPhoto(e.target.files[0]); $("#pp2", el).onchange = (e) => setPhoto(e.target.files[0]);
  const pr = $("#pprm", el); if (pr) pr.onclick = () => { delete S.account.photo; save(); nav("account"); };
  $("#aichk", el).onclick = async () => { const A = await import("../ai.js"); const on = await A.checkAI(true); toast(on ? "AI is on (" + S.ai.by + ")" : "AI isn't switched on on the server yet (Advanced → AI setup)"); nav("account"); };
  bindFamily(el, () => nav("account"));
  import("./pro.js").then((M) => M.cloudCard($("#cloudc", el), () => nav("account")));
  hold($("#wipe", el), () => { reset(); location.reload(); }, 1800);
}

function pwSheet(after) {
  const has = !!(S.account && S.account.pw);
  sheet(`<h3>${has ? "Change password" : "Create a password"}</h3>${has ? pwField("p0", "Current password", { auto: "current-password" }) : ""}${pwField("p1", "New password", { meter: true })}${pwField("p2", "Confirm new password")}<button class="btn big" id="ps">Save password</button>`, (sh, close) => {
    if (has) bindPw(sh, "p0"); bindPw(sh, "p1", { meter: true, email: () => S.account.email }); bindPw(sh, "p2");
    $("#ps", sh).onclick = async () => { const p1 = $("#p1", sh).value;
      if (has && !(await checkPassword($("#p0", sh).value, S.account.pw))) return toast("Your current password isn't right");
      const st = strength(p1, S.account.email); if (!st.ok) return toast("Make it stronger: " + st.tips.join(", ")); if (p1 !== $("#p2", sh).value) return toast("The passwords don't match");
      S.account.pw = await hashPassword(p1); save(); toast("Password saved"); close(); after && after(); };
  });
}

// ---------------------------------------------------------------- family
export const modeSeg = () => S.family ? `<div class="seg mode" id="fmode"><button data-m="me" class="${S.mode !== "family" ? "on" : ""}">${icon("user", 15)} Just me</button><button data-m="family" class="${S.mode === "family" ? "on" : ""}">${icon("users", 15)} Family</button></div>` : "";
export function bindMode(el, after) { $$("#fmode [data-m]", el).forEach((b) => b.onclick = async () => { const F = await import("../family.js"); F.setMode(b.dataset.m);
  toast(b.dataset.m === "family" ? "Planning and shopping for the whole family" : "Back to just you"); after(); if (b.dataset.m === "family") F.syncFamily().then(after).catch(() => {}); }); }
function bindFamily(el, after) {
  bindMode(el, after);
  const F = () => import("../family.js");
  const nw = $("#fnew", el); if (nw) nw.onclick = async () => { if ((await import("../cloud.js")).needPro("family", after)) return; newFam(); };
  const newFam = () => sheet(`<h3>Start a family</h3><p class="small muted">Give it a name everyone will recognize.</p><input class="search" id="fn" placeholder="The Bradleys" maxlength="40"><button class="btn big" id="fgo">Create</button>`, (sh, close) => {
    $("#fgo", sh).onclick = async () => { const n = $("#fn", sh).value.trim(); if (!n) return toast("Name it first"); $("#fgo", sh).textContent = "Creating…";
      try { const f = await (await F()).createFamily(n); close(); toast("Family created. Share the code " + f.code); after(); } catch (e) { $("#fgo", sh).textContent = "Create"; toast(e.message); } }; });
  const jn = $("#fjoin", el); if (jn) jn.onclick = () => sheet(`<h3>Join a family</h3><p class="small muted">Ask someone in the family for the 6-letter code in their Account screen.</p><input class="search code" id="fc" placeholder="ABC123" maxlength="6" autocapitalize="characters"><button class="btn big" id="fgo">Join</button>`, (sh, close) => {
    $("#fgo", sh).onclick = async () => { const c = $("#fc", sh).value.trim(); if (c.length !== 6) return toast("The code has 6 letters and numbers"); $("#fgo", sh).textContent = "Joining…";
      try { const f = await (await F()).joinFamily(c); close(); toast("You joined " + f.name); after(); } catch (e) { $("#fgo", sh).textContent = "Join"; toast(e.message); } }; });
  const cp = $("#fcopy", el); if (cp) cp.onclick = async () => { const t = `Join our family on Smart Cart: open Account → Family → Join with a code, and enter ${S.family.code}`;
    try { if (navigator.share) await navigator.share({ text: t }); else (await import("../feel.js")).copy(cp, t); } catch (e) {} };
  const sy = $("#fsync", el); if (sy) sy.onclick = async () => { try { await (await F()).syncFamily(); toast("Up to date"); } catch (e) { toast(e.message); } after(); };
  const lv = $("#fleave", el); if (lv) lv.onclick = async () => { if (!confirm("Leave " + S.family.name + "? Your list stays on your phone.")) return; await (await F()).leaveFamily(); toast("You left the family"); after(); };
}

// read any photo the phone hands us: ImageBitmap (respects rotation), then <img>, then FileReader (older iPhones)
export async function loadImage(f) {
  if (window.createImageBitmap) { try { return await createImageBitmap(f, { imageOrientation: "from-image" }); } catch (e) {} }
  const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); });
  const img = new Image(); img.src = url; await new Promise((ok, no) => { img.onload = ok; img.onerror = no; }); return img;
}

// the app's look: Light, Black (gradient) or Spatial (the 3D logo that tilts with the phone); kept on this phone (and in
// your backup)
export function setLook(k) {
  if (k === "space") k = "spatial";
  const h = document.documentElement; h.classList.remove("t-dark", "t-space", "t-spatial"); if (k !== "light") h.classList.add("t-" + k);
  if (k === "spatial") { Scene.askMotion(); Scene.start(); } else Scene.stop();   // (asked right in the tap: iPhones need that)
  try { localStorage.setItem("sc.look", k); } catch (e) {}
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = k === "light" ? "#FFFFFF" : "#000000";
  S.look = k; save();
}
