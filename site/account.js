// smart-cart-app.com/account.html: sign in with your Smart Cart account and see what the app has backed up -- today's
// calories and protein, your shopping list and the cheapest way to shop it, your next grocery run, this week's meal plan,
// spending against your budget. It reads your account's backup from the data server (/api/sync), so it shows whatever you
// last did in the app (the app backs up a few seconds after every change), and it checks again every minute.
// Read-only: nothing here ever changes your data or this browser's copy of the app.
import * as C from "../app/js/core.js";
import * as Sm from "../app/js/smart.js";

const API = "/api", KEY = "sc.web", $ = (s) => document.querySelector(s), esc = C.esc, main = $("#main");
const auth = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } };
async function derive(email, pw) {   // exactly as the app does it (app/js/cloud.js): the password itself never leaves this page
  const enc = new TextEncoder(), salt = await crypto.subtle.digest("SHA-256", enc.encode("cartchart-salt:" + email.trim().toLowerCase()));
  const k = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 210000 }, k, 256);
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function call(path, body, token) {
  const h = { "Content-Type": "application/json" }; if (token) h.Authorization = "Bearer " + token;
  const r = await fetch(API + path, { method: body ? "POST" : "GET", headers: h, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error(r.status === 501 ? "Accounts aren't switched on on Smart Cart's server yet." : j.error || "The server said " + r.status); e.status = r.status; throw e; } return j;
}

// ---------------------------------------------------------------- signing in
function signInForm(msg) {
  main.innerHTML = `<form class="signin" id="f"><h1>Log in</h1><p>See your Smart Cart from any computer: today's calories, your list, your plan and your spending. Use the same email and password as in the app.</p>
    <label for="em">Email</label><input id="em" type="email" autocomplete="email" required>
    <label for="pw">Password</label><input id="pw" type="password" autocomplete="current-password" required>
    <button class="btn" id="go">Log in</button><div class="err" id="err">${esc(msg || "")}</div>
    <p style="margin:16px 0 0;font-size:13px">No account yet? Make one in the app: Account → Back up & sync. Forgot your password? Reset it in the app too.</p></form>`;
  $("#f").onsubmit = async (e) => {
    e.preventDefault(); const b = $("#go"); b.disabled = true; b.textContent = "Logging in…"; $("#err").textContent = "";
    try {
      const email = $("#em").value.trim(), key = await derive(email, $("#pw").value);
      const r = await call("/auth/login", { email, key });
      localStorage.setItem(KEY, JSON.stringify({ token: r.token, email, name: (r.me && r.me.name) || "" }));
      load();
    } catch (er) { b.disabled = false; b.textContent = "Log in"; $("#err").textContent = er.status === 401 || /wrong|match|password/i.test(er.message) ? "That email and password don't match an account." : er.message; }
  };
}
function signOut() { const a = auth(); localStorage.removeItem(KEY); if (a) call("/auth/logout", {}, a.token).catch(() => {}); signInForm(); }

// ---------------------------------------------------------------- your data
let timer = null, last = 0;
async function load(quiet) {
  const a = auth(); if (!a) return signInForm();
  try {
    const d = await call("/sync", null, a.token);
    if (!d || !d.state) { main.innerHTML = `<div class="signin"><h1>Nothing backed up yet</h1><p>Open Smart Cart on your phone and turn on Account → Back up & sync. Then this page shows your day.</p><button class="btn ghost" id="out">Log out</button></div>`; $("#out").onclick = signOut; return; }
    if (quiet && d.at === last) return;
    last = d.at;
    // (the backup, in memory only: the app's own copy in this browser is never touched)
    for (const k of Object.keys(C.S)) delete C.S[k];
    Object.assign(C.S, JSON.parse(JSON.stringify(d.state)));
    C.S.answers = Object.assign({ members: [{}], stores: [], days: {}, shop: { days: [], at: "" }, pantry: [] }, C.S.answers || {});
    ["list", "log", "spent", "inv", "weights", "saved"].forEach((k) => { if (!Array.isArray(C.S[k])) C.S[k] = []; });
    draw(a, d.at);
  } catch (er) { if (er.status === 401) { localStorage.removeItem(KEY); signInForm("You were logged out. Log in again."); } else if (!quiet) main.innerHTML = `<div class="signin"><h1>Can't reach Smart Cart</h1><p>${esc(er.message)}</p><button class="btn" id="re">Try again</button></div>`, $("#re").onclick = () => load(); }
  clearTimeout(timer); timer = setTimeout(() => load(true), 60000);
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && auth()) load(true); });

