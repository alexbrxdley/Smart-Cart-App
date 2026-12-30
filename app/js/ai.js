// AI vision and language, through your own Smart Cart server (the keys stay on Cloudflare, never in the app).
// The AI names things; the numbers come from USDA wherever a food can be matched, so a meal's calories are counted,
// not guessed. Each item says which: "USDA" or "AI estimate".
import { S, save, today, sheet, $ } from "./core.js";
import { isNative } from "./native.js";
import { usda, labFromArr } from "./food.js";

const base = () => (S.server || "").replace(/\/$/, "");
export const aiOn = () => !!(S.server && S.ai && S.ai.on);
// ask the server once a day whether AI is set up
export async function checkAI(force) {
  if (!S.server) { S.ai = { on: false }; return false; }
  if (!force && S.ai && S.ai.day === today()) return S.ai.on;
  try { const r = await fetch(base() + "/health").then((x) => x.json()); S.ai = { on: !!r.ai, by: r.ai || "", day: today() }; S.proOn = !!r.pro; S.accountsOn = !!r.accounts; } catch (e) { S.ai = { on: false, day: "" }; }
  save(); return S.ai.on;
}
// a photo as a JPEG data URL, longest side `max` pixels (small enough to send quickly, big enough to read labels)
export async function photoURL(file, max = 1280, q = 0.82) {
  const img = new Image(), u = URL.createObjectURL(file); img.src = u; await img.decode(); URL.revokeObjectURL(u);
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas"); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", q);
}
// before the first photo or question goes to the AI: what is sent, to whom, and a yes (the app stores ask for this)
function agree() {
  if (!isNative() || S.aiYes) return Promise.resolve(true);
  return new Promise((res) => { let said = false; sheet(`<h2>Before the AI looks</h2><p class="small">Your photo, or what you typed, goes to Smart Cart's server and on to the AI service that reads it (${S.ai && S.ai.by === "openai" ? "OpenAI" : S.ai && S.ai.by === "groq" ? "Groq" : "Cloudflare Workers AI"}). It isn't kept by Smart Cart, and your name and email aren't sent with it.</p><button class="btn" id="aiy">Allow</button><button class="btn ghost" id="ain">Don't allow</button>`,
    (sh, close) => { $("#aiy", sh).onclick = () => { said = true; S.aiYes = Date.now(); save(); close(); res(true); }; $("#ain", sh).onclick = () => { said = true; close(); res(false); };
      const t = setInterval(() => { if (!sh.isConnected) { clearInterval(t); if (!said) res(false); } }, 400); }); });
}
async function post(path, body) {
  if (!(await agree())) throw new Error("The AI is off. Tap again and choose Allow to use it");
  const h = { "Content-Type": "application/json" }; if (S.cloud && S.cloud.token) h.Authorization = "Bearer " + S.cloud.token;
  const r = await fetch(base() + path, { method: "POST", headers: h, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({ error: "No answer from your server" }));
  if (r.status === 402 && j.pro) import("./screens/pro.js").then((M) => M.paywall("ai"));
  if (!r.ok || j.error) throw new Error(j.error || "AI error " + r.status); return j;
}
export async function vision(task, file, max) { return post("/ai/vision", { task, image: typeof file === "string" ? file : await photoURL(file, max) }); }
export async function text(task, body) { return post("/ai/text", Object.assign({ task }, body)); }

// ---------------------------------------------------------------- USDA match for an item the AI named
const STOP = new Set(["and", "or", "with", "without", "the", "a", "of", "in", "style", "fresh", "plain", "homemade", "serving", "piece", "pieces", "slice", "slices", "cup", "cups"]);
const toks = (s) => String(s || "").toLowerCase().replace(/[^a-z ]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)).map((w) => w.replace(/(ies)$/, "y").replace(/(es|s)$/, ""));
export async function usdaMatch(item) {
  const U = await usda(), want = toks(item.usda || item.name), main = toks(item.name);
  if (!want.length) return null; let best = null;
  for (const r of U.rows) {
    const nt = toks(r.f[1]); if (!nt.length) continue; const set = new Set(nt);
    const hit = want.filter((w) => set.has(w)).length, mhit = main.filter((w) => set.has(w)).length; if (!mhit) continue;
    const head = toks(r.f[1].split(",")[0]);                                     // USDA's first word is the food itself ("Chicken, ...")
    let sc = hit / want.length + 0.5 * mhit / main.length + (head.some((w) => main.includes(w)) ? 0.4 : 0) - nt.length * 0.012;
    if (/cooked|roasted|grilled|baked|fried|boiled|steamed/.test(item.usda || item.name) && /\braw\b/.test(r.low)) sc -= 0.3;
    if (/\b(babyfood|infant|formula)\b/.test(r.low)) sc -= 1;
    if (!best || sc > best.sc) best = { sc, f: r.f };
  }
  return best && best.sc >= 0.95 ? { fdc: best.f[0], name: best.f[1], lab: labFromArr(best.f[3]), sc: best.sc } : null;
}
// nutrients for one item: USDA when the match is good and agrees roughly with the AI, else the AI's own estimate
export async function itemNutrition(it) {
  const g = +it.grams || 0, ai = { kcal: +it.kcal || 0, protein: +it.protein || 0, carbs: +it.carbs || 0, fat: +it.fat || 0, fiber: +it.fiber || 0, sugar: 0, sodium: 0 };
  const m = g ? await usdaMatch(it) : null;
  if (m) { const L = m.lab, k = g / 100, u = { kcal: (L.kcal || 0) * k, protein: (L.pro || 0) * k, carbs: (L.carb || 0) * k, fat: (L.fat || 0) * k, fiber: (L.fib || 0) * k, sugar: (L.sug || 0) * k, sodium: (L.na || 0) * k };
    // a wildly different number means the match is probably the wrong food (say "raw" vs "fried")
    if (!ai.kcal || (u.kcal > ai.kcal * 0.45 && u.kcal < ai.kcal * 2.2)) return Object.assign(u, { src: "USDA", match: m.name, per100: L }); }
  return Object.assign(ai, { src: "AI estimate", per100: g ? { kcal: ai.kcal / g * 100, pro: ai.protein / g * 100, carb: ai.carbs / g * 100, fat: ai.fat / g * 100, fib: ai.fiber / g * 100 } : null });
}
// a 1-10 health score for a meal (like Cal AI's): protein and fiber per calorie up, sugar, saturated fat and sodium down
export function healthScore(t) {
  const k = Math.max(50, t.kcal), p = t.protein / k * 100, f = t.fiber / k * 100, s = (t.sugar || 0) / k * 100, na = (t.sodium || 0) / k;
  let sc = 5 + Math.min(2.5, p / 3) + Math.min(2, f * 1.2) - Math.min(2, s / 4) - Math.min(1.5, Math.max(0, na - 1.2) * 1.2) - (t.kcal > 1100 ? 1 : 0);
  return Math.max(1, Math.min(10, Math.round(sc)));
}
