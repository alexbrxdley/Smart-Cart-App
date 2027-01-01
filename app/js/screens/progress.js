// Progress: what you ate against your targets, your weight against your goal, body tests that use the phone's own sensors,
// and imports (Apple Health export, GPX runs). Tests are estimates for curiosity and trends, not medical readings.
import { workouts, removeWorkout, hasWatch, status as watchStatus } from "../watch.js";
import { isNative } from "../native.js";
import { S, save, $, $$, esc, toast, sheet, ring, bar, dayTotals, myTargets, today, RECIPES, logRecipe, recipeInfo, latestWeight, weightTrend, goalETA, GOALS, planSentence } from "../core.js";
import { logSheet } from "../food.js";
import { icon } from "../icons.js";
import { pic, recipePic } from "../art.js";
import { lineChart, barChart, macroBar } from "../charts.js";
import { weightSheet } from "./today.js";

let sub = "food";
export function progress(el, nav, s) {
  if (s) sub = s;
  el.innerHTML = `<header class="top"><h1>Progress</h1><button class="btn ghost sm" id="shw">${icon("share-2", 16)} Share my week</button></header><div class="seg wide four" id="sg">${[["food", "Food"], ["weight", "Weight"], ["body", "Body tests"], ["sync", "Connect"]].map(([v, l]) => `<button data-v="${v}" class="${sub === v ? "on" : ""}">${l}</button>`).join("")}</div><div id="hb"></div>`;
  $$("#sg button", el).forEach((b) => b.onclick = () => { sub = b.dataset.v; progress(el, nav); });
  $("#shw", el).onclick = () => import("../share.js").then((M) => M.shareWeek());
  ({ food, weight, body, sync })[sub]($("#hb", el), () => progress(el, nav), nav);
}

// ---------------------------------------------------------------- food log
function food(box, redraw) {
  const t = dayTotals(), T = myTargets(), entries = S.log.map((e, i) => [e, i]).filter(([e]) => e.day === today());
  const days = Array.from({ length: 7 }, (_, k) => { const d = new Date(); d.setDate(d.getDate() - 6 + k); const id = d.toISOString().slice(0, 10); return [d.toLocaleDateString(undefined, { weekday: "narrow" }), dayTotals(id)]; });
  box.innerHTML = `<section class="card"><div class="rings3">${ring(t.kcal, T.kcal, "#F3B23C", Math.round(t.kcal), "/ " + T.kcal + " kcal")}${ring(t.protein, T.protein, "#2F9E5F", Math.round(t.protein) + "g", "/ " + T.protein + "g protein")}${ring(t.fiber, T.fiber, "#7CC46A", Math.round(t.fiber) + "g", "/ " + T.fiber + "g fiber")}</div>
    ${macroBar("Carbs", t.carbs, T.carbs, "#F3B23C")}${macroBar("Fat", t.fat, T.fat, "#8A5A3B")}${macroBar("Sugar", t.sugar, T.sugar, "#E98A6B")}${macroBar("Sodium", t.sodium, T.sodium, "#7FB8E0", "mg")}</section>
    <section class="card"><div class="card-h"><b>Today</b><button class="link" id="add">${icon("plus", 16)} Log food</button></div>
    ${entries.length ? entries.map(([e, i]) => `<div class="ln">${e.recipe ? recipePic(RECIPES.find((r) => r.id === e.recipe) || { ing: [] }, "xs") : pic({ art: e.art, img: e.img, name: e.name }, "xs")}<span class="grow">${esc(e.name)}<small class="muted"> ${e.meal || ""}</small></span><span><b>${Math.round(e.kcal)}</b> kcal · ${Math.round(e.protein)} g P</span><button class="x" data-i="${i}" aria-label="Remove">${icon("x", 16)}</button></div>`).join("") : `<p class="muted small">Nothing logged yet. Search a food, scan a barcode, or log a recipe.</p>`}</section>
    <section class="card"><div class="card-h"><b>Last 7 days</b><span class="small muted">calories · dashed: your target</span></div>${barChart(days.map(([l, d]) => [l, d.kcal, d.kcal > T.kcal * 1.1 ? "#E4533A" : "#2F9E5F"]), { target: T.kcal })}</section>
    <section class="card"><div class="card-h"><b>Protein, last 7 days</b></div>${barChart(days.map(([l, d]) => [l, d.protein, d.protein >= T.protein * 0.9 ? "#2F9E5F" : "#A8D5B5"]), { target: T.protein, fmt: (v) => Math.round(v) + "g" })}</section>`;
  $$(".x", box).forEach((b) => b.onclick = () => { S.log.splice(+b.dataset.i, 1); save(); redraw(); });
  $("#add", box).onclick = () => logSheet(redraw);
}

// ---------------------------------------------------------------- weight
function weight(box, redraw, nav) {
  const me = S.answers.members[0], w = S.weights, eta = goalETA(), tr = weightTrend(), T = myTargets();
  box.innerHTML = `<section class="card"><div class="card-h"><b>${GOALS[me.goal] || "Your goal"}</b><button class="link" id="edit">Change</button></div><p>${planSentence()}</p>
    <p class="small muted">Your body burns about ${T.tdee.toLocaleString()} calories a day (${T.bmr.toLocaleString()} at rest, plus activity). ${T.delta < 0 ? `Eating ${T.kcal.toLocaleString()} is a ${Math.abs(T.delta)}-calorie daily deficit.` : T.delta > 0 ? `Eating ${T.kcal.toLocaleString()} is a ${T.delta}-calorie surplus for building muscle.` : ""}</p></section>
    <section class="card"><div class="card-h"><b>Weight</b><button class="link" id="wl">${icon("plus", 16)} Log</button></div>
    ${w.length >= 2 ? lineChart(w.slice(-30).map((x) => [new Date(x.day + "T12:00").toLocaleDateString(undefined, { month: "short", day: "numeric" }), x.lb]), { goal: me.goalLb || null, unit: "" }) : `<p class="small muted">${w.length ? "One more weigh-in and your trend line appears." : "Log your weight to start your trend line."}</p>`}
    ${tr ? `<p class="small">${tr.perWeek > 0 ? "Up" : "Down"} ${Math.abs(tr.perWeek).toFixed(1)} lb a week over your last ${w.slice(-14).length} weigh-ins.</p>` : ""}
    ${eta && !eta.done ? `<p class="small">${eta.left.toFixed(1)} lb to go · on pace for <b>${eta.date.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}</b>.</p>` : eta && eta.done ? `<p class="small good">Goal reached.</p>` : ""}</section>
    ${w.length ? `<section class="card"><div class="card-h"><b>Weigh-ins</b></div>${w.slice(-10).reverse().map((x) => `<div class="ln"><span>${new Date(x.day + "T12:00").toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}</span><b>${x.lb.toFixed(1)} lb</b></div>`).join("")}</section>` : ""}`;
  $("#wl", box).onclick = () => weightSheet(redraw);
  $("#edit", box).onclick = () => nav("account");
}

