// The bridge to the phone when Smart Cart runs as the App Store / Google Play app (Capacitor).
// In a browser every function here quietly does nothing, so the web app keeps working exactly as before.
// Native plugins used: @capacitor/local-notifications (reminders at the exact minute, even with the app closed),
// @capacitor/haptics (a small tap when you tick things off), @capacitor/app (deep links from widgets and notifications),
// and Smart Cart's own WidgetBridge (native/ios and native/android) that hands the widgets their data.
const C = () => window.Capacitor;
export const isNative = () => !!(C() && C().isNativePlatform && C().isNativePlatform());
const plug = (n) => isNative() && C().Plugins && C().Plugins[n];

export async function tap(style = "LIGHT") { const H = plug("Haptics"); if (H) try { await H.impact({ style }); } catch (e) {} else if (navigator.vibrate) try { navigator.vibrate(8); } catch (e) {} }

// numeric ids for the OS: a stable hash of our string ids
const nid = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h) % 2147483000 + 1; };
// may the phone show our reminders? "granted", "denied" or "prompt" (ask = true: asks if it hasn't been asked yet)
export async function nativePermission(ask) { const L = plug("LocalNotifications"); if (!L) return "unsupported"; try { let p = await L.checkPermissions(); if (ask && p.display !== "granted") p = await L.requestPermissions(); return p.display; } catch (e) { return "unsupported"; } }
let actionsReady = false;
export async function scheduleNative(events) {
  const L = plug("LocalNotifications"); if (!L) return false;
  try {
    const p = await L.checkPermissions(); if (p.display !== "granted") { if (!events.length) return false; const r = await L.requestPermissions(); if (r.display !== "granted") return false; }
    if (!actionsReady) { actionsReady = true;
      await L.registerActionTypes({ types: [
        { id: "LIST", actions: [{ id: "open", title: "Open list", foreground: true }, { id: "snooze", title: "In 1 hour" }] },
        { id: "RESTOCK", actions: [{ id: "add", title: "Add to list", foreground: true }, { id: "snooze", title: "Tomorrow" }] },
        { id: "COOK", actions: [{ id: "open", title: "Show recipe", foreground: true }, { id: "snooze", title: "In 15 min" }] },
        { id: "LOG", actions: [{ id: "open", title: "Log now", foreground: true }] }] });
      L.addListener("localNotificationActionPerformed", (a) => {
        const n = a.notification || {}, ex = n.extra || {};
        if (a.actionId === "snooze") { const mins = ex.kind === "cook" ? 15 : ex.kind === "restock" ? 18 * 60 : 60; L.schedule({ notifications: [Object.assign({}, n, { id: nid(n.id + ":s" + Date.now()), schedule: { at: new Date(Date.now() + mins * 60000), allowWhileIdle: true } })] }); return; }
        const url = a.actionId === "add" && ex.ids ? "shop?add=" + ex.ids.join(",") : ex.url || "today"; location.hash = url; window.dispatchEvent(new HashChangeEvent("hashchange"));
      });
    }
    const pending = await L.getPending(); if (pending.notifications.length) await L.cancel({ notifications: pending.notifications.map((x) => ({ id: x.id })) });
    const TYPE = { shop: "LIST", deals: "LIST", restock: "RESTOCK", cook: "COOK", prep: "COOK", thaw: "COOK", log: "LOG", protein: "LOG" };
    await L.schedule({ notifications: events.filter((e) => e.at > Date.now()).slice(0, 60).map((e) => ({
      id: nid(e.id), title: e.title, body: e.body, schedule: { at: new Date(e.at), allowWhileIdle: true }, smallIcon: "ic_stat_smart_cart", iconColor: "#52BD4A",
      actionTypeId: TYPE[e.kind] || "", threadIdentifier: e.kind, group: e.kind, extra: { url: e.url, kind: e.kind, ids: e.ids || null } })) });
    return true;
  } catch (e) { return false; }
}

// widgets: hand the latest snapshot to the native side, which saves it where the widgets read it and refreshes them
export async function updateWidgets(snap) { const W = plug("WidgetBridge"); if (!W) return false; try { await W.update({ json: JSON.stringify(snap) }); return true; } catch (e) { return false; } }

// widget taps and notification taps arrive as smartcart://shop?add=... deep links
export function listenLinks(go) {
  const A = plug("App"); if (!A) return;
  A.addListener("appUrlOpen", (e) => { try { const u = new URL(e.url); location.hash = (u.host + u.pathname).replace(/^\/+/, "") + u.search; window.dispatchEvent(new HashChangeEvent("hashchange")); } catch (x) {} });
  A.addListener("appStateChange", (s) => { if (s.isActive) go && go(); });
}
