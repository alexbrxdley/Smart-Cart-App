// Reminders on screen: the "your week" card on Today, the inbox, and the settings sheet.
import { isNative, nativePermission } from "./native.js";
import { S, save, $, $$, esc, sheet, toast, DAYS } from "./core.js";
import { icon } from "./icons.js";
import { KINDS, settings, buildSchedule, scheduleAdvice, sync, permission, enablePush, downloadCalendar, shopPlan, cookAt, prepDay } from "./notify.js";

const IC = { shop: "shopping-cart", prep: "chef-hat", cook: "timer", thaw: "refrigerator", expiry: "leaf", coupons: "tag", weigh: "scale", log: "utensils", restock: "refresh-cw", deals: "trending-down", budget: "wallet", protein: "dumbbell", streak: "flame" };
const when = (t) => { const d = new Date(t), now = new Date(), tm = d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }), days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 864e5);
  return days === 0 ? "Today " + tm : days === 1 ? "Tomorrow " + tm : d.toLocaleDateString(undefined, { weekday: "short" }) + " " + tm; };

// ---------------------------------------------------------------- Today: your week at a glance
export function weekCard() {
  const n = settings(), ev = buildSchedule().filter((e) => ["shop", "prep", "cook", "thaw", "expiry"].includes(e.kind)).slice(0, 5), adv = scheduleAdvice();
  return `<section class="card week"><div class="card-h"><b>${icon("calendar", 18)} Your week</b><button class="link" id="rset">${n.on ? "Reminders on" : "Set up reminders"}</button></div>
    ${ev.length ? `<div class="tl">${ev.map((e) => `<div class="tl-r k-${e.kind}"><span class="tl-i">${icon(IC[e.kind], 16)}</span><span class="grow"><b>${esc(e.title)}</b><em>${esc(e.body)}</em></span><small>${when(e.at)}</small></div>`).join("")}</div>`
      : `<p class="small muted">Tell us when you can cook and shop, and your week of reminders shows up here.</p>`}
    ${adv.map((a) => `<p class="coach">${icon("lightbulb", 16)}<span>${esc(a)}</span></p>`).join("")}
    ${n.on ? "" : `<button class="btn" id="ron">${icon("heart-pulse", 18)} Turn on reminders</button>`}</section>`;
}
export function bindWeek(el, after) {
  const s = $("#rset", el); if (s) s.onclick = () => remindersSheet(after);
  const o = $("#ron", el); if (o) o.onclick = async () => { const p = await permission(); settings().on = true; save(); await sync(); toast(p === "granted" ? "Reminders on" : "Reminders on in the app. Allow notifications to get them on your lock screen."); after && after(); };
}

// ---------------------------------------------------------------- the inbox (bell on Today)
export const unread = () => (S.inbox || []).filter((x) => !x.read && x.at <= Date.now()).length;
export function inboxSheet(after, nav) {
  const items = (S.inbox || []).filter((x) => x.at <= Date.now()).slice().reverse(), next = buildSchedule().slice(0, 6);
  sheet(`<h2>Reminders</h2>
    <h3>Coming up</h3>${next.length ? next.map((e) => `<div class="tl-r k-${e.kind}"><span class="tl-i">${icon(IC[e.kind], 16)}</span><span class="grow"><b>${esc(e.title)}</b><em>${esc(e.body)}</em></span><small>${when(e.at)}</small></div>`).join("") : `<p class="small muted">Nothing scheduled. Turn reminders on and set when you cook and shop.</p>`}
    <h3>Earlier</h3>${items.length ? items.map((x) => `<button class="tl-r inb${x.read ? "" : " new"}" data-u="${esc(x.ids && x.ids.length ? "shop?add=" + x.ids.join(",") : x.url || "today")}"><span class="tl-i">${icon(IC[(x.id || "").split(":")[0]] || "info", 16)}</span><span class="grow"><b>${esc(x.title)}</b><em>${esc(x.body)}</em>${x.ids && x.ids.length ? `<i class="pill auto">${icon("plus", 11)} Tap to add to your list</i>` : ""}</span><small>${when(x.at)}</small></button>`).join("") : `<p class="small muted">No reminders yet.</p>`}
    <button class="btn ghost" id="rs">${icon("settings", 18)} Reminder settings</button>`, (sh, close) => {
    (S.inbox || []).forEach((x) => { if (x.at <= Date.now()) x.read = true; }); save();
    $$("[data-u]", sh).forEach((b) => b.onclick = () => { close(); const u = b.dataset.u; if (u.includes("?")) { location.hash = u; } else nav && nav(u); });
    $("#rs", sh).onclick = () => { close(); remindersSheet(after); };
  });
}