// ---------------------------------------------------------------- body tests
// [key, icon, name, what you do, group, how a result is shown]
const TESTS = [
  ["hr", "heart-pulse", "Resting heart rate", "Fingertip over the camera and flash. 30 s.", "Heart"],
  ["hrv", "activity", "Heart rate variability", "Same as heart rate, sitting still for 60 s.", "Heart"],
  ["hrr", "timer-reset", "Heart rate recovery", "1 minute of hard exercise, then 75 s on the camera.", "Heart"],
  ["step", "footprints", "3-minute step test", "Step to a beat on a stair, then a pulse check. Estimates VO₂max.", "Fitness"],
  ["walk", "person-standing", "6-minute walk", "Walk as far as you can in 6 minutes.", "Fitness"],
  ["breath", "wind", "Breathing rate", "Lie down, phone flat on your chest. 60 s.", "Heart"],
  ["balance", "move", "Balance", "Stand on one leg with the phone on your chest. 30 s each leg.", "Body"],
  ["tap", "pointer", "Tapping speed", "Tap two targets in turn as fast as you can. 10 s.", "Brain"],
  ["react", "zap", "Reaction time", "Tap the moment the screen turns green. 7 tries.", "Brain"],
  ["steady", "hand", "Hand steadiness", "Hold the phone out at arm's length. 10 s.", "Body"]
];
const RUN = () => ({ hr: (r) => pulseTest(r, "hr"), hrv: (r) => pulseTest(r, "hrv"), hrr: (r) => pulseTest(r, "hrr"), step: (r) => pulseTest(r, "step"), walk, breath: breathing, balance, tap: tapping, react: reaction, steady: steadiness });
// which direction is better, for the trend arrows
const BETTER = { hr: -1, hrv: 1, hrr: 1, step: 1, walk: 1, breath: 0, balance: 1, tap: 1, react: -1, steady: 1 };
function body(box, redraw) {
  const all = S.health.tests, of = (k) => all.filter((x) => x.k === k), last = (k) => of(k).slice(-1)[0];
  box.innerHTML = `<p class="small muted">These use your phone's camera and motion sensors. Each one follows a published method and checks its own signal, but they're estimates to track your trend, not medical measurements.</p>
    ${["Heart", "Fitness", "Body", "Brain"].map((g) => `<h3>${g}</h3><div class="tests">${TESTS.filter((t) => t[4] === g).map(([k, e, l, d]) => { const r = last(k), n = of(k).length; return `<button class="test" data-k="${k}"><span class="tic">${icon(e, 26)}</span><b>${l}</b><small>${d}</small>${r ? `<em>${esc(r.label)}${n > 1 ? trend(k) : ""}</em>` : ""}</button>`; }).join("")}</div>`).join("")}
    ${all.length ? `<section class="card"><div class="card-h"><b>Your trends</b></div>${TESTS.filter(([k]) => of(k).length).map(([k, e, l]) => { const xs = of(k).slice(-12);
      return `<div class="trow"><span class="row-i">${icon(e, 16)} ${l}</span>${spark(xs.map((x) => x.value), BETTER[k])}<span><b>${esc(xs[xs.length - 1].label)}</b><small class="muted"> ${new Date(xs[xs.length - 1].at).toLocaleDateString([], { month: "short", day: "numeric" })}</small></span></div>`; }).join("")}
      <p class="small muted">Tip: test at the same time of day (heart tests first thing in the morning, before coffee) so the trend means something.</p></section>` : ""}`;
  $$(".test", box).forEach((b) => b.onclick = () => RUN()[b.dataset.k](redraw));
}
function trend(k) { const xs = S.health.tests.filter((x) => x.k === k).slice(-6), b = BETTER[k]; if (xs.length < 2 || !b) return ""; const a = xs.slice(0, -1).reduce((t, x) => t + x.value, 0) / (xs.length - 1), d = xs[xs.length - 1].value - a;
  if (Math.abs(d) < Math.abs(a) * 0.03) return " · steady"; return (d * b > 0) ? " · better" : " · lower"; }
function spark(v, better) { if (v.length < 2) return `<svg class="spark" viewBox="0 0 80 24"></svg>`; const mn = Math.min(...v), mx = Math.max(...v), sx = 80 / (v.length - 1), y = (x) => 21 - (x - mn) / (mx - mn || 1) * 18;
  const up = v[v.length - 1] >= v[0], good = !better ? null : (up ? better > 0 : better < 0);
  return `<svg class="spark" viewBox="0 0 80 24"><polyline fill="none" stroke="${good == null ? "#6B7A71" : good ? "#2F9E5F" : "#E4533A"}" stroke-width="2" stroke-linejoin="round" points="${v.map((x, i) => (i * sx).toFixed(1) + "," + y(x).toFixed(1)).join(" ")}"/></svg>`; }
function keep(k, value, label, extra = {}) { S.health.tests.push(Object.assign({ k, value, label, at: Date.now() }, extra)); save(); }
const sexOf = () => (S.answers.members[0] || {}).sex === "male" ? "male" : "female";
const ageOf = () => +(S.answers.members[0] || {}).age || 30;
const med = (a) => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[b.length >> 1] : null; };

