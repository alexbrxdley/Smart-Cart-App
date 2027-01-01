// The app shell: welcome and setup for new people, then five tabs.
import { S, $, $$, save } from "./core.js";
import { icon } from "./icons.js";
import "./roll.js";
import { welcome } from "./onboarding.js";
import { today } from "./screens/today.js";
import { cook } from "./screens/cook.js";
import { scan, stopScan } from "./screens/scan.js";
import { shop } from "./screens/shop.js";
import { progress } from "./screens/progress.js";
import { account } from "./screens/account.js";

const root = $("#app");
const SCREENS = { today, cook, scan, shop, progress, account };
const TABS = [["today", "Today", "house"], ["cook", "Cook", "chef-hat"], ["scan", "Scan", "scan-barcode"], ["shop", "Shop", "shopping-cart"], ["progress", "Progress", "chart-column"]];

function shell() {
  root.innerHTML = `<main id="view" class="view"></main><nav class="tabs">${TABS.map(([id, l, ic]) => id === "scan"
    ? `<button data-t="scan" class="tab scan" aria-label="Scan"><span>${icon(ic, 26)}</span></button>`
    : `<button data-t="${id}" class="tab">${icon(ic, 22)}<span>${l}</span></button>`).join("")}</nav>`;
  $$(".tab", root).forEach((b) => b.onclick = () => go(b.dataset.t));
}
export function go(t, sub) {
  if (t === "home") t = "today"; if (t === "plan") t = "cook"; if (t === "health") t = "progress"; if (!(t in SCREENS)) t = "today";
  if (!$("#view")) shell();
  stopScan(); document.body.classList.remove("searching");
  const v = $("#view"); v.className = "view v-" + t; SCREENS[t](v, go, sub, root); v.scrollTop = 0; window.scrollTo(0, 0);
  $$(".tab", root).forEach((b) => b.classList.toggle("on", b.dataset.t === t || (t === "account" && b.dataset.t === "today")));
  history.replaceState(null, "", "#" + t);
}

// deep links (Home Screen shortcuts, widgets, notification buttons): #shop?add=milk,eggs · #today?add · #scan?meal · #shop?list
function openLink(hash = location.hash.slice(1)) {
  const [t, q = ""] = hash.split("?"), p = new URLSearchParams(q);
  if (p.get("add") && t === "shop") { import("./smart.js").then((Sm) => { const n = Sm.addToList(p.get("add").split(",").filter(Boolean), "restock"); go("shop", "list"); if (n) import("./core.js").then((C) => C.toast(`Added ${n} to your list`)); }); return; }
  if (t === "scan" && q === "meal") { go("today"); import("./screens/meal.js").then((M) => M.mealSnap(() => go("today"))); return; }
  go(t in SCREENS ? t : "today", q && !q.includes("=") ? q : undefined);
}
window.addEventListener("hashchange", () => { if (S.account && !S.signedOut && location.hash.includes("?")) openLink(); });

import { signIn } from "./onboarding.js";
const done = () => { root.innerHTML = ""; go("today"); };
// signed in to your Smart Cart account but this phone's copy lost its local account details (an older version, a
// restore): rebuild them from the account, so you're never asked to make an account again
if (!S.account && S.cloud && S.cloud.token && S.answers) { const me = S.cloud.me || {}; S.account = { name: me.name || (S.answers.members && S.answers.members[0] && S.answers.members[0].name) || "", email: me.email || "", created: Date.now() }; S.signedOut = false; save(); }
if (S.account && !S.signedOut) { openLink();
  import("./smart.js").then((Sm) => Sm.onOpen()).catch(() => {});
  import("./native.js").then((Nt) => Nt.listenLinks(() => import("./notify.js").then((N) => N.sync()).catch(() => {})));
  import("./widgets.js").then((W) => { W.refreshSoon(); window.addEventListener("cc-saved", W.refreshSoon); }).catch(() => {});
  // a family member may have added to the list or picked something up since last time
  if (S.server) import("./ai.js").then((A) => A.checkAI()).catch(() => {});
  import("./cloud.js").then((C) => { C.startSync(); if (/pro=1/.test(location.hash)) { C.refreshMe().then(() => C.toast(C.isPro() ? "Welcome to Smart Cart Pro" : "Payment received. Pro turns on in a moment")); } });
  if (S.family && S.server) import("./family.js").then((F) => F.syncFamily()).catch(() => {}); }
else if (S.account) signIn(root, done);          // signed out: the password is needed to get back in
else welcome(root, done);

// reminders: arm today's timers, hand the schedule to the service worker, and show any that arrive while the app is open
import("./notify.js").then((N) => { const go2 = () => N.sync().catch(() => {}); if ("serviceWorker" in navigator) navigator.serviceWorker.ready.then(go2); setTimeout(go2, 1500); setInterval(go2, 30 * 60e3);
  window.addEventListener("cc-notify", (e) => { const t = document.createElement("div"); t.className = "toast note"; t.textContent = e.detail.title; import("./core.js").then((C) => C.pushToast(t, 4000)); }); });
if (!window.Capacitor && "serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) navigator.serviceWorker.register("sw.js").then(async (reg) => {
  try { if ("periodicSync" in reg) await reg.periodicSync.register("cc-reminders", { minInterval: 3 * 3600e3 }); } catch (e) {} }).catch(() => {});

// Apple Watch: what it ticked and tracked, and what it shows (only in the iPhone app with the watch app: js/watch.js)
import("./watch.js").then((W) => W.start(() => { const t = location.hash.slice(1).split("?")[0] || "today"; if (!S.account || S.signedOut || document.querySelector(".sheet") || !["today", "shop", "progress"].includes(t)) return; const y = scrollY; go(t); scrollTo(0, y); })).catch(() => {});

// offline: say so, and keep working from what's saved on the phone
const net = () => document.body.classList.toggle("offline", !navigator.onLine);
window.addEventListener("online", net); window.addEventListener("offline", net); net();

// the look from your backup (a new phone, or after signing in): put on once, then kept on this phone
if (document.documentElement.classList.contains("t-spatial")) import("./scene.js").then((Sc) => Sc.start());   // (the Spatial look's 3D logo)
try { if (S.look && !localStorage.getItem("sc.look")) import("./screens/account.js").then((A) => A.setLook(S.look)); } catch (e) {}