// ---------------------------------------------------------------- settings
export async function remindersSheet(after) {
  const nat = isNative(), n = settings(), sp = shopPlan(), perm = nat ? await nativePermission(false) : "Notification" in window ? Notification.permission : "unsupported";
  sheet(`<h2>Reminders</h2><p class="small muted">Smart Cart works out your week from when you shop and cook, your meal plan, your kitchen and your coupons, then tells you ahead of time.</p>
    <label class="switch-row"><span><b>Reminders</b><em>${perm === "granted" ? "Notifications allowed" : perm === "denied" ? nat ? "Turn notifications on for Smart Cart in your phone's settings" : "Blocked in your browser settings: you'll see them in the app" : perm === "unsupported" ? "This browser can't show notifications: use the calendar below" : "We'll ask to show notifications"}</em></span><input type="checkbox" class="sw" id="on" ${n.on ? "checked" : ""}></label>
    <h3>What to remind me about</h3>${KINDS.map(([k, l, d]) => `<label class="switch-row"><span><b>${icon(IC[k], 15)} ${l}</b><em>${d}</em></span><input type="checkbox" class="sw" data-k="${k}" ${n.kinds[k] ? "checked" : ""}></label>`).join("")}
    <h3>Timing</h3>
    <div class="grid2"><label>Shop reminder<select id="ls">${[30, 60, 90, 120, 180].map((m) => `<option value="${m}"${n.leadShop === m ? " selected" : ""}>${m < 60 ? m + " min" : m / 60 + " h"} before</option>`).join("")}</select></label>
      <label>Cooking reminder<select id="lc">${[15, 30, 45, 60].map((m) => `<option value="${m}"${n.leadCook === m ? " selected" : ""}>${m} min before</option>`).join("")}</select></label>
      <label>Morning heads-up<input type="time" id="mo" value="${n.morning}"></label><label>Thaw reminder<input type="time" id="th" value="${n.thawAt}"></label>
      <label>Weigh-in day<select id="wd">${DAYS.map(([d, l]) => `<option value="${d}"${n.weighDay === d ? " selected" : ""}>${l}</option>`).join("")}</select></label><label>Weigh-in time<input type="time" id="wt" value="${n.weighAt}"></label>
      <label>Quiet from<input type="time" id="q0" value="${n.quiet[0]}"></label><label>Quiet until<input type="time" id="q1" value="${n.quiet[1]}"></label></div>
    <h3>Your schedule</h3><p class="small">Shopping: ${sp.days.length ? sp.days.map((d) => DAYS.find((x) => x[0] === d)[1]).join(", ") + " around " + sp.at : "not set"} · ${S.answers.mealPrep ? `Meal prep: ${DAYS.find((x) => x[0] === prepDay())[1]} at ${cookAt(prepDay())}` : "Cooking: " + DAYS.filter(([d]) => S.answers.days[d]).map(([d, l]) => `${l} ${cookAt(d)}`).join(", ")}</p>
    <p class="small muted">Change these in Account → When can you cook and shop?</p>
    ${nat ? `<p class="small muted">Your phone delivers these at the exact minute, even when Smart Cart is closed.</p>` : `<h3>Get them when the app is closed</h3>
    <button class="btn ghost" id="cal">${icon("calendar", 18)} Add my shop & cook times to my calendar</button>
    <p class="small muted">Works on every phone: your calendar app alerts you before each grocery run and cooking time, every week.</p>
    <button class="btn ghost" id="push">${icon("server", 18)} ${n.push ? "Push reminders are on" : "Turn on push reminders"}</button>
    <p class="small muted">Push reminders arrive even when Smart Cart is closed. On iPhone they need Smart Cart added to your Home Screen (Share → Add to Home Screen) until the App Store app is out.</p>`}`, (sh) => {
    const done = async () => { save(); await sync(); after && after(); };
    $("#on", sh).onchange = async (e) => { n.on = e.target.checked; if (n.on) await permission(); done(); };
    $$("[data-k]", sh).forEach((c) => c.onchange = () => { n.kinds[c.dataset.k] = c.checked; done(); });
    const num = { ls: "leadShop", lc: "leadCook" }, str = { mo: "morning", th: "thawAt", wd: "weighDay", wt: "weighAt" };
    for (const id in num) $("#" + id, sh).onchange = (e) => { n[num[id]] = +e.target.value; done(); };
    for (const id in str) $("#" + id, sh).onchange = (e) => { n[str[id]] = e.target.value; done(); };
    $("#q0", sh).onchange = (e) => { n.quiet[0] = e.target.value; done(); }; $("#q1", sh).onchange = (e) => { n.quiet[1] = e.target.value; done(); };
    if (!nat) $("#cal", sh).onclick = () => { downloadCalendar(); toast("Open the file to add it to your calendar"); };
    if (!nat) $("#push", sh).onclick = async () => { const r = await enablePush(); toast(r === "ok" ? "Push reminders on" : r); if (r === "ok") $("#push", sh).innerHTML = icon("server", 18) + " Push reminders are on"; };
  });
}