// ---------------------------------------------------------------- camera pulse tests (heart rate, HRV, recovery, step test)
// The camera sees the fingertip darken slightly with each heartbeat (photoplethysmography). Accuracy comes from:
//  - three independent estimates that must agree: autocorrelation, the spectrum, and counting the beats one by one (ppg.js)
//  - throwing out any stretch where the phone moved (motion sensor) or the finger slipped
//  - locking the camera's exposure so it doesn't "breathe", and letting it settle 2 s before measuring
//  - the median of many overlapping 8-second readings, and saying "rough" when they disagree
const PCFG = {
  hr: { dur: 30, title: "Resting heart rate", how: ["Sit and rest for a couple of minutes first (true resting rate).", "Rest your hand on a table.", "Rest your fingertip lightly over the back camera <b>and</b> the flash. Don't press hard.", "Keep still for 30 seconds."] },
  hrv: { dur: 60, title: "Heart rate variability", how: ["Sit quietly for 2 minutes, ideally in the morning.", "Rest your hand on a table, fingertip lightly over the back camera and flash.", "Breathe normally and stay still for 60 seconds. Every beat is timed."] },
  hrr: { dur: 75, title: "Heart rate recovery", pre: 60, how: ["Exercise hard for 1 minute (jumping jacks, fast stairs or running in place) when the timer says go.", "The moment it ends, sit down and put your fingertip over the back camera and flash.", "Keep it there for 75 seconds while you rest."] },
  step: { dur: 22, title: "3-minute step test", pre: 180, how: ["Find a stair or step about 16 inches (41 cm) high.", "Step up-up-down-down to the beat for 3 minutes.", "Then stand still with your fingertip over the back camera and flash for 20 seconds."] }
};
function pulseTest(redraw, kind) {
  const C = PCFG[kind]; let stream = null, stopped = false, track = null, motionOn = false;
  const moves = []; const onMove = (e) => { const a = e.acceleration; if (a && a.x != null && Math.hypot(a.x, a.y, a.z) > 1.2) moves.push(performance.now() / 1000); };
  sheet(`<h3>${C.title}</h3><ol class="hr-how">${C.how.map((x) => `<li>${x}</li>`).join("")}</ol>
    <div id="pre"></div>
    <div id="cam" ${C.pre ? "hidden" : ""}><div class="hr-live"><span class="hr-heart" id="hh">${icon("heart", 34)}</span><div><b class="big-num" id="bpm">--</b><span class="small muted">bpm</span></div></div>
    <canvas id="wave" width="600" height="150" class="wave"></canvas>
    <div class="hr-q"><span>Signal</span><div class="bar"><i id="qb" style="width:0%"></i></div></div>
    <div class="bar hr-t"><i id="tb" style="width:0%;background:var(--green)"></i></div>
    <p class="small center" id="st">${C.pre ? "" : "Starting the camera…"}</p><div id="res"></div></div><video id="v" playsinline muted style="display:none"></video>
    ${kind === "hr" ? `<button class="link center-b" id="manual">No good? Count it yourself instead</button>` : ""}
    <button class="btn ghost" data-close>Close</button>`, async (sh) => {
    const man = $("#manual", sh); if (man) man.onclick = () => manualPulse(sh, redraw);
    const motion = motionOK(true);   // asked first, while it still counts as your tap (iPhone)
    if (C.pre) { const go = await preExercise($("#pre", sh), kind); if (!go || !document.body.contains(sh)) return; $("#cam", sh).hidden = false; }
    const v = $("#v", sh), cv = $("#wave", sh), g = cv.getContext("2d"), st = $("#st", sh), out = $("#bpm", sh), qb = $("#qb", sh), tb = $("#tb", sh), hh = $("#hh", sh);
    const P = await import("../ppg.js");
    if (await motion) { window.addEventListener("devicemotion", onMove); motionOn = true; }
    const open = async (facing) => { if (stream) stream.getTracks().forEach((t) => t.stop());
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: facing }, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30, min: 24 } } });
      v.srcObject = stream; await v.play().catch(() => {}); track = stream.getVideoTracks()[0]; };
    st.textContent = "Starting the camera…";
    try { await open("environment"); } catch (e) { st.textContent = "Camera blocked: allow it in your browser settings, then try again."; return; }
    let torch = false; try { const caps = track.getCapabilities ? track.getCapabilities() : {}; if (caps.torch) { await track.applyConstraints({ advanced: [{ torch: true }] }); torch = true; } } catch (e) {}
    const lock = async () => { try { const caps = track.getCapabilities ? track.getCapabilities() : {}; const adv = {}; if ((caps.exposureMode || []).includes("manual")) adv.exposureMode = "manual"; if ((caps.whiteBalanceMode || []).includes("manual")) adv.whiteBalanceMode = "manual"; if ((caps.focusMode || []).includes("manual")) adv.focusMode = "manual"; if (Object.keys(adv).length) await track.applyConstraints({ advanced: [adv] }); } catch (e) {} };
    setTimeout(lock, 2000);
    let front = null;
    if (!torch) {
      st.insertAdjacentHTML("beforebegin", `<div class="note-card" id="nofl"><p class="small">Your browser can't turn on the flash. Use the front camera with the screen as the light, or hold the back camera toward a bright lamp.</p><button class="btn sm" id="front">Use the screen as the light</button></div>`);
      $("#front", sh).onclick = async () => { try { await open("user"); } catch (e) { return; } setTimeout(lock, 2000);
        const w = document.createElement("div"); w.className = "hr-white"; w.innerHTML = `<p>Cover the <b>front camera</b> (top of the screen) with your fingertip. Keep the screen bright.</p><b id="wbpm">--</b><span id="wst">Starting…</span><button class="btn ghost" id="wx">Stop</button>`; document.body.appendChild(w);
        $("#wx", w).onclick = () => { w.remove(); stop(); }; front = w; const nf = $("#nofl", sh); if (nf) nf.remove(); T.length = R.length = G.length = ests.length = 0; t0 = 0; };
    }
    const c = document.createElement("canvas"), cx = c.getContext("2d", { willReadFrequently: true }); c.width = 48; c.height = 36;
    const T = [], R = [], G = [], ests = []; let t0 = 0, lastEst = 0, lastBeat = 0, cur = null, moved = 0;
    const frame = (now) => {
      if (stopped || v.readyState < 2) return;
      const vw = v.videoWidth, vh = v.videoHeight; cx.drawImage(v, vw * 0.25, vh * 0.25, vw * 0.5, vh * 0.5, 0, 0, 48, 36);
      const d = cx.getImageData(0, 0, 48, 36).data, n = d.length / 4; let r = 0, gg = 0, b = 0, r2 = 0;
      for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; r2 += d[i] * d[i]; } r /= n; gg /= n; b /= n; const sd = Math.sqrt(Math.max(0, r2 / n - r * r));
      const t = now / 1000;
      if (front) { const wb = front.querySelector("#wbpm"), ws = front.querySelector("#wst"); if (!front.isConnected) front = null; else { wb.textContent = out.textContent; ws.textContent = st.textContent; } }
      if (!P.fingerOn(r, gg, b, sd)) { st.textContent = "Cover the camera and the flash completely with your fingertip."; if (kind !== "hrr") { T.length = R.length = G.length = ests.length = 0; t0 = 0; tb.style.width = "0%"; } qb.style.width = "0%"; return; }
      if (!t0) t0 = t; T.push(t); R.push(r); G.push(gg); const el = t - t0;
      if (el < 2) { st.textContent = "Hold still…"; return; }
      tb.style.width = Math.min(100, el / C.dur * 100) + "%";
      const shaky = moves.some((m) => m > t - 8 && m <= t + 0.1);
      if (t - lastEst > 0.5 && el > 8) { lastEst = t; cur = P.estimate(T, R, G, 8);
        if (cur) { cur.at = el; cur.moved = shaky; if (shaky) moved++; ests.push(cur);
          qb.style.width = Math.round(cur.q * 100) + "%"; qb.style.background = shaky ? "var(--tomato)" : cur.q > 0.6 ? "var(--green)" : cur.q > 0.35 ? "var(--yolk)" : "var(--tomato)"; if (cur.q >= 0.35 && !shaky) out.textContent = Math.round(cur.bpm);
          const y = Array.from(cur.y.slice(-150)), mn = Math.min(...y), mx = Math.max(...y); g.clearRect(0, 0, 600, 150); g.strokeStyle = "#E4533A"; g.lineWidth = 4; g.beginPath(); y.forEach((val, i) => { const X = i / (y.length - 1) * 600, Y = 140 - (val - mn) / (mx - mn || 1) * 130; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.stroke(); } }
      if (cur && cur.q >= 0.35 && t - lastBeat > 60 / cur.bpm) { lastBeat = t; hh.classList.remove("beat"); void hh.offsetWidth; hh.classList.add("beat"); }
      st.textContent = shaky ? "The phone moved: keep your hand resting still." : el < 8 ? "Finding your pulse…" : cur && cur.q < 0.35 ? "Weak signal: keep still and press a little lighter." : `Measuring… ${Math.max(0, Math.ceil(C.dur - el))} s`;
      if (el >= C.dur) { stop(); if (front) setTimeout(() => front && front.remove(), 2500); finish(P, T, R, G, ests, t0); }
    };
    const finish = (P, T, R, G, ests, t0) => {
      const clean = ests.filter((e) => !e.moved), s = P.summarize(clean), res = $("#res", sh);
      // beat-by-beat, from whichever color channel the estimates preferred
      const ch = med(clean.map((e) => e.ch === "g" ? 1 : 0)) ? G : R, bt = P.beats(T, ch, s ? s.bpm : 75).filter((x) => !moves.some((m) => Math.abs(m - x) < 1.5));
      const iv = P.intervals(bt), beatHR = iv.ibi.length >= 8 ? 60 / (iv.ibi.reduce((a, x) => a + x, 0) / iv.ibi.length) : null;
      const agree = s && beatHR && Math.abs(beatHR - s.bpm) <= 5, sure = s && s.confident && (agree || !beatHR);
      if (!s && kind !== "hrr") { st.textContent = moved > 3 ? "Too much movement. Rest your hand and arm on a table and try again." : "Couldn't get a steady pulse. Rest your hand on a table, cover the flash fully, and try again."; out.textContent = "--"; return; }
      const conf = sure ? "" : `<p class="small"><b>Rough reading.</b> The three methods didn't fully agree${moved > 2 ? " and the phone moved" : ""}. Try again, keeping completely still.</p>`;
      if (kind === "hr") { const bpm = agree ? Math.round((s.bpm + beatHR) / 2) : s.bpm; out.textContent = bpm; keep("hr", bpm, bpm + " bpm", { sure });
        st.textContent = ""; res.innerHTML = conf + `<p class="small">${bpm < 60 ? "Below 60 is common for fit people at rest." : bpm <= 100 ? "In the typical resting range (60–100)." : "Above the typical resting range. Sit for 5 minutes and try again."}</p>`; }
      if (kind === "hrv") { const r = P.rmssd(iv.ibi);
        if (!r || iv.kept < 0.8) { st.textContent = "Too many beats were unclear to time them. Keep still and try again; heart rate: " + s.bpm + " bpm."; keep("hr", s.bpm, s.bpm + " bpm", { sure }); redraw(); return; }
        const v2 = Math.round(r); out.textContent = Math.round(beatHR || s.bpm); keep("hrv", v2, v2 + " ms RMSSD", { hr: Math.round(beatHR || s.bpm), beats: iv.ibi.length }); st.textContent = "";
        const typ = ageOf() < 30 ? [25, 75] : ageOf() < 50 ? [18, 55] : [12, 40];
        res.innerHTML = `<div class="res-big"><b>${v2} ms</b><span>RMSSD from ${iv.ibi.length} beats</span></div><p class="small">Typical for your age: about ${typ[0]}–${typ[1]} ms, but people vary a lot, so compare with your own past readings. A morning reading well below your usual can mean poor sleep, stress, illness or hard training. (A phone camera times beats to about ±10 ms, so readings under ~15 ms are rough.)</p>${conf}`; }
      if (kind === "hrr") { const at = (a, b) => { const xs = bt.filter((x) => x - t0 >= a && x - t0 <= b), ib = P.intervals(xs).ibi; if (ib.length >= 4) return 60 / (ib.reduce((p, x) => p + x, 0) / ib.length);
          const e = ests.filter((x) => !x.moved && x.q >= 0.35 && x.at >= a + 4 && x.at <= b + 4).map((x) => x.bpm); return med(e); };
        const h0 = at(2, 12), h1 = at(58, 68);
        if (!h0 || !h1) { st.textContent = "Couldn't read your pulse at both the start and the 1-minute mark. Keep your fingertip on for the full 75 seconds and try again."; return; }
        const drop = Math.round(h0 - h1); out.textContent = Math.round(h1); keep("hrr", drop, drop + " bpm drop in 1 min", { from: Math.round(h0), to: Math.round(h1) }); st.textContent = "";
        res.innerHTML = `<div class="res-big"><b>−${drop} bpm</b><span>${Math.round(h0)} → ${Math.round(h1)} bpm after 1 minute</span></div><p class="small">${drop >= 25 ? "Excellent recovery." : drop >= 18 ? "Good recovery." : drop >= 12 ? "Normal recovery." : "Slower than typical (12 or more). Fitness training usually speeds it up; if you also feel unwell, mention it to a doctor."} Measured from when your finger was on the camera, so a few seconds after you stopped.</p>${conf}`; }
      if (kind === "step") { const xs = bt.filter((x) => x - t0 >= 5 && x - t0 <= 20), ib = P.intervals(xs).ibi, hr = ib.length >= 6 ? 60 / (ib.reduce((p, x) => p + x, 0) / ib.length) : s && s.bpm;
        if (!hr) { st.textContent = "Couldn't read your pulse right after stepping. Try again with your hand braced on the railing."; return; }
        const sex = sexOf(), vo2 = sex === "male" ? 111.33 - 0.42 * hr : 65.81 - 0.1847 * hr, v1 = Math.round(vo2 * 10) / 10; out.textContent = Math.round(hr);
        keep("step", v1, v1 + " VO₂max", { hr: Math.round(hr) }); st.textContent = "";
        const band = vo2Band(v1, sex, ageOf());
        res.innerHTML = `<div class="res-big"><b>${v1}</b><span>estimated VO₂max (ml/kg/min) · recovery pulse ${Math.round(hr)} bpm</span></div><p class="small">${band}. From the Queens College step test (McArdle, 1972): your pulse 5–20 s after 3 minutes of stepping at ${sex === "male" ? 24 : 22} steps a minute. It's best for comparing yourself over time.</p>${conf}`; }
      redraw();
    };
    const loop = () => { if (stopped) return; if (v.requestVideoFrameCallback) v.requestVideoFrameCallback((now) => { frame(now); loop(); }); else requestAnimationFrame((now) => { frame(now); loop(); }); };
    loop();
  });
  const stop = () => { stopped = true; if (motionOn) window.removeEventListener("devicemotion", onMove); if (track && track.readyState === "live") track.applyConstraints({ advanced: [{ torch: false }] }).catch(() => {}); if (stream) stream.getTracks().forEach((t) => t.stop()); };
  const obs = new MutationObserver(() => { if (!document.querySelector("#wave")) { stop(); stopBeat(); obs.disconnect(); } }); obs.observe(document.body, { childList: true });
}
// VO2max bands (ACSM-style, ml/kg/min) by sex and age
function vo2Band(v, sex, age) { const T = sex === "male" ? [[29, 38, 44, 51], [39, 35, 41, 48], [49, 33, 39, 45], [59, 30, 36, 42], [200, 26, 32, 38]] : [[29, 32, 37, 43], [39, 30, 35, 41], [49, 28, 33, 38], [59, 25, 30, 35], [200, 22, 27, 31]];
  const r = T.find((x) => age <= x[0]); return v >= r[3] ? "Excellent for your age" : v >= r[2] ? "Good for your age" : v >= r[1] ? "Fair for your age" : "Below average for your age"; }
