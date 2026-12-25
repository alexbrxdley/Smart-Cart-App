// Small SVG charts drawn in the app's colors.
const C = { green: "#2F9E5F", grid: "#E6ECE8", ink: "#17261D", muted: "#6B7A71", red: "#E4533A" };

// a line over time, with an optional goal line; pts: [[label, value]]
export function lineChart(pts, { goal = null, h = 150, unit = "", color = C.green } = {}) {
  if (pts.length < 2) return "";
  const W = 340, H = h, pad = { l: 34, r: 10, t: 12, b: 22 }, vs = pts.map((p) => p[1]).concat(goal != null ? [goal] : []);
  let lo = Math.min(...vs), hi = Math.max(...vs); if (hi - lo < 4) { hi += 2; lo -= 2; } const span = hi - lo;
  const x = (i) => pad.l + (i / (pts.length - 1)) * (W - pad.l - pad.r), y = (v) => pad.t + (1 - (v - lo) / span) * (H - pad.t - pad.b);
  const ticks = [lo, lo + span / 2, hi].map((v) => Math.round(v));
  const d = pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p[1]).toFixed(1)}`).join(" ");
  const area = d + ` L${x(pts.length - 1).toFixed(1)} ${H - pad.b} L${x(0).toFixed(1)} ${H - pad.b} Z`;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">${ticks.map((v) => `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(v)}" y2="${y(v)}" stroke="${C.grid}"/><text x="${pad.l - 6}" y="${y(v) + 4}" text-anchor="end" font-size="10" fill="${C.muted}">${v}${unit}</text>`).join("")}
    ${goal != null ? `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(goal)}" y2="${y(goal)}" stroke="${C.ink}" stroke-dasharray="4 4" opacity=".5"/><text x="${W - pad.r}" y="${y(goal) - 4}" text-anchor="end" font-size="10" fill="${C.ink}">goal ${goal}${unit}</text>` : ""}
    <path d="${area}" fill="${color}" opacity=".1"/><path d="${d}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    ${pts.map((p, i) => i === pts.length - 1 || pts.length <= 12 ? `<circle cx="${x(i)}" cy="${y(p[1])}" r="${i === pts.length - 1 ? 4 : 2.5}" fill="${color}"/>` : "").join("")}
    <text x="${pad.l}" y="${H - 6}" font-size="10" fill="${C.muted}">${pts[0][0]}</text><text x="${W - pad.r}" y="${H - 6}" font-size="10" fill="${C.muted}" text-anchor="end">${pts[pts.length - 1][0]}</text></svg>`;
}
// vertical bars; bars: [[label, value, color?]], with an optional target line
export function barChart(bars, { target = null, h = 140, fmt = (v) => Math.round(v) } = {}) {
  const W = 340, H = h, pad = { l: 8, r: 8, t: 16, b: 22 }, mx = Math.max(1, ...bars.map((b) => b[1]), target || 0) * 1.1, bw = (W - pad.l - pad.r) / bars.length;
  const y = (v) => pad.t + (1 - v / mx) * (H - pad.t - pad.b);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">${bars.map((b, i) => `<rect x="${pad.l + i * bw + bw * 0.18}" y="${y(b[1])}" width="${bw * 0.64}" height="${Math.max(0, H - pad.b - y(b[1]))}" rx="4" fill="${b[2] || C.green}"/>
    <text x="${pad.l + i * bw + bw / 2}" y="${H - 7}" font-size="10" text-anchor="middle" fill="${C.muted}">${b[0]}</text>${b[1] ? `<text x="${pad.l + i * bw + bw / 2}" y="${y(b[1]) - 4}" font-size="9.5" text-anchor="middle" fill="${C.ink}">${fmt(b[1])}</text>` : ""}`).join("")}
    ${target ? `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(target)}" y2="${y(target)}" stroke="${C.ink}" stroke-dasharray="4 4" opacity=".45"/>` : ""}</svg>`;
}
// a tiny trend line
export function spark(vals, color = C.green) {
  if (vals.length < 2) return ""; const W = 100, H = 30, lo = Math.min(...vals), hi = Math.max(...vals), s = hi - lo || 1;
  return `<svg class="spark" viewBox="0 0 ${W} ${H}"><path d="${vals.map((v, i) => `${i ? "L" : "M"}${(i / (vals.length - 1) * W).toFixed(1)} ${(H - 3 - (v - lo) / s * (H - 6)).toFixed(1)}`).join(" ")}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round"/></svg>`;
}
// macro bar: eaten vs target
export function macroBar(label, v, t, color, unit = "g") {
  const pct = Math.min(100, t ? v / t * 100 : 0), left = Math.round(t - v);
  return `<div class="mbar"><div class="mbar-h"><b>${label}</b><span>${Math.round(v)} / ${t}${unit}${left > 0 ? ` <em>${left}${unit} left</em>` : ` <em class="over">${-left}${unit} over</em>`}</span></div><div class="bar"><i style="width:${pct.toFixed(1)}%;background:${color}"></i></div></div>`;
}
