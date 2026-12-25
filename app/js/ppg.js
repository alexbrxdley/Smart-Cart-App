// Heart rate from the camera (photoplethysmography). A fingertip over the lens and flash turns the picture red;
// each heartbeat pushes blood into the fingertip and the picture darkens very slightly. We:
//  1. resample the brightness to an even 30 samples a second (phones deliver frames unevenly),
//  2. band-pass it to 0.7–3.5 Hz (42–210 bpm) so breathing, drift and flicker drop out,
//  3. use whichever color channel carries the clearer pulse (red often maxes out under the flash; green then works better),
//  4. find the beat period by autocorrelation, taking the shortest strong period so the second bump of each beat isn't counted,
//  5. report the median of many overlapping estimates, with a quality score.
const FS = 30;

// RBJ biquad, run forward then backward (zero phase)
function biquad(x, type, f0, q = 0.7071, fs = FS) {
  const w = 2 * Math.PI * f0 / fs, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q);
  let b0, b1, b2; const a0 = 1 + al, a1 = -2 * c, a2 = 1 - al;
  if (type === "lp") { b0 = (1 - c) / 2; b1 = 1 - c; b2 = (1 - c) / 2; } else { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = (1 + c) / 2; }
  const run = (v) => { const y = new Float64Array(v.length); let x1 = v[0], x2 = v[0], y1 = 0, y2 = 0;
    if (type === "lp") { y1 = y2 = v[0]; }
    for (let i = 0; i < v.length; i++) { const o = (b0 * v[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = v[i]; y2 = y1; y1 = o; y[i] = o; } return y; };
  const f = run(x); return run(f.slice().reverse()).reverse();
}
export function bandpass(x) { return biquad(biquad(Array.from(x), "hp", 0.7), "lp", 3.5); }

// even 30 Hz samples between t0 and t1
export function resample(ts, vs, t0, t1, fs = FS) {
  const n = Math.floor((t1 - t0) * fs), out = new Float64Array(n); let j = 0;
  for (let i = 0; i < n; i++) { const t = t0 + i / fs; while (j < ts.length - 2 && ts[j + 1] < t) j++; const a = ts[j], b = ts[j + 1] ?? a, k = b > a ? Math.max(0, Math.min(1, (t - a) / (b - a))) : 0; out[i] = vs[j] + (vs[Math.min(j + 1, vs.length - 1)] - vs[j]) * k; }
  return out;
}

// beat period by autocorrelation: { bpm, q (0..1) }
export function period(y) {
  const n = y.length; let m = 0; for (const v of y) m += v; m /= n; const z = y.map((v) => v - m);
  let e = 0; for (const v of z) e += v * v; if (!e) return { bpm: 0, q: 0 };
  const lo = Math.floor(FS * 60 / 210), hi = Math.ceil(FS * 60 / 40), ac = [];
  for (let L = 0; L <= hi + 1; L++) { let s = 0; for (let i = 0; i + L < n; i++) s += z[i] * z[i + L]; ac[L] = s / e * n / (n - L); }
  const peaks = []; for (let L = lo; L <= hi; L++) if (ac[L] > ac[L - 1] && ac[L] >= ac[L + 1] && ac[L] > 0) peaks.push(L);
  if (!peaks.length) return { bpm: 0, q: 0 };
  const best = Math.max(...peaks.map((L) => ac[L])); const L = peaks.find((p) => ac[p] >= 0.6 * best); // shortest strong period
  const d = ac[L - 1] - 2 * ac[L] + ac[L + 1], off = d ? 0.5 * (ac[L - 1] - ac[L + 1]) / d : 0;   // sub-sample peak
  return { bpm: 60 * FS / (L + off), q: Math.max(0, Math.min(1, ac[L])) };
}

// beat rate from the spectrum (Hann window, fine DFT over 0.7–3.5 Hz): { bpm, q }
export function spectral(y) {
  const n = y.length; let m = 0; for (const v of y) m += v; m /= n; const z = Array.from(y, (v, i) => (v - m) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (n - 1))));
  let best = 0, bf = 0, tot = 0; const P = [];
  for (let f = 0.7; f <= 3.5; f += 0.01) { let re = 0, im = 0; for (let i = 0; i < n; i++) { const a = 2 * Math.PI * f * i / FS; re += z[i] * Math.cos(a); im -= z[i] * Math.sin(a); } const p = re * re + im * im; P.push([f, p]); tot += p; if (p > best) { best = p; bf = f; } }
  // a strong second bump in each beat (the dicrotic notch) can make the 2x harmonic win: prefer the half rate when it is nearly as strong
  const near = (f) => P.reduce((mx, [g, p]) => Math.abs(g - f) < 0.04 ? Math.max(mx, p) : mx, 0);
  if (bf / 2 >= 0.75 && near(bf / 2) > 0.45 * best && acAt(y, FS / (bf / 2)) > 1.25 * acAt(y, FS / bf)) bf = bf / 2;
  const band = P.reduce((t, [g, p]) => Math.abs(g - bf) < 0.1 || Math.abs(g - 2 * bf) < 0.1 ? t + p : t, 0);
  return { bpm: bf * 60, q: tot ? Math.min(1, band / tot * 1.6) : 0 };
}

