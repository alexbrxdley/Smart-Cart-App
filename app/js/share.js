// Share cards: a clean 1080×1350 image (Instagram/TikTok size) of a meal or your week, with the Smart Cart name on it.
// Shared through the phone's share sheet, or saved as a picture where sharing files isn't supported.
import { S, dayTotals, myTargets, latestWeight, today, toast, APP } from "./core.js";

const W = 1080, H = 1350, G = "#2F9E5F", INK = "#17261D";
const LOGO = new Image(); LOGO.src = "assets/icons/logo-512.png";   // the lime S, loaded ahead so it's ready when you share
function base(title) {
  const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
  const grd = g.createLinearGradient(0, 0, W, H); grd.addColorStop(0, "#F4FBF6"); grd.addColorStop(1, "#E3F2E8"); g.fillStyle = grd; g.fillRect(0, 0, W, H);
  const lg = LOGO.complete && LOGO.naturalWidth; if (lg) g.drawImage(LOGO, 52, 44, 86, 86);
  g.fillStyle = INK; g.font = "800 44px 'Plus Jakarta Sans', system-ui, sans-serif"; g.fillText(APP.name, lg ? 140 : 70, 110);
  g.fillStyle = INK; g.font = "800 72px 'Plus Jakarta Sans', system-ui, sans-serif"; wrap(g, title, 70, 220, W - 140, 84, 2);
  return { c, g };
}
function wrap(g, t, x, y, w, lh, max) { const words = String(t).split(" "); let line = "", n = 0; for (const wd of words) { const test = line ? line + " " + wd : wd; if (g.measureText(test).width > w && line) { g.fillText(line, x, y); y += lh; line = wd; if (++n >= max - 1) { line = words.slice(words.indexOf(wd)).join(" "); break; } } else line = test; } g.fillText(line, x, y); return y; }
function tile(g, x, y, w, h, big, small, color = INK) { g.fillStyle = "#fff"; round(g, x, y, w, h, 36); g.fill(); g.fillStyle = color; g.font = "800 76px 'Plus Jakarta Sans', system-ui, sans-serif"; g.fillText(big, x + 36, y + 110); g.fillStyle = "#6B7A71"; g.font = "600 34px 'Plus Jakarta Sans', system-ui, sans-serif"; g.fillText(small, x + 36, y + 162); }
function round(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function foot(g) { g.fillStyle = "#6B7A71"; g.font = "600 32px 'Plus Jakarta Sans', system-ui, sans-serif"; g.fillText((S.cloud && S.cloud.me && S.cloud.me.ref ? "Join me with code " + S.cloud.me.ref + " · " : "") + location.host, 70, H - 70); }
async function send(c, name) {
  const blob = await new Promise((ok) => c.toBlob(ok, "image/png")), file = new File([blob], name, { type: "image/png" });
  try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: "Made with " + APP.name }); return; } } catch (e) { if (e.name === "AbortError") return; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); toast("Saved the picture");
}
// a meal you snapped: its photo, calories, macros, health score
export async function shareMeal(m) {
  const { c, g } = base(m.dish || "My meal");
  if (m.photo) { try { const img = new Image(); img.src = m.photo; await img.decode(); const s = Math.min(img.width, img.height); g.save(); round(g, 70, 300, W - 140, 560, 44); g.clip(); g.drawImage(img, (img.width - s) / 2, (img.height - s * 0.56) / 2, s, s * 0.56, 70, 300, W - 140, 560); g.restore(); } catch (e) {} }
  const y = m.photo ? 900 : 330, w = (W - 140 - 40) / 3;
  tile(g, 70, y, W - 140, 190, Math.round(m.kcal) + " cal", "health score " + m.hs + "/10", G);
  tile(g, 70, y + 210, w, 190, Math.round(m.protein) + "g", "protein"); tile(g, 70 + w + 20, y + 210, w, 190, Math.round(m.carbs) + "g", "carbs"); tile(g, 70 + 2 * (w + 20), y + 210, w, 190, Math.round(m.fat) + "g", "fat");
  foot(g); return send(c, "smart-cart-meal.png");
}
// your last 7 days: weight change, average calories, days you hit protein, logging streak
export async function shareWeek() {
  const days = [...Array(7)].map((_, i) => new Date(Date.now() - i * 864e5).toISOString().slice(0, 10)), T = myTargets();
  const tots = days.map((d) => dayTotals(d)).filter((t) => t.kcal > 0), avg = tots.length ? tots.reduce((a, t) => a + t.kcal, 0) / tots.length : 0, hit = tots.filter((t) => t.protein >= T.protein * 0.9).length;
  const ws = (S.weights || []).filter((w) => w.day >= days[6]), dw = ws.length > 1 ? ws[ws.length - 1].lb - ws[0].lb : null;
  const { c, g } = base("My week"), w = (W - 140 - 20) / 2;
  tile(g, 70, 330, w, 230, dw == null ? "—" : (dw > 0 ? "+" : "") + dw.toFixed(1) + " lb", "weight this week", dw != null && dw <= 0 ? G : INK);
  tile(g, 90 + w, 330, w, 230, Math.round(avg).toLocaleString(), "avg calories / day");
  tile(g, 70, 580, w, 230, hit + "/7", "days protein goal hit", G); tile(g, 90 + w, 580, w, 230, tots.length + "/7", "days logged");
  g.fillStyle = INK; g.font = "600 40px 'Plus Jakarta Sans', system-ui, sans-serif"; wrap(g, `Goal: ${Math.round(T.kcal).toLocaleString()} calories and ${Math.round(T.protein)} g protein a day.`, 70, 900, W - 140, 52, 3);
  foot(g); return send(c, "smart-cart-week.png");
}
