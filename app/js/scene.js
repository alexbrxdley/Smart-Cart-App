// The Spatial look (Account → Appearance → Spatial): a gradient black background with the Smart Cart logo standing out
// of it in 3D, the two half limes with a raised glossy peel, the white pith and juicy domed wedges, lit by a soft white
// key light and a green light from one side. Tilt the phone and the logo tilts with it (it drifts against the background
// and its shadow slides away from the light), while the green shine sweeps across the peel and the wedges. On a computer
// the mouse does the tilting.
//
// Drawn with WebGL straight from the logo's geometry (the same circles and wedges as assets/logo.svg: no images), so it's
// sharp on any screen. Redrawn only when the tilt changes, and paused while the app is in the background. Where WebGL
// isn't available the look keeps its CSS gradient black.
//
// scene.start() / scene.stop(); scene.askMotion() from a tap (iPhones ask before a page may read the tilt).

const VS = "attribute vec2 p; varying vec2 v; void main(){ v = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }";
const FS = `
precision highp float;
varying vec2 v;
uniform vec2 uRes; uniform vec2 uTilt; uniform vec4 uBox; uniform float uAA; uniform float uDim;
// (the logo's own units: the viewBox 136 21 240 470; top lime centre 256,141 opens left; bottom lime 256,371 opens right)
float hash(vec2 q){ return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }
float cov(float d){ return clamp(0.5 - d / uAA, 0.0, 1.0); }          // inside where d < 0, a pixel of soft edge
// one half lime: x = height, y = how much is there (0-1); albedo and gloss come back through the out values
vec2 lime(vec2 q, vec2 c, float side, out vec3 alb, out float gloss, out float juice){
  vec2 d = q - c; float r = length(d);
  float hs = side * (c.x - q.x);                                      // (> 0 on the lime's side of the straight cut)
  float a = atan(d.y, d.x) * 57.29578;                                  // degrees, screen y down
  float k = mod(a - 18.0, 36.0); float dg = min(k, 36.0 - k);           // degrees to the nearest wedge line
  float atEdge = step(abs(abs(a) - 90.0), 18.0);                     // (nearest to the straight cut, which has no gap line:
  float dgi = atEdge > 0.5 ? 36.0 - dg : dg;                          //  measure to the next wedge line in instead)
  float gapd = r * sin(radians(dgi)) - 5.0;                           // px outside a 10px gap
  float there = cov(r - 120.0) * cov(-hs);
  float wP = cov(r - 110.0), wF = cov(r - 100.0) * cov(-gapd);
  // colours, as in the logo: the peel #52BD4A -> #1F7D33 corner to corner, the pith #F7FBEA, the flesh #DDFB94 -> #7CC83A
  float t = clamp(dot(q - vec2(136.0, 21.0), vec2(240.0, 470.0)) / dot(vec2(240.0, 470.0), vec2(240.0, 470.0)), 0.0, 1.0);
  vec3 rind = mix(vec3(0.322, 0.741, 0.290), vec3(0.122, 0.490, 0.200), t);
  vec3 pith = vec3(0.969, 0.984, 0.918);
  vec3 flesh = mix(vec3(0.867, 0.984, 0.580), vec3(0.486, 0.784, 0.227), clamp(r / 100.0, 0.0, 1.0));
  alb = mix(mix(rind, pith, wP), flesh, wF);
  gloss = mix(mix(1.0, 0.25, wP), 0.85, wF); juice = wF;
  // heights: a rounded peel, a flat pith a little lower, and each wedge a pillow that rises from its edges
  float hR = 10.0 + 5.0 * sqrt(max(0.0, 1.0 - pow((r - 113.0) / 8.0, 2.0)));
  float hP = 9.5;
  float e = min(min(100.0 - r, -gapd), hs + 2.0);
  float hF = 6.5 + 5.5 * sqrt(clamp(e / 14.0, 0.0, 1.0));
  float cut = clamp(hs / 2.5, 0.0, 1.0);                              // (a small bevel along the straight cut)
  float h = mix(mix(hR, hP, wP), hF, wF) * (0.35 + 0.65 * sqrt(cut)) * smoothstep(121.0, 117.5, r);
  return vec2(h, there);
}
// the whole logo at a point: the bottom lime is drawn over the top one (their peels line up where they meet)
vec2 logo(vec2 q, out vec3 alb, out float gloss, out float juice){
  vec3 a1; float g1; float j1; vec2 L1 = lime(q, vec2(256.0, 141.0), 1.0, a1, g1, j1);
  vec3 a2; float g2; float j2; vec2 L2 = lime(q, vec2(256.0, 371.0), -1.0, a2, g2, j2);
  alb = mix(a1, a2, L2.y); gloss = mix(g1, g2, L2.y); juice = mix(j1, j2, L2.y);
  return vec2(mix(L1.x * L1.y, L2.x, L2.y), max(L1.y, L2.y));
}
float hgt(vec2 q){ vec3 a; float g; float j; vec2 L = logo(q, a, g, j); return L.x * L.y; }
void main(){
  vec2 px = vec2(v.x, 1.0 - v.y) * uRes;
  vec2 c = (px - uRes * 0.5) / uRes.y;
  // the background: gradient black, a faint lift up top and a green glow behind the logo that leans toward the light
  float top = smoothstep(1.1, 0.0, length(c - vec2(uTilt.x * 0.08, -0.55 - uTilt.y * 0.06)));
  float glow = smoothstep(0.62, 0.0, length((c - vec2(-uTilt.x * 0.12, -0.02 + uTilt.y * 0.1)) * vec2(1.25, 0.82)));
  vec3 bg = vec3(0.0) + vec3(0.085, 0.088, 0.09) * top + vec3(0.12, 0.42, 0.16) * glow * 0.22;
  // the logo: drifts against the background as the phone tilts (depth), in its own units
  vec2 par = -uTilt * 18.0 * (uRes.y / 900.0);
  vec2 q = vec2(136.0, 21.0) + (px + par - uBox.xy) / uBox.zw * vec2(240.0, 470.0);
  vec3 alb; float gloss; float juice; vec2 L = logo(q, alb, gloss, juice);
  // its shadow falls away from the light
  vec2 qs = q - vec2(uTilt.x, -uTilt.y) * 9.0 - vec2(0.0, 10.0);
  vec3 a_; float g_; float j_; float sh = logo(qs, a_, g_, j_).y;
  vec2 qs2 = q - vec2(uTilt.x, -uTilt.y) * 15.0 - vec2(0.0, 18.0);
  sh = max(sh, logo(qs2, a_, g_, j_).y * 0.6);
  bg *= 1.0 - sh * 0.7;
  vec3 col = bg;
  if (L.y > 0.001) {
    float e = 0.8;
    float hx = hgt(q + vec2(e, 0.0)) - hgt(q - vec2(e, 0.0)), hy = hgt(q + vec2(0.0, e)) - hgt(q - vec2(0.0, e));
    vec3 n = normalize(vec3(-hx / (2.0 * e), hy / (2.0 * e), 1.0) * vec3(0.9, 0.9, 1.0));
    float tilt = clamp(length(uTilt) * 1.2, 0.0, 1.0);
    vec3 V = normalize(vec3(-c.x * 0.5, c.y * 0.5, 1.0));
    // a white key light that follows the tilt, and a green light from the upper left that sweeps the other way
    vec3 K = normalize(vec3(-uTilt.x * 0.9 + 0.15, uTilt.y * 0.9 + 0.35, 0.8));
    vec3 G = normalize(vec3(-0.75 + uTilt.x * 1.1, 0.55 - uTilt.y * 1.1, 0.45));
    float dK = max(dot(n, K), 0.0), dG = max(dot(n, G), 0.0);
    float sK = pow(max(dot(n, normalize(K + V)), 0.0), mix(18.0, 70.0, gloss)) * gloss;
    float sG = pow(max(dot(n, normalize(G + V)), 0.0), 40.0) * (0.35 + 0.65 * gloss);
    float rim = pow(1.0 - n.z, 1.5);                                      // (bevels and slopes catch the green most)
    vec3 green = vec3(0.45, 1.0, 0.42);
    // (behind the app the lime is toned down so text stays easy to read; the shine stays bright, so it still pops)
    vec3 base = alb * (0.42 + 0.55 * dK) + alb * green * dG * 0.16 + alb * juice * 0.08;
    vec3 shine = vec3(1.0) * sK * (0.35 + 0.55 * tilt)
               + green * (sG * (0.35 + 0.6 * tilt) + rim * dG * (0.2 + 0.4 * tilt))
               + vec3(1.0) * juice * step(0.9965, hash(floor(q * 1.3))) * pow(dK, 6.0) * (0.3 + 0.9 * tilt);
    vec3 lit = base * uDim + shine * mix(0.75, 1.0, uDim);
    col = mix(bg, lit, L.y);
  }
  col += (hash(px) - 0.5) / 255.0;                                      // (no banding in the dark gradient)
  gl_FragColor = vec4(col, 1.0);
}`;

