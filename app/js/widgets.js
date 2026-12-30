// Home Screen widgets. The app keeps one small "snapshot" of what the widgets show (calories and protein left,
// your list, deals on it, what you're running low on, your next reminder). In the App Store / Google Play app the
// snapshot goes to the native widgets (native/ios/SmartCartWidgets, native/android/widgets) every time it changes.
// In the browser, Account → Home Screen widgets shows exactly what each widget will look like with your data.
import { S, save, $, $$, esc, money, dayTotals, myTargets, streak, storeById, RECIPES, sheet, today } from "./core.js";
import { icon } from "./icons.js";
import { updateWidgets, isNative } from "./native.js";

const DOW = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const LOGO = `<img src="assets/logo.svg" alt="" class="wg-logo">`;

export async function snapshot() {
  const Sm = await import("./smart.js"), T = myTargets(), t = dayTotals(), d = DOW[new Date().getDay()];
  const plan = S.plan && S.plan.week.find((x) => x.day === d), h = new Date().getHours();
  const order = h < 11 ? ["breakfast", "lunch", "dinner"] : h < 15 ? ["lunch", "dinner"] : ["dinner", "snack"];
  const nm = plan && order.map((m) => [m, plan.meals[m]]).find(([, id]) => id), r = nm && RECIPES.find((x) => x.id === nm[1]);
  const open = S.list.filter((x) => !x.got), way = Sm.bestWay(open), drops = Sm.priceWatch().slice(0, 3);
  const ads = (S.adDeals ? open.map((it) => { let b = null; for (const st in S.adDeals) { const x = S.adDeals[st][it.id]; if (x && Date.parse(x.to) >= Date.now() && (!b || x.price < b.price)) b = Object.assign({ store: st }, x); } return b && { name: Sm.itemName(it.id, it.name), price: b.price, store: (storeById(b.store) || {}).name || b.store }; }).filter(Boolean) : []).slice(0, 3);
  const next = (S.schedule || []).find((e) => e.at > Date.now()), bud = Sm.weekBudget();
  return {
    v: 1, at: Date.now(),
    today: { kcalLeft: Math.round(T.kcal - t.kcal), kcalGoal: T.kcal, eaten: Math.round(t.kcal), protein: Math.round(t.protein), proteinGoal: T.protein, carbs: Math.round(t.carbs), carbsGoal: T.carbs || 0, fat: Math.round(t.fat), fatGoal: T.fat || 0, streak: streak(), next: r ? { meal: nm[0], name: r.name, min: r.min } : null },
    list: { count: S.list.length, left: open.length, items: open.slice(0, 6).map((x) => Sm.itemName(x.id, x.name)), store: way && way.single ? (storeById(way.single.id) || {}).name : "", total: way && way.single ? Math.round(way.single.total * 100) / 100 : 0, split: way && way.split ? way.split.stores.map((s) => (storeById(s) || {}).name) : null },
    deals: ads.length ? ads : drops.map((x) => ({ name: x.name, price: x.price, was: x.was, store: (storeById(x.store) || {}).name })),
    restock: Sm.dueSoon(4).slice(0, 3).map((x) => ({ id: x.id, name: x.name, when: Sm.fmtLeft(x.left) })),
    next: next ? { title: next.title, at: next.at, kind: next.kind } : null,
    budget: { left: Math.round(bud.left), budget: bud.budget }
  };
}
// refresh the native widgets (cheap; called after saves are quiet for a moment)
let tmr = null;
export function refreshSoon() { if (!isNative()) return; clearTimeout(tmr); tmr = setTimeout(async () => { try { await updateWidgets(await snapshot()); } catch (e) {} }, 1500); }

const time = (ms) => new Date(ms).toLocaleTimeString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" });
const arc = (f, size = 64) => { const r = size / 2 - 5, c = 2 * Math.PI * r, k = Math.max(0, Math.min(1, f)); return `<svg viewBox="0 0 ${size} ${size}" class="wg-arc"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="a0"/>${k > 0.005 ? `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="a1" stroke-dasharray="${(c * k).toFixed(1)} ${c.toFixed(1)}"/>` : ""}</svg>`; };