const DOW = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"], MEALS = ["breakfast", "lunch", "dinner", "snack"];
function ago(ms) { const m = Math.round((Date.now() - ms) / 60000); return m < 1 ? "just now" : m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : new Date(ms).toLocaleDateString(); }
function nextRun() {
  const sh = C.S.answers.shop || {}; if (!sh.days || !sh.days.length) return null;
  for (let k = 0; k < 8; k++) { const d = new Date(); d.setDate(d.getDate() + k); const id = DOW[d.getDay()]; if (!sh.days.includes(id)) continue;
    const [h, m] = String(sh.at || "10:00").split(":").map(Number); d.setHours(h, m || 0, 0, 0); if (d > new Date()) return d; }
  return null;
}
function draw(a, at) {
  const S = C.S, T = C.myTargets(), t = C.dayTotals(), name = (S.account && S.account.name) || a.name || "there";
  const f = Math.max(0, Math.min(1, t.kcal / Math.max(1, T.kcal))), r = 54, circ = 2 * Math.PI * r, left = Math.round(T.kcal - t.kcal);
  const meals = S.log.filter((e) => e.day === C.today());
  const open = S.list.filter((x) => !x.got), way = Sm.bestWay(open), run = nextRun(), bud = Sm.weekBudget(), low = Sm.dueSoon(3);
  const plan = S.plan && S.plan.week ? S.plan.week : null, todayId = DOW[new Date().getDay()];
  const R = (id) => C.RECIPES.find((x) => x.id === id);
  const item = (it) => { const p = C.productById(it.id); return (p ? (p.brand ? p.brand + " " : "") + p.name : it.name || it.id) + (it.qty > 1 ? " ×" + it.qty : ""); };
  const bars = [["Protein", t.protein, T.protein, "#9BE04A"], ["Carbs", t.carbs, T.carbs, "#F3B23C"], ["Fat", t.fat, T.fat, "#E08A5E"]];
  main.innerHTML = `
  <div class="hello"><div><h1>Hi, ${esc(String(name).split(" ")[0])}</h1><p>Your Smart Cart, as of ${esc(ago(at))}. It updates by itself when you use the app.</p></div><button class="btn ghost" id="out">Log out</button></div>
  <div class="grid">
    <section class="card two"><h2>Today <em>${C.streak() > 1 ? C.streak() + "-day streak" : ""}</em></h2>
      <div class="ring"><svg viewBox="0 0 128 128"><circle class="r0" cx="64" cy="64" r="${r}"/><circle class="r1" cx="64" cy="64" r="${r}" stroke-dasharray="${(circ * f).toFixed(1)} ${circ.toFixed(1)}"/></svg>
        <div class="num"><b>${Math.abs(left).toLocaleString()}</b><span>${left < 0 ? "calories over" : "calories left"} of ${T.kcal.toLocaleString()}</span></div>
        <div class="mac">${bars.map(([l, v, g, c]) => `<div><p><span>${l}</span><b>${Math.round(v)}${g ? " / " + g : ""} g</b></p><div class="bar2"><i style="width:${g ? Math.min(100, v / g * 100) : 0}%;background:${c}"></i></div></div>`).join("")}</div></div>
      <div class="rows" style="margin-top:14px">${meals.length ? meals.map((e) => `<div class="row"><span class="l"><span>${esc(e.name)}</span></span><em>${esc(e.meal || "")} · ${Math.round(e.kcal)} cal · ${Math.round(e.protein || 0)} g protein</em></div>`).join("") : `<p class="empty">Nothing logged yet today.</p>`}</div></section>
    <section class="card third"><h2>Next grocery run</h2>
      ${run ? `<div class="big">${esc(run.toLocaleDateString(undefined, { weekday: "long" }))}</div><div class="sub">${esc(run.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }))}</div>` : `<p class="empty">No shopping day set in the app.</p>`}
      ${way && way.single ? `<div style="margin-top:14px"><div class="sub">${way.split ? "Cheapest: split between" : "Cheapest in one trip"}</div><div class="big" style="font-size:22px">${esc(way.split ? way.split.stores.map((s) => (C.storeById(s) || {}).name).join(" + ") : (C.storeById(way.single.id) || {}).name || "")}</div><div class="sub">${C.money(way.split ? way.split.total : way.single.total)}${way.split ? " · saves " + C.money(way.split.save) : ""}${way.unpriced ? " · " + way.unpriced + " not priced" : ""}</div></div>` : ""}
      ${bud.budget ? `<div style="margin-top:14px"><div class="sub">This week's budget</div><div class="big" style="font-size:22px">${C.money(Math.abs(bud.left))} ${bud.left < 0 ? "over" : "left"}</div><div class="sub">${C.money(bud.spent)} spent of ${C.money(bud.budget)}</div></div>` : ""}</section>
    <section class="card half"><h2>Shopping list <em>${open.length} to get</em></h2>
      <div class="rows">${S.list.length ? S.list.slice(0, 40).map((it) => `<div class="row${it.got ? " got" : ""}"><span class="l"><i class="chk"></i><span>${esc(item(it))}</span></span>${it.auto ? `<em>${it.auto === "restock" ? "running low" : it.auto === "plan" ? "from your plan" : "price drop"}</em>` : ""}</div>`).join("") : `<p class="empty">Your list is empty.</p>`}</div>
      ${low.length ? `<p class="sub" style="margin-top:10px">Running low soon: ${esc(low.slice(0, 4).map((x) => x.name).join(", "))}</p>` : ""}</section>
    <section class="card half"><h2>Recent grocery runs</h2>
      <div class="rows">${S.spent.length ? S.spent.slice(-6).reverse().map((t) => `<div class="row"><span class="l"><span>${esc((C.storeById(t.store) || {}).name || t.store || "Store")}</span></span><em>${esc(C.fmtDate(t.day))} · ${C.money(t.total || 0)}</em></div>`).join("") : `<p class="empty">No grocery runs logged yet.</p>`}</div></section>
    <section class="card"><h2>This week's meals</h2>
      ${plan ? `<div class="week">${C.DAYS.map(([id, l]) => { const d = plan.find((x) => x.day === id); return `<div class="day${id === todayId ? " today" : ""}"><b>${l}</b>${d ? MEALS.filter((m) => d.meals && d.meals[m]).map((m) => { const rc = R(d.meals[m]); return rc ? `<p>${esc(rc.name)}<br><small>${m}</small></p>` : ""; }).join("") : `<small>—</small>`}</div>`; }).join("")}</div>` : `<p class="empty">No meal plan yet. Make one in the app (Cook → This week).</p>`}</section>
  </div>
  <p class="note">Read-only. To change anything, use the Smart Cart app.</p>`;
  $("#out").onclick = signOut;
}
load();
