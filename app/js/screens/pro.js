// Smart Cart Pro: the paywall, the account sheet (create / sign in / reset), and the invite code.
import { S, save, $, $$, esc, toast, sheet } from "../core.js";
import { icon } from "../icons.js";
import { pwField, bindPw, strength } from "../auth.js";
import { isNative } from "../native.js";

const PERKS = [["sparkles", "Unlimited AI meal photos", "Snap every meal; free accounts get a few a day"], ["refrigerator", "Unlimited AI fridge scans", "The AI reads your whole fridge, every shelf"], ["chef-hat", "AI recipes from what you have", "New ideas that fit your goal and your restrictions"],
  ["users", "Family plans", "Shop and plan for everyone at home"], ["cloud", "Backup on every phone", "Everything follows you to a new phone"], ["heart-pulse", "Every body test and trend", "HRV, VO₂max, recovery and more, tracked over time"]];
const WHY = { ai: "You've used today's free AI scans.", family: "Families are part of Smart Cart Pro.", recipe: "AI recipes are part of Smart Cart Pro." };
export function paywall(why, after) {
  // in the App Store / Google Play app nothing is sold: it says when today's scans come back
  if (isNative()) return void sheet(`<div class="pw-top">${icon("sparkles", 34)}<h2>That's today's scans</h2><p class="small">You've used today's AI scans. They start again tomorrow. Barcodes, receipts, search and everything else keep working.</p></div><button class="btn" data-close>OK</button>`);
  const C = () => import("../cloud.js");
  sheet(`<div class="pw-top">${icon("crown", 34)}<h2>Smart Cart Pro</h2>${why && WHY[why] ? `<p class="small">${esc(WHY[why])}</p>` : ""}</div>
    <div class="perks">${PERKS.map(([ic, t, d]) => `<div class="perk"><span>${icon(ic, 20)}</span><div><b>${t}</b><em>${d}</em></div></div>`).join("")}</div>
    <div class="plans"><button class="plan on" data-p="yearly"><b>Yearly</b><span>Best value</span></button><button class="plan" data-p="monthly"><b>Monthly</b><span>Cancel anytime</span></button></div>
    <button class="btn big" id="pgo">${icon("crown", 18)} Continue</button>
    <p class="tiny muted center">Prices are shown at checkout (secure, by Stripe). Cancel anytime in Account → Manage subscription. Invite friends: you both get 14 days of Pro free.</p>
    <button class="btn ghost" data-close>Not now</button>`, (sh, close) => {
    let plan = "yearly"; $$(".plan", sh).forEach((b) => b.onclick = () => { plan = b.dataset.p; $$(".plan", sh).forEach((x) => x.classList.toggle("on", x === b)); });
    $("#pgo", sh).onclick = async () => { const M = await C(); if (!M.signedIn()) { close(); return accountSheet(() => paywall(why, after), "Create a free account first, so Pro follows you to any phone."); }
      $("#pgo", sh).textContent = "Opening checkout…"; try { await M.proCheckout(plan); } catch (e) { $("#pgo", sh).textContent = "Continue"; toast(e.message); } };
  });
}
// create an account, sign in, or reset a password
export function accountSheet(after, note) {
  sheet(`<div id="as"></div>`, async (sh, close) => {
    const M = await import("../cloud.js"); let mode = "up";
    const draw = () => {
      $("#as", sh).innerHTML = `<h3>${mode === "up" ? "Create your Smart Cart account" : mode === "in" ? "Sign in" : "Reset your password"}</h3>${note ? `<p class="small">${esc(note)}</p>` : ""}
        ${mode === "up" ? `<p class="small muted">Backs up everything and works on any phone.${isNative() ? "" : " You start with 7 days of Pro free."}</p>` : ""}
        <input class="search" id="ae" type="email" autocomplete="email" placeholder="Email" value="${esc((S.account && S.account.email) || "")}">
        ${mode === "reset" ? `<button class="btn ghost" id="arc">Email me a code</button><input class="search" id="acode" inputmode="numeric" placeholder="6-digit code">` : ""}
        ${pwField("ap", mode === "reset" ? "New password" : "Password", { meter: mode !== "in", auto: mode === "in" ? "current-password" : "new-password" })}
        ${mode === "up" ? `<input class="search" id="aref" placeholder="Friend's invite code (optional)" maxlength="6" autocapitalize="characters">` : ""}
        <button class="btn big" id="ago">${mode === "up" ? "Create account" : mode === "in" ? "Sign in" : "Set new password"}</button>
        <div class="row gap center-row">${mode !== "up" ? `<button class="link" data-m="up">Create an account</button>` : ""}${mode !== "in" ? `<button class="link" data-m="in">I have an account</button>` : ""}${mode === "in" ? `<button class="link" data-m="reset">Forgot password?</button>` : ""}</div>
        <p class="tiny muted">By continuing you agree to the <a href="https://smart-cart-app.com/terms.html" target="_blank">Terms</a> and <a href="https://smart-cart-app.com/privacy.html" target="_blank">Privacy Policy</a>.</p>`;
      bindPw(sh, "ap", { meter: mode !== "in", email: () => $("#ae", sh).value });
      $$("[data-m]", sh).forEach((b) => b.onclick = () => { mode = b.dataset.m; draw(); });
      const rc = $("#arc", sh); if (rc) rc.onclick = async () => { try { await M.resetStart($("#ae", sh).value); toast("If there's an account, a code is on its way"); } catch (e) { toast(e.message); } };
      $("#ago", sh).onclick = async () => { const e = $("#ae", sh).value.trim(), pw = $("#ap", sh).value, btn = $("#ago", sh);
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return toast("Enter your email");
        if (mode !== "in") { const st = strength(pw, e); if (!st.ok) return toast("Make it stronger: " + st.tips.join(", ")); }
        btn.disabled = true; btn.textContent = "One moment…";
        try { if (mode === "up") await M.signUp(e, pw, (S.account && S.account.name) || "", ($("#aref", sh).value || "").trim()); else if (mode === "in") await M.signIn(e, pw); else await M.resetFinish(e, $("#acode", sh).value, pw);
          toast(mode === "up" ? (isNative() ? "Account created" : "Account created. You have 7 days of Pro") : "Signed in. Everything is synced"); close(); after && after(); }
        catch (err) { btn.disabled = false; btn.textContent = mode === "up" ? "Create account" : mode === "in" ? "Sign in" : "Set new password"; toast(err.message); } };
    };
    draw();
  });
}
// the account card in Account: backup status, Pro, invite code
export async function cloudCard(el, redraw) {
  const M = await import("../cloud.js"); if (M.signedIn()) await M.refreshMe(); else if (S.cloudPending) await M.finishPending(); const me = S.cloud && S.cloud.me;
  const hl = !me ? await M.health() : null;
  // the server is up but its account storage isn't switched on yet (data server → Bindings → CC_KV)
  if (!me && hl && hl.accounts === false) { el.innerHTML = `<div class="card-h"><b>${icon("cloud", 18)} Account & backup</b><span class="small muted">coming soon</span></div><p class="small">Accounts aren't switched on on Smart Cart's server yet, so for now everything stays on this phone${S.cloudPending ? `. Your account (${esc(S.cloudPending.email)}) is saved here and is made on the server by itself as soon as accounts are on` : ""}.</p>`; return; }
  if (!me && S.cloudPending) { el.innerHTML = `<div class="card-h"><b>${icon("cloud", 18)} ${esc(S.cloudPending.email)}</b><span class="small muted">waiting</span></div><p class="small">Your account is saved on this phone and is set up on the server as soon as Smart Cart can be reached.</p><button class="btn ghost" id="cretry">Try again now</button>`;
    $("#cretry", el).onclick = async () => { await M.finishPending(); if (!(S.cloud && S.cloud.me)) toast("Still can't reach Smart Cart. It tries again by itself"); redraw(); }; return; }
  el.innerHTML = !S.server ? `<div class="card-h"><b>${icon("cloud", 18)} Account & backup</b><span class="small muted">offline</span></div><p class="small">Smart Cart can't be reached right now. Check your connection and try again in a moment.</p>`
    : !me ? `<div class="card-h"><b>${icon("cloud", 18)} Account & backup</b><span class="small bad">not backed up</span></div><p class="small">Right now everything lives only on this phone. Create a free account to back it up, use it on any phone${isNative() ? "" : ", and try Pro"} free for 7 days.</p>
      <div class="row gap"><button class="btn" id="cup">Create account</button><button class="btn ghost" id="cin">Sign in</button></div>`
    : `<div class="card-h"><b>${icon("cloud", 18)} ${esc(me.email)}</b><span class="small ${S.cloud.ok === false ? "bad" : "good"}">${S.cloud.ok === false ? "backup failed" : "backed up"}</span></div>
      ${isNative() ? "" : `<div class="prorow ${me.pro.active ? "on" : ""}">${icon("crown", 20)}<div><b>${me.pro.active ? "Smart Cart Pro" : "Free plan"}</b><em>${me.pro.active ? (me.pro.sub === "active" || me.pro.sub === "trialing" ? "Subscription active" : me.pro.until ? "Free Pro until " + new Date(me.pro.until).toLocaleDateString() : "") : "A few AI scans a day"}</em></div>
        ${me.pro.sub ? `<button class="btn ghost sm" id="cman">Manage</button>` : `<button class="btn sm" id="cpro">${me.pro.active ? "Keep Pro" : "Get Pro"}</button>`}</div>
      <div class="refbox"><div><b>Invite friends, get Pro</b><em>You both get 14 days free. ${me.refCount ? me.refCount + " joined so far." : ""}</em></div><span class="refcode">${esc(me.ref)}</span><button class="btn ghost sm" id="cshare">${icon("share-2", 14)} Share</button></div>`}
      <div class="row gap"><button class="link small" id="cnow">Back up now</button><button class="link small" id="cout">Sign out of backup</button><button class="link small bad" id="cdel">Delete account</button></div>`;
  const on = (id, f) => { const b = $("#" + id, el); if (b) b.onclick = f; };
  on("cup", () => accountSheet(redraw)); on("cin", () => { accountSheet(redraw); setTimeout(() => { const b = document.querySelector('[data-m="in"]'); if (b) b.click(); }, 60); });
  on("cpro", () => paywall("", redraw)); on("cman", async () => { try { await M.proPortal(); } catch (e) { toast(e.message); } });
  on("cnow", async () => { await M.push(true); toast(S.cloud.ok ? "Backed up" : "Backup failed: check your connection"); redraw(); });
  on("cout", async () => { await M.signOutCloud(); toast("Signed out. Your data stays on this phone"); redraw(); });
  on("cdel", async () => { if (!confirm("Delete your Smart Cart account and its backup? This can't be undone. (The data on this phone stays.)")) return; try { await M.deleteCloud(); toast("Account deleted"); } catch (e) { toast(e.message); } redraw(); });
  on("cshare", async () => { const t = `I'm using Smart Cart to plan meals, track macros and find grocery deals. Use my code ${me.ref} and we both get 14 days of Pro: ${isNative() ? "https://smart-cart-app.com/app/" : location.origin + location.pathname}`;
    try { if (navigator.share) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); toast("Invite copied"); } } catch (e) {} });
}