// the widgets, drawn exactly as the native ones lay them out
export function previews(s) {
  const T = s.today, over = T.kcalLeft < 0;
  return `
  <div class="wg-row">
    <div class="wg sm"><div class="wg-h">${LOGO}<span>Today</span></div><div class="wg-ring">${arc(T.eaten / Math.max(1, T.kcalGoal))}<div><b>${Math.abs(T.kcalLeft).toLocaleString()}</b><em>${over ? "over" : "cal left"}</em></div></div>
      <p class="wg-f">${T.protein}/${T.proteinGoal} g protein</p></div>
    <div class="wg sm"><div class="wg-h">${LOGO}<span>List</span></div><b class="wg-big">${s.list.left}</b><em class="wg-sub">${s.list.left === 1 ? "item" : "items"} to get</em>
      <p class="wg-f">${s.list.store ? `${esc(s.list.store)} · ${money(s.list.total)}` : "Tap to add"}</p></div>
  </div>
  <div class="wg md"><div class="wg-h">${LOGO}<span>Today's plan</span>${T.streak > 1 ? `<i class="wg-pill">${icon("flame", 11)} ${T.streak} days</i>` : ""}</div>
    <div class="wg-two"><div class="wg-ring">${arc(T.eaten / Math.max(1, T.kcalGoal), 74)}<div><b>${Math.abs(T.kcalLeft).toLocaleString()}</b><em>${over ? "cal over" : "cal left"}</em></div></div>
      <div class="wg-mac">${[["Protein", T.protein, T.proteinGoal, "#7CC83A"], ["Carbs", T.carbs, T.carbsGoal, "#F3B23C"], ["Fat", T.fat, T.fatGoal, "#C98B5E"]].map(([l, v, g, c]) => `<p><span>${l}</span><b>${v}${g ? "/" + g : ""} g</b></p><i class="wg-bar"><u style="width:${g ? Math.min(100, v / g * 100) : 0}%;background:${c}"></u></i>`).join("")}
      ${T.next ? `<p class="wg-next">${icon("chef-hat", 12)} ${esc(T.next.meal[0].toUpperCase() + T.next.meal.slice(1))}: ${esc(T.next.name)}</p>` : ""}</div></div></div>
  <div class="wg md"><div class="wg-h">${LOGO}<span>Shopping list</span><i class="wg-pill">${s.list.left} left</i></div>
    ${s.list.items.length ? `<ul class="wg-list">${s.list.items.slice(0, 4).map((n) => `<li><i></i>${esc(n)}</li>`).join("")}</ul>` : `<p class="wg-empty">Your list is empty</p>`}
    <p class="wg-f">${s.list.split ? `Cheapest: split ${esc(s.list.split.join(" + "))}` : s.list.store ? `Cheapest at ${esc(s.list.store)}: ${money(s.list.total)}` : ""}</p></div>
  <div class="wg md"><div class="wg-h">${LOGO}<span>Deals & running low</span></div>
    <div class="wg-two cols">
      <div>${s.deals.length ? s.deals.map((x) => `<p class="wg-deal"><b>${money(x.price)}</b>${x.was ? `<s>${money(x.was)}</s>` : ""}<span>${esc(x.name)}</span><em>${esc(x.store || "")}</em></p>`).join("") : `<p class="wg-empty">No deals on your list this week</p>`}</div>
      <div>${s.restock.length ? s.restock.map((x) => `<p class="wg-low"><span>${esc(x.name)}</span><em>runs out ${esc(x.when)}</em></p>`).join("") : `<p class="wg-empty">Nothing running low</p>`}</div></div></div>
  <div class="wg-row">
    <div class="wg sm"><div class="wg-h">${LOGO}<span>Next up</span></div>${s.next ? `<b class="wg-mid">${esc(s.next.title)}</b><em class="wg-sub">${time(s.next.at)}</em>` : `<b class="wg-mid">Nothing scheduled</b><em class="wg-sub">Turn on reminders</em>`}</div>
    <div class="wg sm"><div class="wg-h">${LOGO}<span>Budget</span></div><b class="wg-big ${s.budget.left < 0 ? "bad" : ""}">${money(Math.abs(s.budget.left)).replace(".00", "")}</b><em class="wg-sub">${s.budget.left < 0 ? "over" : "left"} this week</em>
      <p class="wg-f">of ${money(s.budget.budget).replace(".00", "")}</p></div>
  </div>`;
}

// (the store app's widgets come in a later version: until its bridge is there, the row in Account isn't shown)
export const widgetsReady = () => !isNative() || !!(window.Capacitor.isPluginAvailable && window.Capacitor.isPluginAvailable("WidgetBridge"));
export async function widgetsSheet() {
  const s = await snapshot();
  sheet(`<h2>Home Screen widgets</h2>
    <p class="small muted">${isNative() ? "Long-press your Home Screen, tap Edit (iPhone) or Widgets (Android), find Smart Cart and drag one out. They update as you log, shop and plan." : "These come with the App Store and Google Play app: long-press your Home Screen, find Smart Cart and drag one out. Here's how each one looks with your data right now."}</p>
    <div class="wg-wrap">${previews(s)}</div>
    <h3>Lock Screen</h3><div class="wg-lock"><span>${arc(s.today.eaten / Math.max(1, s.today.kcalGoal), 44)}<b>${Math.abs(s.today.kcalLeft)}</b></span><span class="wg-lockrect">${icon("shopping-cart", 14)} ${s.list.left} on list${s.restock.length ? ` · ${esc(s.restock[0].name)} low` : ""}</span></div>
    ${isNative() ? "" : `<p class="small muted">On Android you can already long-press the Smart Cart icon for shortcuts: Shopping list, Scan, Snap a meal and Quick add.</p>`}
    <button class="btn ghost" data-close>Done</button>`);
}