// one estimate over the last `win` seconds of raw samples: {t, r, g} arrays
export function estimate(t, r, g, win = 8) {
  const t1 = t[t.length - 1], t0 = t1 - win; if (!t.length || t[0] > t0) return null;
  const k = t.findIndex((x) => x >= t0 - 0.5), T = t.slice(k);
  const cands = [["r", r.slice(k)], ["g", g.slice(k)]].map(([ch, v]) => { const sat = v.filter((x) => x > 250).length / v.length; const y = bandpass(resample(T, v, t0, t1)); const p = fuse(period(y), spectral(y), y); return { ch, y, ...p, q: sat > 0.3 ? p.q * 0.3 : p.q }; });
  const b = cands.sort((a, c) => c.q - a.q)[0]; return b.bpm ? b : null;
}
// two independent estimators must agree; when one reads double (a beat counted twice), the lower one wins
export function fuse(a, b, y) {
  if (!a.bpm) return b.bpm ? { bpm: b.bpm, q: b.q * 0.5 } : a; if (!b.bpm) return { bpm: a.bpm, q: a.q * 0.5 };
  if (Math.abs(a.bpm - b.bpm) <= 7) return { bpm: (a.bpm * a.q + b.bpm * b.q) / (a.q + b.q || 1), q: Math.min(1, (a.q + b.q) / 2 + 0.15) };
  const lo = a.bpm < b.bpm ? a : b, hi = a.bpm < b.bpm ? b : a;
  if (Math.abs(hi.bpm - 2 * lo.bpm) <= 10 && lo.bpm >= 42) {
    // double or half? If the signal repeats about as well after the short period as after the long one, the beats really are that fast
    const r = y ? acAt(y, 60 * FS / hi.bpm) / Math.max(1e-9, acAt(y, 60 * FS / lo.bpm)) : 0;
    return { bpm: r > 0.75 ? hi.bpm : lo.bpm, q: Math.max(a.q, b.q) * 0.7 };
  }
  return a.q >= b.q ? { bpm: a.bpm, q: a.q * 0.45 } : { bpm: b.bpm, q: b.q * 0.45 };
}
// the final reading from a list of estimates: median of the good ones and how much they agree
export function summarize(ests) {
  const good = ests.filter((e) => e && e.q >= 0.35).map((e) => e.bpm).sort((a, b) => a - b);
  if (good.length < 6) return null;
  const med = good[good.length >> 1], iqr = good[Math.floor(good.length * 0.75)] - good[Math.floor(good.length * 0.25)];
  return { bpm: Math.round(med), spread: iqr, n: good.length, confident: iqr <= 6 };
}
// is a fingertip covering the lens? (bright red, little green/blue, an even picture)
// (under a bright flash red saturates and green rises, so the test is "red clearly leads and the picture is even", not a fixed ratio)
export function fingerOn(r, g, b, sd) { return r > 45 && r - g > 18 && r - b > 30 && sd < 45 + r * 0.08; }

function acAt(y, L) { const n = y.length, l = Math.round(L); let m = 0; for (const v of y) m += v; m /= n; let s = 0, e = 0; for (let i = 0; i < n; i++) { const z = y[i] - m; e += z * z; if (i + l < n) s += z * (y[i + l] - m); } return e ? s / e * n / (n - l) : 0; }