let st = null;                       // the running scene
const DIM = 0.36;                    // how bright the lime is behind the app (1 = as bright as the logo)
const T = { tx: 0, ty: 0, x: 0, y: 0, b0: null, last: 0 };
const clamp = (v) => Math.max(-1, Math.min(1, v));
const reduced = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
function onOrient(e) {
  if (e.beta == null || reduced()) return;
  T.last = performance.now();
  if (T.b0 == null) T.b0 = e.beta;
  T.b0 += (e.beta - T.b0) * 0.006;   // (however you hold the phone counts as level, and it follows a new hold)
  T.tx = clamp((e.gamma || 0) / 24); T.ty = clamp((e.beta - T.b0) / 24);
}
function onMouse(e) {
  if (window.matchMedia && matchMedia("(hover: none)").matches) return;
  T.tx = clamp((e.clientX / innerWidth - 0.5) * 2); T.ty = clamp((e.clientY / innerHeight - 0.5) * 2);
}
let listening = false;
function listen() { if (!listening) { listening = true; addEventListener("deviceorientation", onOrient); } }
const needsAsk = () => window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === "function";
// iPhones ask once before a page may read the tilt; call from a tap
export function askMotion() {
  if (!needsAsk()) { listen(); return Promise.resolve(true); }
  return DeviceOrientationEvent.requestPermission().then((r) => { if (r === "granted") { listen(); try { localStorage.setItem("sc.motion", "1"); } catch (e) {} return true; } return false; }).catch(() => false);
}
// back from the background (or the first ask came too early): the next touch quietly picks the tilt up again
function revive() {
  if (!st || performance.now() - T.last < 1500) return;
  T.b0 = null;
  if (needsAsk()) { if (localStorage.getItem("sc.motion")) askMotion(); return; }
  if (listening) { removeEventListener("deviceorientation", onOrient); listening = false; } listen();
}
function onVis() { if (!document.hidden) { T.b0 = null; if (st) st.dirty = true; } }

