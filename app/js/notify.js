// The assistant: works out your week (when to shop, when to prep, what to cook, what to thaw, what to use up) from your
// schedule, plan, list, kitchen and coupons, then reminds you ahead of time.
// Delivery, best first: (1) push from your data server, so reminders arrive even when the app is closed; (2) the app's
// service worker while the app is open or recently used; (3) your phone's calendar (.ics with alarms), which always works.
import { S, save, DAYS, RECIPES, recipeInfo, planList, productById, listTotal, myStores, storeById, money, expiringSoon, daysLeft, haveIds, today, api, dayTotals, myTargets, streak, CATALOG } from "./core.js";
import * as Sm from "./smart.js";
import { isNative, scheduleNative, nativePermission } from "./native.js";

export const KINDS = [["shop", "Grocery runs", "A heads-up before each shopping window, with your list and the best store"], ["prep", "Meal prep & cooking days", "The morning of: what you're cooking tonight and how long it takes"],
  ["cook", "Time to start cooking", "A nudge before your cooking time, with anything you're missing"], ["thaw", "Thaw reminders", "The night before, when tomorrow's recipe needs meat or fish"],
  ["expiry", "Use it before it goes bad", "When food in your kitchen is about to expire, with a recipe that uses it"], ["coupons", "Coupons about to expire", "The day before a clipped coupon runs out"],
  ["weigh", "Weekly weigh-in", "One morning a week"], ["log", "Log your food", "An evening reminder to log the day"],
  ["restock", "Running low", "The day before you'd run out of something you buy regularly, with Add to list"], ["deals", "Price drops & sales", "When something on your list or that you buy often gets cheaper at your stores"],
  ["budget", "Budget check", "Before a grocery run, if your list would put you over this week's budget"], ["protein", "Protein left", "An early-evening nudge when you're well short of today's protein, with a quick idea"],
  ["streak", "Keep your streak", "Late evening, if you're on a logging streak and haven't logged today"]];
export function settings() {
  const kinds = Object.fromEntries(KINDS.map(([k]) => [k, !["log", "streak"].includes(k)]));
  S.notify = Object.assign({ on: false, leadShop: 90, leadCook: 30, morning: "08:00", thawAt: "20:00", logAt: "20:30", proteinAt: "18:30", weighDay: "mon", weighAt: "07:30", quiet: ["22:00", "07:00"] }, S.notify || {});
  S.notify.kinds = Object.assign(kinds, S.notify.kinds || {});   // new kinds added in later versions start with their default
  S.inbox = S.inbox || []; return S.notify;
}
const DOW = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"], LABEL = Object.fromEntries(DAYS);
export const cookAt = (d) => (S.answers.cookAt && S.answers.cookAt[d]) || (["sat", "sun"].includes(d) ? "16:00" : "18:00");
export function shopPlan() { const s = Object.assign({ days: [], at: "10:00" }, S.answers.shop || {}); S.answers.shop = s; return s; }
export function prepDay() { const a = S.answers; if (a.prepDay) return a.prepDay; let best = "sun", m = -1; for (const [d] of DAYS) if ((a.days[d] || 0) > m) { m = a.days[d] || 0; best = d; } return best; }
const at = (date, hhmm) => { const [h, m] = hhmm.split(":").map(Number); const d = new Date(date); d.setHours(h, m, 0, 0); return d; };
const hm = (d) => d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
const minus = (d, min) => new Date(d.getTime() - min * 60000);
function quiet(d) { const n = settings(), [qs, qe] = n.quiet, t = d.getHours() * 60 + d.getMinutes(), s = +qs.slice(0, 2) * 60 + +qs.slice(3), e = +qe.slice(0, 2) * 60 + +qe.slice(3);
  const inQ = s > e ? (t >= s || t < e) : (t >= s && t < e); if (!inQ) return d; const out = new Date(d); if (t >= s && s > e) { out.setDate(out.getDate() + 1); } out.setHours(Math.floor(e / 60), e % 60, 0, 0); return out; }
const R = (id) => RECIPES.find((r) => r.id === id);