// ---------------------------------------------------------------- beat by beat (for HRV and a third heart-rate check)
// Each beat is the steepest rise of the pulse wave (the upstroke, sharper than the peak). Returns beat times in seconds.
export function beats(t, v, bpmHint) {
  const t0 = t[0], t1 = t[t.length - 1], y = bandpass(resample(t, v, t0, t1)), n = y.length; if (n < FS * 5) return [];
  // the camera image darkens as blood arrives, so the upstroke of the pulse is a fall in brightness: flip it
  const d = new Float64Array(n); for (let i = 1; i < n - 1; i++) d[i] = -(y[i + 1] - y[i - 1]) / 2;
  const minGap = Math.round(FS * 60 / Math.min(200, (bpmHint || 90) * 1.45)), out = [];
  let sd = 0; for (const x of d) sd += x * x; sd = Math.sqrt(sd / n);
  for (let i = 2; i < n - 2; i++) {
    if (d[i] > 0.6 * sd && d[i] >= d[i - 1] && d[i] > d[i + 1]) {
      const a = d[i - 1], b = d[i], c = d[i + 1], k = a - 2 * b + c, off = k ? 0.5 * (a - c) / k : 0, ti = t0 + (i + off) / FS;   // sub-sample timing
      if (out.length && (i - out[out.length - 1].i) < minGap) { if (b > out[out.length - 1].h) out[out.length - 1] = { i, t: ti, h: b }; } else out.push({ i, t: ti, h: b }); } }
  return out.map((x) => x.t);
}
// clean beat-to-beat intervals: drop missed or extra beats (more than 20% from the local median), as HRV tools do
export function intervals(bt) {
  const ibi = []; for (let i = 1; i < bt.length; i++) ibi.push(bt[i] - bt[i - 1]);
  const ok = ibi.filter((x, i) => { const w = ibi.slice(Math.max(0, i - 5), i + 6).sort((a, b) => a - b), m = w[w.length >> 1]; return x > 0.3 && x < 1.6 && Math.abs(x - m) <= 0.2 * m; });
  return { ibi: ok, kept: ibi.length ? ok.length / ibi.length : 0 };
}
// RMSSD (ms): how much the time between beats changes from one beat to the next; higher at rest usually means better recovery
export function rmssd(ibi) { if (ibi.length < 10) return null; let s = 0; for (let i = 1; i < ibi.length; i++) s += (ibi[i] - ibi[i - 1]) ** 2; return Math.sqrt(s / (ibi.length - 1)) * 1000; }

// ---------------------------------------------------------------- a slow rhythm from a motion sensor (breathing)
// resample to 10 Hz, band-pass 0.1–0.7 Hz (6–42 breaths a minute), then autocorrelation: { rate per minute, q }
export function slowRate(ts, vs) {
  const fs = 10, t0 = ts[0], t1 = ts[ts.length - 1]; if (t1 - t0 < 15) return null;
  const y = biquad(biquad(Array.from(resample(ts, vs, t0, t1, fs)), "hp", 0.1, 0.7071, fs), "lp", 0.7, 0.7071, fs), n = y.length;
  let m = 0; for (const v of y) m += v; m /= n; const z = y.map((v) => v - m); let e = 0; for (const v of z) e += v * v; if (!e) return null;
  const lo = Math.floor(fs * 60 / 42), hi = Math.min(n - 2, Math.ceil(fs * 60 / 6)), ac = [];
  for (let L = 0; L <= hi + 1; L++) { let s = 0; for (let i = 0; i + L < n; i++) s += z[i] * z[i + L]; ac[L] = s / e * n / (n - L); }
  const pk = []; for (let L = lo; L <= hi; L++) if (ac[L] > ac[L - 1] && ac[L] >= ac[L + 1] && ac[L] > 0) pk.push(L);
  const top = pk.length ? Math.max(...pk.map((L) => ac[L])) : 0, bl = pk.find((L) => ac[L] >= 0.6 * top) || 0, best = bl ? ac[bl] : 0;   // shortest strong period
  // zero-crossing count as a second opinion
  let zc = 0; for (let i = 1; i < n; i++) if (z[i - 1] < 0 && z[i] >= 0) zc++; const zr = zc / (n / fs) * 60;
  if (!bl) return zr >= 6 && zr <= 42 ? { rate: zr, q: 0.3, amp: Math.sqrt(e / n) } : null;
  const ar = 60 * fs / bl; return { rate: Math.abs(ar - zr) <= 3 ? (ar + zr) / 2 : ar, q: Math.max(0, Math.min(1, best)) * (Math.abs(ar - zr) <= 3 ? 1 : 0.6), amp: Math.sqrt(e / n) };
}
// steps from the size of the acceleration (a peak per step), for the walk test
export function steps(ts, mag) {
  if (ts.length < 20) return 0; const fs = 25, y = biquad(biquad(Array.from(resample(ts, mag, ts[0], ts[ts.length - 1], fs)), "hp", 0.8, 0.7071, fs), "lp", 3.2, 0.7071, fs);
  let sd = 0; for (const v of y) sd += v * v; sd = Math.sqrt(sd / y.length); if (sd < 0.25) return 0;
  let c = 0, last = -99; for (let i = 1; i < y.length - 1; i++) if (y[i] > 0.7 * sd && y[i] >= y[i - 1] && y[i] > y[i + 1] && i - last >= fs * 0.28) { c++; last = i; } return c;
}