// the timed exercise before a recovery or step test (with a metronome for the step test)
let beatTimer = null, actx = null; const stopBeat = () => { if (beatTimer) clearInterval(beatTimer); beatTimer = null; };
function preExercise(box, kind) {
  return new Promise((done) => {
    const C = PCFG[kind], spm = kind === "step" ? (sexOf() === "male" ? 96 : 88) : 0;
    box.innerHTML = `<div class="pre"><div class="pre-dot" id="pd">${kind === "step" ? "Up" : "Go"}</div><b class="big-num" id="pt">${Math.floor(C.pre / 60)}:${String(C.pre % 60).padStart(2, "0")}</b>
      <p class="small center" id="pst">${kind === "step" ? `Step on each beat: up, up, down, down (${spm} beats a minute).` : "Exercise hard until the timer ends."}</p>
      ${kind === "step" ? `<label class="small row-i"><input type="checkbox" id="snd" checked> Click sound</label>` : ""}<button class="btn big" id="pgo">Start</button></div>`;
    $("#pgo", box).onclick = () => { $("#pgo", box).remove(); const t0 = performance.now(); let n = 0;
      if (spm) { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {}
        const labels = ["Up", "Up", "Down", "Down"]; beatTimer = setInterval(() => { const pd = $("#pd", box); if (!pd) return stopBeat(); pd.textContent = labels[n % 4]; pd.classList.remove("on"); void pd.offsetWidth; pd.classList.add("on"); n++;
          if (actx && $("#snd", box) && $("#snd", box).checked) { const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = n % 4 === 1 ? 1100 : 800; g.gain.setValueAtTime(0.25, actx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + 0.08); o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + 0.09); } }, 60000 / spm); }
      const tick = () => { const el = (performance.now() - t0) / 1000, left = Math.max(0, Math.ceil(C.pre - el)), pt = $("#pt", box); if (!pt) { stopBeat(); return done(false); }
        pt.textContent = Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0");
        if (el >= C.pre) { stopBeat(); if (navigator.vibrate) navigator.vibrate(400); box.innerHTML = `<p class="note-card center"><b>Stop! Fingertip on the camera now.</b></p>`; return done(true); } requestAnimationFrame(tick); };
      tick(); };
  });
}
// the classic way: feel your pulse at the wrist or neck and count for 30 seconds
function manualPulse(sh, redraw) {
  sheet(`<h3>Count it yourself</h3><p class="small">Put two fingers on the inside of your wrist below the thumb (or the side of your neck). Tap Start and count every beat until the timer ends.</p><div class="big-num" id="mt">0:30</div><button class="btn big" id="ms">Start</button><div id="mi" hidden><p class="small">How many beats did you count?</p><input class="search" id="mn" inputmode="numeric" placeholder="e.g. 36"><button class="btn big" id="mk">Save</button></div><button class="btn ghost" data-close>Close</button>`, (s2, close) => {
    $("#ms", s2).onclick = () => { $("#ms", s2).remove(); const t0 = performance.now(); const tick = () => { const left = Math.max(0, 30 - Math.floor((performance.now() - t0) / 1000)), el = $("#mt", s2); if (!el) return; el.textContent = "0:" + String(left).padStart(2, "0");
      if (left <= 0) { if (navigator.vibrate) navigator.vibrate(300); $("#mi", s2).hidden = false; return; } requestAnimationFrame(tick); }; tick(); };
    $("#mk", s2).onclick = () => { const n = +$("#mn", s2).value; if (!(n >= 15 && n <= 110)) return toast("Enter the number of beats you counted"); const bpm = n * 2; keep("hr", bpm, bpm + " bpm", { manual: true, sure: true }); toast(bpm + " bpm saved"); close(); redraw(); };
  });
}
function draw(g, s) { const w = g.canvas.width, h = g.canvas.height; g.clearRect(0, 0, w, h); if (s.length < 2) return; const mn = Math.min(...s), mx = Math.max(...s) || 1;
  g.strokeStyle = "#E4533A"; g.lineWidth = 4; g.beginPath(); s.forEach((v, i) => { const x = i / (s.length - 1) * w, y = h - 10 - (v - mn) / (mx - mn || 1) * (h - 20); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); }

// ---------------------------------------------------------------- motion tests
async function motionOK(quiet) { const D = window.DeviceMotionEvent; if (D && typeof D.requestPermission === "function") { try { return (await D.requestPermission()) === "granted"; } catch (e) { return false; } } return !!D && ("ondevicemotion" in window); }
// breathing: the chest lifts the phone. 60 s, then a 6–42 /min band-pass and two counting methods that must agree (ppg.js slowRate)
async function breathing(redraw) {
  if (!(await motionOK())) return toast("Motion sensors aren't available or were blocked");
  let on = true, t0 = 0, lp = null; const sig = [], ts = [], DUR = 60;
  const h = (e) => { const a = e.accelerationIncludingGravity; if (!a || a.z == null) return; const now = performance.now() / 1000; if (!t0) t0 = now; lp = lp == null ? a.z : lp + 0.3 * (a.z - lp); sig.push(lp); ts.push(now); };
  sheet(`<h3>Breathing rate</h3><p class="small">Lie on your back, set the phone flat on your chest (screen up), and breathe normally. Don't talk. 60 seconds.</p><canvas id="wave" width="600" height="160" class="wave"></canvas><div class="big-num" id="br">--</div><p class="small muted center" id="st">Starting…</p><button class="btn ghost" data-close>Close</button>`, (sh) => {
    window.addEventListener("devicemotion", h);
    const g = $("#wave", sh).getContext("2d"), st = $("#st", sh);
    const loop = async () => { if (!on || !document.querySelector("#br")) { window.removeEventListener("devicemotion", h); return; }
      const el = t0 ? performance.now() / 1000 - t0 : 0; st.textContent = el < DUR ? `Measuring… ${Math.ceil(DUR - el)} s` : "Done"; draw(g, sig.slice(-600));
      if (el >= DUR) { on = false; window.removeEventListener("devicemotion", h); const P = await import("../ppg.js"), r = P.slowRate(ts, sig);
        if (r && r.amp > 0.002 && r.q > 0.3) { const v = Math.round(r.rate); $("#br", sh).textContent = v + " /min"; keep("breath", v, v + " breaths/min"); st.textContent = (r.q < 0.6 ? "Rough reading. " : "") + (v >= 12 && v <= 20 ? "In the typical resting range (12–20)." : "Outside the typical 12–20 range. Relax and try again."); redraw(); }
        else st.textContent = "Couldn't see clear breaths. Make sure the phone lies flat on your chest and you're still."; return; }
      requestAnimationFrame(loop); };
    loop();
  });
}
// balance: single-leg stance, sway measured as the jiggle of the phone held flat against the chest
async function balance(redraw) {
  if (!(await motionOK())) return toast("Motion sensors aren't available or were blocked");
  sheet(`<h3>Balance</h3><ol class="hr-how"><li>Stand near a wall or counter in case you wobble. Shoes off.</li><li>Hold the phone flat against your chest with both hands.</li><li>Lift one foot when it says go. If the foot touches down, tap the screen.</li></ol>
    <div class="bal" id="bal"><div class="bal-ring"><i id="bdot"></i></div><b class="big-num" id="bt">--</b><p class="small center" id="bst">Left leg first.</p></div><button class="btn big" id="bgo">Start: left leg</button><div id="bres"></div><button class="btn ghost" data-close>Close</button>`, (sh) => {
    const res = []; let leg = 0;
    const run = () => { $("#bgo", sh).hidden = true; const xs = [], ys = []; let t0 = 0, on = true, touched = null, ready = performance.now() + 3000;
      const h = (e) => { const a = e.accelerationIncludingGravity; if (!a || a.x == null || performance.now() < ready) return; if (!t0) t0 = performance.now(); xs.push(a.x); ys.push(a.y); };
      window.addEventListener("devicemotion", h); const pad = $("#bal", sh); pad.onclick = () => { if (t0 && !touched) touched = (performance.now() - t0) / 1000; };
      const loop = () => { if (!on || !document.querySelector("#bt")) { window.removeEventListener("devicemotion", h); return; }
        if (!t0) { $("#bt", sh).textContent = Math.ceil((ready - performance.now()) / 1000) || "Go"; $("#bst", sh).textContent = "Get ready…"; return requestAnimationFrame(loop); }
        const el = (performance.now() - t0) / 1000, n = xs.length; $("#bt", sh).textContent = Math.max(0, Math.ceil(30 - el)); $("#bst", sh).textContent = (leg ? "Right" : "Left") + " leg up. Stay as still as you can.";
        if (n > 5) { const mx = xs.slice(-20).reduce((a, b) => a + b, 0) / Math.min(20, n), my = ys.slice(-20).reduce((a, b) => a + b, 0) / Math.min(20, n), dot = $("#bdot", sh); dot.style.transform = `translate(${Math.max(-60, Math.min(60, mx * 40))}px, ${Math.max(-60, Math.min(60, -my * 40))}px)`; }
        if (el >= 30 || touched) { on = false; window.removeEventListener("devicemotion", h);
          // sway: how far the tilt wanders, after removing the slow lean (SD of the 1-second-smoothed signal around its 5-second average)
          const sw = (a) => { const k = 25, out = []; for (let i = k; i < a.length; i++) { const m1 = a.slice(i - k, i).reduce((p, x) => p + x, 0) / k; out.push(m1); } const m = out.reduce((p, x) => p + x, 0) / (out.length || 1); return Math.sqrt(out.reduce((p, x) => p + (x - m) ** 2, 0) / (out.length || 1)); };
          const sway = Math.hypot(sw(xs), sw(ys)), held = touched || 30, score = Math.round(Math.max(0, Math.min(100, (held / 30) * (100 - sway * 260))));
          res.push({ held, sway, score }); leg++;
          if (leg < 2) { $("#bst", sh).textContent = `Left leg: ${score}/100${touched ? ` (touched down at ${held.toFixed(0)} s)` : ""}. Now the right leg.`; const b = $("#bgo", sh); b.hidden = false; b.textContent = "Start: right leg"; b.onclick = run; return; }
          const avg = Math.round((res[0].score + res[1].score) / 2); keep("balance", avg, avg + "/100 balance", { legs: res.map((r) => r.score) }); $("#bt", sh).textContent = avg + "/100";
          const age = ageOf(), norm = age < 40 ? 43 : age < 50 ? 40 : age < 60 ? 37 : age < 70 ? 27 : 15;
          $("#bst", sh).textContent = ""; $("#bres", sh).innerHTML = `<p class="small">Left ${res[0].score} · Right ${res[1].score}${Math.abs(res[0].score - res[1].score) > 15 ? ". A big difference between legs is worth working on" : ""}. Being able to stand 30 s on each leg is a good sign; most adults under ${age < 60 ? "60" : "70"} can stand eyes-open well past that (about ${norm} s on average for your age).</p>`; redraw(); return; }
        requestAnimationFrame(loop); };
      loop(); };
    $("#bgo", sh).onclick = run;
  });
}
// walk: 6 minutes as far as you can on a flat path; steps from the motion sensor and distance from GPS when it's accurate
async function walk(redraw) {
  const mot = await motionOK();
  sheet(`<h3>6-minute walk</h3><ol class="hr-how"><li>Go outside or to a long hallway. Wear comfortable shoes.</li><li>Walk as fast as you comfortably can (no running) for 6 minutes. Keep the phone in your pocket or hand.</li><li>You can slow down or rest if you need to.</li></ol>
    <div class="walk"><b class="big-num" id="wt">6:00</b><div class="stat-grid three"><div><b id="ws">0</b><span>steps</span></div><div><b id="wd">--</b><span>meters</span></div><div><b id="wc">--</b><span>steps/min</span></div></div><p class="small center" id="wst"></p></div><button class="btn big" id="wgo">Start</button><div id="wres"></div><button class="btn ghost" data-close>Close</button>`, (sh) => {
    $("#wgo", sh).onclick = async () => { $("#wgo", sh).remove(); const P = await import("../ppg.js"); const ts = [], mg = [], pts = []; let t0 = performance.now(), on = true, gid = null;
      const h = (e) => { const a = e.accelerationIncludingGravity; if (!a || a.x == null) return; ts.push(performance.now() / 1000); mg.push(Math.hypot(a.x, a.y, a.z)); };
      if (mot) window.addEventListener("devicemotion", h);
      if (navigator.geolocation) gid = navigator.geolocation.watchPosition((p) => { if (p.coords.accuracy <= 20) pts.push([p.coords.latitude, p.coords.longitude, p.coords.accuracy]); }, () => {}, { enableHighAccuracy: true, maximumAge: 0 });
      let wl = null; try { wl = await navigator.wakeLock.request("screen"); } catch (e) {}
      // add up the path, moving on from a point only once we're clearly past GPS jitter
      const dist = () => { if (!pts.length) return 0; let d = 0, an = pts[0]; for (let i = 1; i < pts.length; i++) { const s = hav(an, pts[i]); if (s > Math.max(5, (an[2] + pts[i][2]) / 2)) { d += s; an = pts[i]; } } return d; };
      const stride = () => ((S.answers.members[0] || {}).heightIn || 66) * 2.54 / 100 * 0.415;
      let lastCount = 0, lastAt = 0;
      const loop = () => { if (!on || !document.querySelector("#wt")) { cleanup(); return; } const el = (performance.now() - t0) / 1000, left = Math.max(0, 360 - el);
        $("#wt", sh).textContent = Math.floor(left / 60) + ":" + String(Math.floor(left % 60)).padStart(2, "0");
        if (el - lastAt > 3) { lastAt = el; lastCount = mot ? P.steps(ts, mg) : 0; $("#ws", sh).textContent = lastCount; $("#wc", sh).textContent = el > 20 ? Math.round(lastCount / el * 60) : "--"; const d = dist(); $("#wd", sh).textContent = d > 10 ? Math.round(d) : lastCount ? "~" + Math.round(lastCount * stride()) : "--"; }
        if (el >= 360) { on = false; cleanup(); if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
          const st = mot ? P.steps(ts, mg) : 0, g = dist(), m = g > 100 ? Math.round(g) : Math.round(st * stride()), src = g > 100 ? "GPS" : "your steps × stride";
          if (!m) { $("#wst", sh).textContent = "We couldn't measure the walk (no motion sensor or GPS). Try outdoors with location on."; return; }
          keep("walk", m, m + " m in 6 min", { steps: st });
          // reference: Enright & Sherrill (1998) healthy-adult equation
          const M = S.answers.members[0] || {}, cm = (M.heightIn || 66) * 2.54, kg = (M.weightLb || 160) * 0.4536, ref = sexOf() === "male" ? 7.57 * cm - 5.02 * ageOf() - 1.76 * kg - 309 : 2.11 * cm - 2.29 * kg - 5.78 * ageOf() + 667;
          $("#wres", sh).innerHTML = `<div class="res-big"><b>${m} m</b><span>${st} steps · measured by ${src}</span></div><p class="small">That's ${Math.round(m / ref * 100)}% of the typical distance for someone your age, height and weight (${Math.round(ref)} m, Enright 1998). Over 100% is above average.</p>`; redraw(); return; }
        requestAnimationFrame(loop); };
      const cleanup = () => { window.removeEventListener("devicemotion", h); if (gid != null) navigator.geolocation.clearWatch(gid); if (wl) wl.release().catch(() => {}); };
      loop(); };
  });
}
// tapping: alternate between two targets as fast as you can for 10 s (a standard motor-speed test)
function tapping(redraw) {
  sheet(`<h3>Tapping speed</h3><p class="small">Use one index finger. Tap the two circles in turn, left-right-left-right, as fast as you can for 10 seconds.</p>
    <div class="taps"><button class="tapb" id="ta">L</button><button class="tapb" id="tb2">R</button></div><div class="big-num" id="tn">0</div><p class="small center" id="tst">Starts on your first tap.</p><button class="btn ghost" data-close>Close</button>`, (sh) => {
    const times = []; let t0 = 0, next = "ta", done = false, wrong = 0;
    const hit = (id) => (e) => { e.preventDefault(); if (done) return; const now = performance.now(); if (!t0) { t0 = now; tick(); } if (id !== next) { wrong++; return; } times.push(now); next = next === "ta" ? "tb2" : "ta"; $("#tn", sh).textContent = times.length;
      $("#ta", sh).classList.toggle("on", next === "ta"); $("#tb2", sh).classList.toggle("on", next === "tb2"); };
    $("#ta", sh).onpointerdown = hit("ta"); $("#tb2", sh).onpointerdown = hit("tb2"); $("#ta", sh).classList.add("on");
    const tick = () => { if (!document.querySelector("#tn")) return; const el = (performance.now() - t0) / 1000; $("#tst", sh).textContent = el < 10 ? `${Math.ceil(10 - el)} s` : "";
      if (el >= 10) { done = true; const n = times.filter((t) => t - t0 <= 10000).length, iv = times.slice(1).map((t, i) => t - times[i]), m = iv.reduce((a, b) => a + b, 0) / (iv.length || 1), cv = Math.sqrt(iv.reduce((a, b) => a + (b - m) ** 2, 0) / (iv.length || 1)) / (m || 1);
        const rate = Math.round(n / 10 * 10) / 10; keep("tap", rate, rate + " taps/s", { even: Math.round((1 - cv) * 100), wrong });
        $("#tn", sh).textContent = rate + "/s"; $("#tst", sh).textContent = `${n} taps · rhythm ${Math.round(Math.max(0, 1 - cv) * 100)}% even${wrong ? ` · ${wrong} missed targets` : ""}. Most adults manage 4–7 taps a second.`; redraw(); return; }
      requestAnimationFrame(tick); };
  });
}
// reaction: the time from the green frame actually reaching the screen to your touch (pointerdown, not click, which adds delay); median of 7, the first try is practice
function reaction(redraw) {
  let tries = [], state = "wait", t = 0, tm, n = 0;
  sheet(`<h3>Reaction time</h3><button class="react" id="pad">Tap to start</button><p class="small muted center" id="st">7 tries; the first is practice. Don't tap early.</p><button class="btn ghost" data-close>Close</button>`, (sh) => {
    const pad = $("#pad", sh), st = $("#st", sh);
    const arm = () => { state = "armed"; pad.className = "react red"; pad.textContent = "Wait for green…"; tm = setTimeout(() => { pad.className = "react green"; pad.textContent = "TAP!";
      requestAnimationFrame(() => requestAnimationFrame((ts) => { t = ts; state = "go"; })); }, 1500 + Math.random() * 3000); };   // timed from the frame that shows the green
    pad.onpointerdown = (e) => { e.preventDefault();
      if (state === "wait") return arm();
      if (state === "armed") { clearTimeout(tm); pad.className = "react"; pad.textContent = "Too early! Tap to retry"; state = "wait"; return; }
      if (state === "go") { const ms = Math.round(e.timeStamp && e.timeStamp > t ? e.timeStamp - t : performance.now() - t); n++; if (n > 1) tries.push(ms); st.textContent = (n === 1 ? "Practice: " + ms + " ms. " : "") + tries.map((x) => x + " ms").join(" · ");
        if (tries.length >= 6) { const m = Math.round(med(tries)); pad.className = "react"; pad.textContent = m + " ms"; state = "done"; keep("react", m, m + " ms", { tries });
          st.textContent = `Median of 6: ${m} ms. ${m < 250 ? "Quick." : m < 320 ? "Typical for adults." : "On the slow side; tiredness, caffeine and screen lag all matter."}`; redraw(); }
        else { pad.className = "react"; pad.textContent = ms + " ms · tap for next"; state = "wait"; } }
    };
  });
}
async function steadiness(redraw) {
  if (!(await motionOK())) return toast("Motion sensors aren't available or were blocked");
  const xs = []; let t0 = 0, on = true;
  const h = (e) => { const a = e.acceleration; if (!a || a.x == null) return; if (!t0) t0 = performance.now(); if (performance.now() - t0 > 1500) xs.push(Math.hypot(a.x, a.y, a.z)); };
  sheet(`<h3>Hand steadiness</h3><p class="small">Hold the phone out at arm's length in one hand, arm straight, and keep it as still as you can.</p><div class="big-num" id="sv">--</div><p class="small muted center" id="st">Starting…</p><button class="btn ghost" data-close>Close</button>`, (sh) => {
    window.addEventListener("devicemotion", h);
    const loop = () => { if (!on || !document.querySelector("#sv")) { window.removeEventListener("devicemotion", h); return; } const el = t0 ? (performance.now() - t0) / 1000 : 0; $("#st", sh).textContent = el < 11.5 ? `Hold still… ${Math.ceil(11.5 - el)} s` : "Done";
      if (el >= 11.5) { on = false; window.removeEventListener("devicemotion", h); const rms = Math.sqrt(xs.reduce((a, v) => a + v * v, 0) / Math.max(1, xs.length)), score = Math.max(0, Math.min(100, Math.round(100 - rms * 120)));
        $("#sv", sh).textContent = score + "/100"; keep("steady", score, score + "/100 steady"); $("#st", sh).textContent = score > 80 ? "Rock steady." : score > 55 ? "Pretty steady." : "Lots of shake. Coffee, cold or tired arms all add to it."; redraw(); return; }
      requestAnimationFrame(loop); };
    loop();
  });
}

// ---------------------------------------------------------------- connect: watch, Apple Health, runs
function sync(box, redraw) {
  const im = S.health.imported;
  const native = isNative(), L = workouts().slice().reverse(), wkMin = L.filter((w) => w.at > Date.now() - 7 * 864e5).reduce((a, w) => a + w.sec / 60, 0);
  box.innerHTML = `${hasWatch() ? `<section class="card"><div class="card-h"><b class="row-i">${icon("activity", 18)} Apple Watch</b><span class="pill" id="wst">checking</span></div><p class="small" id="wtx">Track workouts with heart rate, tick off your daily list and see what's left today from your wrist.</p></section>` : native ? "" : `<section class="card"><div class="card-h"><b class="row-i">${icon("activity", 18)} Smartwatch</b><span class="pill">with the app</span></div><p class="small">Apple Watch tracking (workouts, heart rate and your daily list) comes with the iPhone app.</p></section>`}
    ${hasWatch() || L.length ? `<section class="card"><div class="card-h"><b class="row-i">${icon("dumbbell", 18)} Workouts</b><span class="small muted">${Math.round(wkMin)} min in 7 days</span></div>${L.length ? L.slice(0, 12).map((w) => `<div class="wko"><span><b>${esc(w.name)}</b><em>${new Date(w.at).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })} · ${Math.round(w.sec / 60)} min · ${w.kcal} cal${w.hr ? ` · ${w.hr} bpm` : ""}${w.m > 50 ? ` · ${(w.m / 1609.344).toFixed(2)} mi` : ""}</em></span><button class="round sm" data-wx="${esc(w.id)}" aria-label="Remove">${icon("x", 14)}</button></div>`).join("") : `<p class="small muted">Workouts you finish on the watch show up here. They stay on this phone.</p>`}</section>` : ""}
    <section class="card"><div class="card-h"><b class="row-i">${icon("heart-pulse", 18)} Apple Health</b></div><p class="small">On your iPhone: Health app → your picture → <b>Export All Health Data</b>. Open the zip in Files (tap it to unzip), then pick <b>export.xml</b> here.</p>
      <label class="btn ghost file">Choose export.xml<input type="file" id="ah" accept=".xml,text/xml"></label><p class="small muted" id="ahs"></p></section>
    <section class="card"><div class="card-h"><b class="row-i">${icon("footprints", 18)} Runs (Nike Run Club, Strava, Garmin)</b></div><p class="small">Pick a <b>.gpx</b> run file (export it from Strava or Garmin, or from Nike Run Club through a sync app).</p>
      <label class="btn ghost file">Choose a .gpx file<input type="file" id="gpx" accept=".gpx,application/gpx+xml"></label></section>
    ${im ? `<section class="card"><div class="card-h"><b>Imported</b><span class="small muted">${new Date(im.at).toLocaleDateString()}</span></div>
      <div class="stat-grid">${im.steps != null ? `<div><b>${Math.round(im.steps).toLocaleString()}</b><span>avg steps/day (30 d)</span></div>` : ""}${im.weight != null ? `<div><b>${im.weight.toFixed(1)} lb</b><span>latest weight</span></div>` : ""}${im.rhr != null ? `<div><b>${Math.round(im.rhr)} bpm</b><span>resting heart rate</span></div>` : ""}${im.active != null ? `<div><b>${Math.round(im.active)}</b><span>active kcal/day (30 d)</span></div>` : ""}</div>
      ${(im.runs || []).length ? `<h3>Runs</h3>${im.runs.slice(-5).reverse().map((r) => `<div class="ln"><span>${new Date(r.at).toLocaleDateString()}</span><span><b>${r.mi.toFixed(2)} mi</b> · ${Math.round(r.min)} min · ${r.pace}</span></div>`).join("")}` : ""}</section>` : ""}`;
  $$("[data-wx]", box).forEach((b) => b.onclick = () => { removeWorkout(b.dataset.wx); redraw(); });
  if (hasWatch()) watchStatus().then((w) => { const p = $("#wst", box); if (!p) return; p.textContent = !w || !w.paired ? "no watch" : w.installed ? "connected" : "not installed"; if (w && w.paired && !w.installed) $("#wtx", box).textContent = "To add it: on your iPhone, open the Watch app, scroll down to Smart Cart and tap Install."; });
  $("#ah", box).onchange = (e) => e.target.files[0] && importHealth(e.target.files[0], $("#ahs", box), redraw);
  $("#gpx", box).onchange = (e) => e.target.files[0] && importGPX(e.target.files[0], redraw);
}
// export.xml can be hundreds of MB: read it in pieces and keep only what's needed
async function importHealth(file, st, redraw) {
  st.textContent = "Reading…"; const since = Date.now() - 30 * 864e5, steps = {}, active = {}; let weight = null, wAt = 0, rhr = null, rAt = 0, read = 0, tail = "";
  const re = /<Record type="HKQuantityTypeIdentifier(StepCount|BodyMass|RestingHeartRate|ActiveEnergyBurned)"[^>]*?unit="([^"]*)"[^>]*?startDate="([^"]+)"[^>]*?value="([^"]+)"/g;
  const reader = file.stream().getReader(), dec = new TextDecoder();
  for (;;) { const { done, value } = await reader.read(); if (done) break; read += value.length; const txt = tail + dec.decode(value, { stream: true }); const cut = txt.lastIndexOf("<Record"); const body = cut > 0 ? txt.slice(0, cut) : txt; tail = cut > 0 ? txt.slice(cut) : "";
    let m; re.lastIndex = 0; while ((m = re.exec(body))) { const [, type, unit, sd, v] = m, t = Date.parse(sd.replace(" ", "T").replace(" ", "")), day = sd.slice(0, 10), val = +v;
      if (type === "StepCount" && t > since) steps[day] = (steps[day] || 0) + val;
      if (type === "ActiveEnergyBurned" && t > since) active[day] = (active[day] || 0) + (unit === "kJ" ? val / 4.184 : val);
      if (type === "BodyMass" && t > wAt) { wAt = t; weight = unit === "kg" ? val * 2.2046 : val; }
      if (type === "RestingHeartRate" && t > rAt) { rAt = t; rhr = val; } }
    st.textContent = `Reading… ${Math.round(read / file.size * 100)}%`; }
  const avg = (o) => { const v = Object.values(o); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  S.health.imported = Object.assign(S.health.imported || {}, { at: Date.now(), steps: avg(steps), active: avg(active), weight, rhr });
  if (weight) { S.answers.members[0].weightLb = Math.round(weight); if (!S.weights.length || S.weights[S.weights.length - 1].lb !== +weight.toFixed(1)) S.weights.push({ day: new Date(wAt).toISOString().slice(0, 10), lb: +weight.toFixed(1) }); S.weights.sort((a, b) => a.day.localeCompare(b.day)); } save(); toast("Apple Health imported"); redraw();
}
async function importGPX(file, redraw) {
  const doc = new DOMParser().parseFromString(await file.text(), "application/xml"), pts = [...doc.getElementsByTagName("trkpt")].map((p) => [+p.getAttribute("lat"), +p.getAttribute("lon"), Date.parse((p.getElementsByTagName("time")[0] || {}).textContent)]);
  if (pts.length < 2) return toast("No track points in that file");
  let m = 0; for (let i = 1; i < pts.length; i++) m += hav(pts[i - 1], pts[i]); const mi = m / 1609.34, min = (pts[pts.length - 1][2] - pts[0][2]) / 60000, pace = min && mi ? `${Math.floor(min / mi)}:${String(Math.round(min / mi % 1 * 60)).padStart(2, "0")}/mi` : "";
  const im = S.health.imported = S.health.imported || { at: Date.now() }; im.runs = (im.runs || []).concat([{ at: pts[0][2] || Date.now(), mi, min: min || 0, pace }]); save(); toast(`Run added: ${mi.toFixed(2)} mi`); redraw();
}
function hav(a, b) { const R = 6371000, r = Math.PI / 180, dl = (b[0] - a[0]) * r, dn = (b[1] - a[1]) * r, x = Math.sin(dl / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); }
