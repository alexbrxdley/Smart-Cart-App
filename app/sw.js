// Offline support: always try the network first (so updates show up right away), fall back to the saved copy.
// Reminders: the app hands this worker its upcoming schedule. When a push arrives from your data server (or the browser
// runs a periodic sync), the worker shows whatever has come due, so reminders arrive even with the app closed.
const C = "smartcart-v12", SCHED = "cartchart-schedule";   // schedule cache keeps its old name so saved reminders carry over
self.addEventListener("install", (e) => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== C && k !== SCHED).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  // always ask the server whether a file changed (GitHub Pages lets browsers keep files 10 minutes), so an update shows up on the next open
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then((r) => { const c = r.clone(); caches.open(C).then((k) => k.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});

const read = async (k, d) => { const c = await caches.open(SCHED), r = await c.match("/__" + k); return r ? r.json() : d; };
const write = async (k, v) => { const c = await caches.open(SCHED); await c.put("/__" + k, new Response(JSON.stringify(v), { headers: { "content-type": "application/json" } })); };
self.addEventListener("message", (e) => { if (e.data && e.data.type === "schedule") e.waitUntil(write("schedule", e.data.events || [])); });

async function showDue(force) {
  const ev = await read("schedule", []), shown = await read("shown", []), now = Date.now(), due = ev.filter((x) => x.at <= now + 120000 && x.at > now - 6 * 3600e3 && !shown.includes(x.id));
  for (const x of due) await self.registration.showNotification(x.title, { body: x.body, tag: x.id, icon: "assets/icons/icon-192.png", badge: "assets/icons/badge-96.png", data: { url: "./#" + x.url, ids: x.ids || null }, actions: x.ids && x.ids.length ? [{ action: "add", title: "Add to list" }, { action: "open", title: "Open" }] : [] });
  if (!due.length && force) { const nx = ev.filter((x) => x.at > now).sort((a, b) => a.at - b.at)[0];   // a push must show something
    await self.registration.showNotification("Smart Cart", { body: nx ? `Next: ${nx.title}` : "Open Smart Cart to see your week.", tag: "cc-next", silent: true, icon: "assets/icons/icon-192.png", badge: "assets/icons/badge-96.png" }); }
  await write("shown", shown.concat(due.map((x) => x.id)).slice(-200));
}
self.addEventListener("push", (e) => e.waitUntil(showDue(true)));
self.addEventListener("periodicsync", (e) => { if (e.tag === "cc-reminders") e.waitUntil(showDue(false)); });
self.addEventListener("notificationclick", (e) => {
  e.notification.close(); const d = e.notification.data || {};
  // "Add to list" on a running-low or price-drop notification opens the list with those items added
  const url = e.action === "add" && d.ids && d.ids.length ? "./#shop?add=" + d.ids.join(",") : d.url || "./";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => { for (const c of cs) { if ("focus" in c) { c.navigate(url).catch(() => {}); return c.focus(); } } return self.clients.openWindow(url); }));
});