// ---------------------------------------------------------------- the week, worked out
export function buildSchedule(from = new Date(), days = 8) {
  const n = settings(), a = S.answers, out = [], plan = S.plan, sp = shopPlan(), prep = prepDay();
  const add = (kind, when, title, body, url = "today", key = "", ids) => { if (!n.kinds[kind]) return; const w = quiet(when); if (w <= from) return; out.push(Object.assign({ id: kind + ":" + (key || w.toISOString().slice(0, 16)), kind, at: w.getTime(), title, body, url }, ids ? { ids } : {})); };
  const fc = Sm.auto().restock ? Sm.restockForecast(0).filter((x) => !x.onList && x.sure !== "low") : [], drops = Sm.auto().watch ? Sm.priceWatch() : [], bud = Sm.weekBudget();
  for (let k = 0; k < days; k++) {
    const day = new Date(from); day.setDate(day.getDate() + k); day.setHours(12, 0, 0, 0); const d = DOW[day.getDay()], dayId = day.toISOString().slice(0, 10);
    const pd = plan && plan.week.find((x) => x.day === d), mins = a.days[d] || 0;
    // cooking: one batch on prep day, or dinner on each cooking day
    const cooking = a.mealPrep ? (d === prep ? plan && plan.week.flatMap((x) => Object.values(x.meals)).filter((id, i, arr) => id && arr.indexOf(id) === i).map(R).filter((r) => r && r.tools.length && r.min >= 15 && (r.tags.includes("mealprep") || r.serves >= 4)).slice(0, 4) : [])
      : (mins && pd ? ["dinner", "lunch"].map((m) => pd.meals[m]).filter(Boolean).slice(0, 1).map(R).filter(Boolean) : []);
    if (cooking.length) {
      const start = at(day, cookAt(d)), total = cooking.reduce((t, r) => t + r.min, 0), names = cooking.map((r) => r.name), have = haveIds();
      const missing = [...new Set(cooking.flatMap((r) => r.ing.filter(([id]) => !have.includes(id)).map(([id]) => (productById(id) || {}).name)))].filter(Boolean);
      add("prep", at(day, n.morning), a.mealPrep ? `Meal prep tonight at ${hm(start)}` : `Tonight: ${names[0]}`,
        a.mealPrep ? `${names.length} recipe${names.length > 1 ? "s" : ""}, about ${Math.round(total / 15) * 15 || 60} min: ${names.join(", ")}. Clear some fridge space for the containers.` : `${cooking[0].min} min, starting around ${hm(start)}. ${Math.round(recipeInfo(cooking[0]).per.protein)} g protein a serving.`, "cook", "prep" + dayId);
      add("cook", minus(start, n.leadCook), `Start cooking in ${n.leadCook} min`, `${names.join(", ")}.${missing.length ? ` Still need: ${missing.slice(0, 4).join(", ")}${missing.length > 4 ? "…" : ""}.` : " You have everything."}`, "cook", "cook" + dayId);
      const meat = [...new Set(cooking.flatMap((r) => r.ing.filter(([id]) => (productById(id) || {}).cat === "Meat & Seafood").map(([id]) => productById(id).name.toLowerCase())))];
      if (meat.length) { const eve = new Date(day); eve.setDate(eve.getDate() - 1); add("thaw", at(eve, n.thawAt), `Thaw for tomorrow`, `${a.mealPrep ? "Tomorrow's prep" : names[0]} uses ${meat.slice(0, 3).join(", ")}. If it's frozen, move it to the fridge tonight.`, "cook", "thaw" + dayId); }
    }
    // shopping windows
    if (sp.days.includes(d)) {
      const go = at(day, sp.at), L = S.list.length ? S.list : planList(), cmp = myStores().map((id) => ({ id, ...listTotal(id, L) })).filter((x) => x.priced).sort((x, y) => y.priced - x.priced || x.total - y.total)[0];
      const nextCook = [1, 2, 3, 4, 5, 6].map((j) => { const x = new Date(day); x.setDate(x.getDate() + j); return DOW[x.getDay()]; }).find((dd) => a.mealPrep ? dd === prep : a.days[dd]);
      add("shop", minus(go, n.leadShop), `Grocery run at ${hm(go)}`, `${L.length} item${L.length === 1 ? "" : "s"}${cmp ? `, about ${money(cmp.total)} at ${storeById(cmp.id).name}` : ""}.${(S.coupons || []).some((c) => c.clipped) ? " Your clipped coupons are ready." : ""}${nextCook ? ` Next cooking day: ${LABEL[nextCook]}.` : ""}`, "shop", "shop" + dayId);
      const eve = new Date(day); eve.setDate(eve.getDate() - 1); if (sp.days.length < 5) add("shop", at(eve, "19:30"), `Grocery run tomorrow`, `Take 30 seconds to snap your fridge so your list only has what you need.`, "scan", "shopeve" + dayId);
    }
    // food about to go bad
    if (k <= 4) { const soon = S.inv.filter((x) => x.exp && daysLeft(x.exp) === k); if (soon.length) { const ids = soon.map((x) => x.id), r = RECIPES.find((rr) => rr.ing.some(([i]) => ids.includes(i)));
      add("expiry", at(day, n.morning), `Use ${soon.slice(0, 2).map((x) => (productById(x.id) || x).name.toLowerCase()).join(" and ")} today`, r ? `Try ${r.name} (${r.min} min).` : "Cook or freeze it before it goes bad.", "cook", "exp" + dayId); } }
    // coupons
    const cx = (S.coupons || []).filter((c) => c.clipped && c.exp && daysLeft(c.exp) === k + 1); if (cx.length) add("coupons", at(day, n.morning), `${cx.length} coupon${cx.length > 1 ? "s" : ""} expire tomorrow`, cx.map((c) => c.title || (productById(c.item) || {}).name).filter(Boolean).slice(0, 3).join(", "), "shop", "cpn" + dayId);
    // running low: the morning of the day before it runs out
    const low = fc.filter((x) => x.left - 1 === k || (k === 0 && x.left - 1 < 0)); if (low.length) add("restock", at(day, n.morning), `Running low: ${low.slice(0, 3).map((x) => x.name.toLowerCase()).join(", ")}${low.length > 3 ? "…" : ""}`,
      low.length === 1 ? `You usually buy ${low[0].name.toLowerCase()} every ${low[0].every} days. Add it to your list?` : `Based on how often you buy them. Add ${low.length === 2 ? "both" : "them"} to your list?`, "shop", "low" + dayId, low.map((x) => x.id));
    // price drops: once, today at lunchtime
    if (k === 0 && drops.length) add("deals", at(day, "12:15"), drops.length === 1 ? `${drops[0].name}: ${money(drops[0].price)} (was ${money(drops[0].was)})` : `${drops.length} price drops on things you buy`,
      drops.slice(0, 3).map((x) => `${x.name} ${money(x.price)} at ${(storeById(x.store) || {}).name || x.store}`).join(" · "), "shop", "drop" + dayId, drops.filter((x) => !x.onList).map((x) => x.id));
    // over budget: right before a shopping window
    if (sp.days.includes(d) && bud.budget && bud.after < 0) add("budget", minus(at(day, sp.at), n.leadShop + 10), `This list is ${money(-bud.after)} over your weekly budget`, `${money(bud.spent)} spent so far, list about ${money(bud.planned)}. Shop → List shows the cheapest way to buy it.`, "shop", "bud" + dayId);
    // protein: only today's, worked out from what you've actually eaten so far (re-checked every time the app syncs)
    { const T = myTargets(); if (T.protein) { if (k === 0) { const got = dayTotals().protein, need = Math.round(T.protein - got); if (need > T.protein * 0.3) { const idea = ["greekyogurt", "cottagecheese", "eggs", "tuna", "chickenbreast"].map((id) => CATALOG.find((p) => p.id === id)).find(Boolean);
          add("protein", at(day, n.proteinAt), `${need} g protein left today`, idea ? `An easy fix: ${idea.name.toLowerCase()}. Dinner with 30 g+ protein closes most of the gap.` : "Plan a dinner with 30 g+ protein to close the gap.", "today", "pro" + dayId); } } } }
    // streak: only today, only if it's at risk
    if (k === 0 && streak() >= 2 && !S.log.some((e) => e.day === today())) add("streak", at(day, "21:00"), `Keep your ${streak()}-day streak`, "Log anything you ate today, even a rough guess, to keep it going.", "today", "streak" + dayId);
    if (d === n.weighDay) add("weigh", at(day, n.weighAt), "Weigh-in morning", "Step on the scale before breakfast and log it. Your trend updates your goal date.", "progress", "weigh" + dayId);
    add("log", at(day, n.logAt), "Log today's food", "A quick log keeps your calories and protein right.", "today", "log" + dayId);
  }
  return out.sort((x, y) => x.at - y.at);
}