export function start() {
  if (st) return true;
  const cv = document.createElement("canvas"); cv.id = "scene"; cv.setAttribute("aria-hidden", "true");
  document.body.prepend(cv);
  let gl = null;
  try { gl = cv.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" }) || cv.getContext("experimental-webgl"); } catch (e) {}
  if (!gl) { cv.remove(); return false; }
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram();
  try { gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); } catch (e) { console.warn(e); cv.remove(); return false; }
  gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { cv.remove(); return false; }
  gl.useProgram(pr);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {}; ["uRes", "uTilt", "uBox", "uAA", "uDim"].forEach((n) => U[n] = gl.getUniformLocation(pr, n));
  st = { cv, gl, dirty: true, raf: 0, tx: 9, ty: 9, dpr: 1 };
  const resize = () => { st.dpr = Math.min(2, window.devicePixelRatio || 1); const w = Math.round(cv.clientWidth * st.dpr), h = Math.round(cv.clientHeight * st.dpr); if (w && h && (cv.width !== w || cv.height !== h)) { cv.width = w; cv.height = h; } st.dirty = true; };
  const draw = () => {
    const W = cv.width, H = cv.height;
    gl.viewport(0, 0, W, H);
    gl.uniform2f(U.uRes, W, H); gl.uniform2f(U.uTilt, st.tx, st.ty);
    const lh = Math.min(H * 0.6, W * 1.25), lw = lh * 240 / 470;               // (the logo, a little above the middle)
    gl.uniform4f(U.uBox, (W - lw) / 2, H * 0.46 - lh / 2, lw, lh);
    gl.uniform1f(U.uAA, 470 / lh * 1.2); gl.uniform1f(U.uDim, DIM);                                         // (one screen pixel, in the logo's units)
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const loop = () => {
    st.raf = requestAnimationFrame(loop);
    if (document.hidden) return;
    T.x += (T.tx - T.x) * 0.12; T.y += (T.ty - T.y) * 0.12;
    if (Math.abs(T.x - st.tx) > 0.002 || Math.abs(T.y - st.ty) > 0.002) { st.tx = T.x; st.ty = T.y; st.dirty = true; }
    if (Math.abs(cv.clientWidth * st.dpr - cv.width) > 2 || Math.abs(cv.clientHeight * st.dpr - cv.height) > 2) resize();
    if (st.dirty) { st.dirty = false; draw(); }
  };
  resize(); st.raf = requestAnimationFrame(loop);
  st.onResize = resize; addEventListener("resize", resize);
  addEventListener("mousemove", onMouse); document.addEventListener("visibilitychange", onVis);
  addEventListener("touchend", revive, true); addEventListener("pageshow", revive);
  cv.addEventListener("webglcontextlost", (e) => e.preventDefault());
  if (!needsAsk()) listen();
  else if (localStorage.getItem("sc.motion")) { const once = () => { askMotion(); removeEventListener("touchend", once, true); }; addEventListener("touchend", once, true); }
  return true;
}
export function stop() {
  if (!st) return;
  cancelAnimationFrame(st.raf); removeEventListener("resize", st.onResize); removeEventListener("mousemove", onMouse);
  document.removeEventListener("visibilitychange", onVis); removeEventListener("touchend", revive, true); removeEventListener("pageshow", revive);
  if (listening) { removeEventListener("deviceorientation", onOrient); listening = false; }
  const ext = st.gl.getExtension("WEBGL_lose_context"); if (ext) ext.loseContext();
  st.cv.remove(); st = null;
}
// for testing: set the tilt by hand (-1..1)
export function tiltTo(x, y) { T.tx = T.x = clamp(x); T.ty = T.y = clamp(y); if (st) st.dirty = true; }