// advice about the schedule itself (shown on Today and in settings)
export function scheduleAdvice() {
  const a = S.answers, sp = shopPlan(), out = [], cookDays = a.mealPrep ? [prepDay()] : DAYS.map(([d]) => d).filter((d) => a.days[d]);
  if (!sp.days.length) out.push("Pick when you can grocery shop (Account → When can you cook?) and we'll remind you before each run.");
  else for (const cd of cookDays) { const i = DOW.indexOf(cd); const before = [1, 2, 3, 4, 5, 6].map((j) => DOW[(i - j + 7) % 7]); const last = before.find((x) => sp.days.includes(x)) || (sp.days.includes(cd) ? cd : null);
    if (!last) continue; const gap = (i - DOW.indexOf(last) + 7) % 7; if (gap >= 5) out.push(`${LABEL[cd]}'s cooking is ${gap} days after your ${LABEL[last]} shop. Plan fish and soft produce early in the week, or add a quick top-up.`); }
  if (a.mealPrep) out.push(`You prep on ${LABEL[prepDay()]} at ${new Date("2000-01-01T" + cookAt(prepDay())).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}. Cooked food keeps about 4 days in the fridge, so freeze the later days' portions.`);
  return out.slice(0, 3);
}

// ---------------------------------------------------------------- delivery
let timers = [];
export async function permission() { if (isNative()) return nativePermission(true); if (!("Notification" in window)) return "unsupported"; if (Notification.permission === "default") { try { await Notification.requestPermission(); } catch (e) {} } return Notification.permission; }
async function show(ev) {
  S.inbox = (S.inbox || []).filter((x) => x.id !== ev.id).concat([{ id: ev.id, at: ev.at, title: ev.title, body: ev.body, url: ev.url, ids: ev.ids, read: false }]).slice(-60); save();
  try { if (Notification.permission === "granted") { const reg = await navigator.serviceWorker.getRegistration(); if (reg) return reg.showNotification(ev.title, { body: ev.body, tag: ev.id, icon: "assets/icons/icon-192.png", badge: "assets/icons/badge-96.png", data: { url: "./#" + ev.url, ids: ev.ids || null }, actions: ev.ids && ev.ids.length ? [{ action: "add", title: "Add to list" }, { action: "open", title: "Open" }] : [] }); new Notification(ev.title, { body: ev.body, tag: ev.id }); } } catch (e) {}
  window.dispatchEvent(new CustomEvent("cc-notify", { detail: ev }));
}
// (re)arm everything: in-app timers, the service worker's copy, and the push server's times
export async function sync() {
  const n = settings(); timers.forEach(clearTimeout); timers = [];
  const sched = n.on ? buildSchedule() : []; S.schedule = sched.slice(0, 60); save();
  // in the App Store / Google Play app the phone itself delivers them at the exact minute, app open or not
  if (isNative()) { if (n.on) await scheduleNative(sched); else await scheduleNative([]); }
  else for (const ev of sched) { const ms = ev.at - Date.now(); if (ms > 0 && ms < 2 ** 31 - 1 && ms < 26 * 3600e3) timers.push(setTimeout(() => show(ev), ms)); }
  // catch up on anything that came due while the app was closed (shown once)
  const shown = new Set((S.inbox || []).map((x) => x.id)); for (const ev of (S.lastSchedule || [])) if (ev.at <= Date.now() && ev.at > Date.now() - 12 * 3600e3 && !shown.has(ev.id)) S.inbox.push({ id: ev.id, at: ev.at, title: ev.title, body: ev.body, url: ev.url, ids: ev.ids, read: false });
  S.lastSchedule = sched.slice(0, 60); save();
  try { const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (reg && reg.active) reg.active.postMessage({ type: "schedule", events: sched.slice(0, 60) }); } catch (e) {}
  if (n.on && n.push && S.server) { try { const reg = await navigator.serviceWorker.getRegistration(), sub = reg && await reg.pushManager.getSubscription();
    if (sub) await fetch(S.server.replace(/\/$/, "") + "/push/schedule", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sub: sub.toJSON(), times: sched.map((e) => e.at) }) }); } catch (e) {} }
  return sched;
}
// web push through your data server (so reminders arrive with the app closed)
export async function enablePush() {
  if (!S.server) return "Smart Cart can't be reached right now. Try again in a moment.";
  if (!("PushManager" in window)) return "This browser can't receive push. On iPhone, add Smart Cart to your Home Screen first (Share → Add to Home Screen), then open it from there.";
  if ((await permission()) !== "granted") return "Notifications are blocked for this site. Allow them in your browser settings.";
  try { const { key } = await api("/push/key"); const reg = await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(key) });
    settings().push = true; save(); await sync(); return "ok"; } catch (e) { return "Couldn't turn on push: " + (e.message || e); }
}
const b64u = (s) => { const p = "=".repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };

// ---------------------------------------------------------------- calendar (.ics): repeating shop and cook events, each with an alarm
export function calendarFile() {
  const a = S.answers, sp = shopPlan(), n = settings(), ev = [], stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const ICSD = { sun: "SU", mon: "MO", tue: "TU", wed: "WE", thu: "TH", fri: "FR", sat: "SA" };
  const next = (d, hhmm) => { const now = new Date(), t = new Date(now); t.setDate(now.getDate() + ((DOW.indexOf(d) - now.getDay() + 7) % 7)); const x = at(t, hhmm); if (x < now) x.setDate(x.getDate() + 7); return x; };
  const fmt = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}T${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}00`;
  const E = (uid, start, mins, title, desc, d, alarm) => ev.push(["BEGIN:VEVENT", `UID:${uid}@cartchart`, `DTSTAMP:${stamp}`, `DTSTART:${fmt(start)}`, `DURATION:PT${mins}M`, `RRULE:FREQ=WEEKLY;BYDAY=${ICSD[d]}`, `SUMMARY:${title}`, `DESCRIPTION:${desc.replace(/\n/g, "\\n").replace(/,/g, "\\,")}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${title}`, `TRIGGER:-PT${alarm}M`, "END:VALARM", "END:VEVENT"].join("\r\n"));
  for (const d of sp.days) E("shop-" + d, next(d, sp.at), 60, "Grocery run (Smart Cart)", "Your list is in Smart Cart → Shop.", d, n.leadShop);
  const cookDays = a.mealPrep ? [prepDay()] : DAYS.map(([d]) => d).filter((d) => a.days[d]);
  for (const d of cookDays) E("cook-" + d, next(d, cookAt(d)), a.mealPrep ? 120 : (a.days[d] || 30), a.mealPrep ? "Meal prep (Smart Cart)" : "Cook dinner (Smart Cart)", "What to cook is in Smart Cart → Cook → This week.", d, n.leadCook);
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Smart Cart//Assistant//EN", "CALSCALE:GREGORIAN", ...ev, "END:VCALENDAR"].join("\r\n");
}
export function downloadCalendar() { const blob = new Blob([calendarFile()], { type: "text/calendar" }), u = URL.createObjectURL(blob), l = document.createElement("a"); l.href = u; l.download = "smart-cart-schedule.ics"; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
