// The kitchen for picking your tools. It's a real 3D scene (tools/kitchen/scene.py), lit and rendered ahead of time by a
// path tracer, so it looks like a photo and loads faster than drawing it on the phone. Each tool's own light was rendered
// separately: tapping a tool adds its light to the room (the burners light, the oven glows, steam rises) and draws a
// green edge around it. Everything starts off.
const DIR = new URL("../assets/kitchen/", import.meta.url), V = "?v=1";
const NAMES = { stove: "Stove", oven: "Oven", microwave: "Microwave", airfryer: "Air fryer", toaster: "Toaster", blender: "Blender", paninipress: "Panini press", crockpot: "Slow cooker",
  instantpot: "Instant Pot", ricecooker: "Rice cooker", grill: "Grill", foodprocessor: "Food processor", mixer: "Stand mixer", waffle: "Waffle maker", kettle: "Kettle" };
const STEAM = { kettle: [0.28, 0.1], crockpot: [0.5, 0.12], instantpot: [0.62, 0.1], ricecooker: [0.5, 0.1], waffle: [0.5, 0.55], paninipress: [0.5, 0.5], grill: [0.5, 0.35], stove: [0.24, 0.05] };   // where it rises from, inside the tool's own box
// (on the island a name sits at its own tool's feet: above it, it covered the tool behind, and a tap there switched the wrong one)
const ISLAND = ["airfryer", "instantpot", "ricecooker", "crockpot", "foodprocessor", "waffle", "paninipress", "grill"];
const SHAKE = { blender: 1, foodprocessor: 0.8, mixer: 0.6 };
const FLICKER = { stove: 1, grill: 0.5, toaster: 0.4 };

const VS = "attribute vec2 p;varying vec2 q;void main(){q=p*.5+.5;q.y=1.-q.y;gl_Position=vec4(p,0.,1.);}";
const FS = `precision highp float;varying vec2 q;
uniform sampler2D base,lights,ids,deep;uniform vec4 view;uniform vec2 par,px;uniform float on[15],shake[15],t,bm,lm;uniform vec4 box[15],at[15];uniform vec3 steam[15];
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
float fb(vec2 p){return n(p)*.55+n(p*2.1+7.3)*.3+n(p*4.3+1.7)*.15;}
float id(vec2 u){return floor(texture2D(ids,u).r*255./16.+.5);}
void main(){
  vec2 u=view.xy+q*view.zw;u+=par*(texture2D(deep,u).g-.45);u+=par*(texture2D(deep,u).g-.45)*.15;
  float me=id(u);float s=0.,lit=0.;for(int i=0;i<15;i++){float k=float(i)+1.;if(abs(me-k)<.5){s=on[i]*shake[i];lit=on[i];}}
  if(s>0.)u.x+=sin(t*70.+u.y*40.)*.00055*s;
  vec3 c=pow(texture2D(base,u).rgb,vec3(2.2))*bm*vec3(.80,.79,.80);
  float edge=0.,fog=0.;
  for(int i=0;i<15;i++){if(on[i]<=0.)continue;
    vec4 b=box[i];vec2 l=(u-b.xy)/(b.zw-b.xy);
    if(l.x>0.&&l.x<1.&&l.y>0.&&l.y<1.)c+=pow(texture2D(lights,at[i].xy+l*at[i].zw).rgb,vec3(2.2))*lm*on[i];
    float k=float(i)+1.;if(abs(me-k)>.5&&l.x>-.2&&l.x<1.2&&l.y>-.2&&l.y<1.2){float e=0.;for(int a=0;a<12;a++){float r=float(a)*.5236;vec2 o=vec2(cos(r),sin(r))*px;if(abs(id(u+o*1.1)-k)<.5)e+=1.;if(abs(id(u+o*2.6)-k)<.5)e+=.28;}edge=max(edge,min(1.,e/4.)*min(1.,on[i]));}
    if(steam[i].z>0.){vec2 z=(u-steam[i].xy)/vec2(.085,.17);float y=-z.y;if(y>0.&&y<1.&&abs(z.x)<1.){float wv=(fb(vec2(y*2.-t*.5,float(i)*3.1))-.5)*1.1*y;float w=.16+.5*y;float d=exp(-pow((z.x-wv)/w,2.)*2.2);d*=smoothstep(.36,.78,fb(vec2(z.x*2.6-wv*2.,y*3.2+t*.62+float(i)*5.)));d*=smoothstep(0.,.1,y)*(1.-smoothstep(.35,1.,y));fog+=d*steam[i].z*on[i];}}
  }
  c=mix(c,vec3(.78,.80,.82),min(.62,fog*.8));
  vec3 y=mix(c,.6+.4*(1.-exp(-(c-.6)/.4)),step(.6,c));y=pow(clamp(y,0.,1.),vec3(1./2.2));
  y=mix(y,vec3(.36,.86,.55),edge*.92);
  gl_FragColor=vec4(y,1.);}`;

const img = (f) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.decoding = "async"; i.src = new URL(f + V, DIR); });
let packed = null;
export const loadKitchen = () => packed = packed || Promise.all([fetch(new URL("kitchen.json" + V, DIR)).then((r) => { if (!r.ok) throw 0; return r.json(); }), img("base.webp"), img("lights.webp"), img("map.png")]).catch((e) => { packed = null; throw e; });

export async function mountKitchen(host, selected, onToggle) {
  const [K, base, lights, map] = await loadKitchen(), ids = K.tools, A = K.w / K.h, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!host.isConnected) return { set() {}, dispose() {} };
  const cv = document.createElement("canvas"); cv.className = "k3d-canvas"; host.appendChild(cv);
  const gl = cv.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" }); if (!gl) throw new Error("no webgl");
  const sh = (k, src) => { const s = gl.createShader(k); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  let U = {};
  const start = () => { const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr)); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const p = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    [[base, "base", gl.LINEAR], [lights, "lights", gl.LINEAR], [map, "ids", gl.NEAREST], [map, "deep", gl.LINEAR]].forEach(([im, name, f], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f); gl.uniform1i(gl.getUniformLocation(pr, name), i); });
    U = {}; for (const k of ["view", "par", "px", "on", "shake", "t", "bm", "lm", "box", "at", "steam"]) U[k] = gl.getUniformLocation(pr, k);
    gl.uniform1f(U.bm, K.bm); gl.uniform1f(U.lm, K.lm); gl.uniform4fv(U.box, ids.flatMap((k) => K.box[k])); gl.uniform4fv(U.at, ids.flatMap((k) => K.uv[k])); gl.uniform1fv(U.shake, ids.map((k) => calm ? 0 : SHAKE[k] || 0));
    gl.uniform3fv(U.steam, ids.flatMap((k) => { const s = STEAM[k], b = K.at[k]; return s && !calm ? [b[0] + (b[2] - b[0]) * s[0], b[1] + (b[3] - b[1]) * s[1], k === "grill" || k === "waffle" || k === "paninipress" ? 0.55 : 1] : [0, 0, 0]; })); };
  start();

  // which tool is under your finger: the same map the edges use
  const mc = document.createElement("canvas"); mc.width = map.naturalWidth; mc.height = map.naturalHeight; const mx = mc.getContext("2d", { willReadFrequently: true }); mx.drawImage(map, 0, 0); const px = mx.getImageData(0, 0, mc.width, mc.height).data;
  const toolAt = (u, v) => { const x = Math.floor(u * mc.width), y = Math.floor(v * mc.height); if (x < 0 || y < 0 || x >= mc.width || y >= mc.height) return null; const k = Math.round(px[(y * mc.width + x) * 4] / 16); if (k) return ids[k - 1];
    let best = null, bd = 0.045; for (const id of ids) { const b = K.at[id], dx = Math.max(b[0] - u, 0, u - b[2]), dy = Math.max(b[1] - v, 0, v - b[3]) / A, d = Math.hypot(dx, dy); if (d < bd) { bd = d; best = id; } } return best; };

  // ---------------------------------------------------------------- the whole kitchen, always: the window has the picture's own shape, so nothing is off to the side
  let W = 0, H = 0, lean = 0, aim = 0; const vw = 0.988, vh = 0.988;    // lean: a slight look around as your finger moves over it, back to the middle when you let go
  function size() { const box = host.parentElement.clientWidth || 360, w = Math.round(Math.min(box, 860 * A)); if (w === W) return; W = w; H = Math.round(W / A);
    Object.assign(host.style, { width: W >= box - 40 ? "" : W + "px", marginInline: W >= box - 40 ? "" : "auto" }); W = host.clientWidth || W; H = Math.round(W / A); host.style.height = H + "px"; host.style.minHeight = "0";
    const dpr = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.height = H + "px"; gl.viewport(0, 0, cv.width, cv.height); W = w; }
  const left = () => 0.5 - vw / 2, topY = () => 0.5 - vh / 2, par = () => lean * -0.014;

  const on = {}, lev = {}, names = {}; for (const id of ids) { on[id] = selected.includes(id); lev[id] = on[id] ? 1 : 0; }
  const tags = document.createElement("div"); tags.className = "k3d-names"; host.appendChild(tags);
  for (const id of ids) { const n = document.createElement("button"); n.type = "button"; n.className = "k3d-name" + (on[id] ? " on" : ""); n.setAttribute("aria-pressed", on[id]); n.textContent = NAMES[id]; n.dataset.id = id; tags.appendChild(n); names[id] = n; n.addEventListener("click", (e) => { e.stopPropagation(); flip(id); }); }
  function put(id, v) { on[id] = v; names[id].classList.toggle("on", v); names[id].setAttribute("aria-pressed", v); kick(); }
  function flip(id) { put(id, !on[id]); onToggle(id, on[id]); }
  function placeNames() { for (const id of ids) { const b = K.at[id], el = names[id]; let v = b[1] - 0.008; if (ISLAND.includes(id)) v = b[3] + 0.006; if (id === "oven") v = b[1] + 0.135; if (id === "microwave") v = b[3] + 0.045; if (id === "stove") v = b[1] + 0.012;
    const hw = (el.offsetWidth || 44) / 2 + 3, cx = (b[0] + b[2]) / 2 + (id === "mixer" ? 0.04 : id === "blender" ? -0.035 : 0), x = (cx - left()) / vw * W, y = (v - topY()) / vh * H, show = x > -hw * 0.2 && x < W + hw * 0.2;
    el.style.transform = `translate(${Math.max(hw, Math.min(W - hw, x)).toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`; el.style.visibility = show ? "visible" : "hidden"; } }

  // ---------------------------------------------------------------- drawing (only while something moves)
  let raf = 0, alive = true, last = 0, lost = false, down = null;
  const io = "IntersectionObserver" in window ? new IntersectionObserver((e) => { seen = e[e.length - 1].isIntersecting; if (seen) kick(); }) : null; let seen = true; if (io) io.observe(host);
  function frame(now) {
    raf = 0; if (!alive) return; if (!host.isConnected) return dispose(); if (lost || !seen || document.hidden) return;
    size(); const dt = Math.min(50, now - (last || now)); let busy = false; last = now;
    for (const id of ids) { const to = on[id] ? 1 : 0; if (lev[id] !== to) { lev[id] += Math.sign(to - lev[id]) * dt / (to ? 420 : 260); if ((to && lev[id] >= 1) || (!to && lev[id] <= 0)) lev[id] = to; busy = true; } if (on[id] && !calm) busy = true; }
    if (Math.abs(aim - lean) > 0.002) { lean += (aim - lean) * Math.min(1, dt / 160); busy = true; }
    const t = (now / 1000) % 1000; gl.uniform4f(U.view, left(), topY(), vw, vh); gl.uniform2f(U.par, par(), 0); gl.uniform2f(U.px, vw / W * 1.25, vh / H * 1.25); gl.uniform1f(U.t, t);
    gl.uniform1fv(U.on, ids.map((id, i) => { const l = lev[id], e = l * l * (3 - 2 * l), f = FLICKER[id] || 0; return e * (calm ? 1 : 1 + f * 0.09 * (Math.sin(t * 17 + i) * 0.5 + Math.sin(t * 29.3 + i * 2) * 0.5)); }));
    gl.drawArrays(gl.TRIANGLES, 0, 3); placeNames(); if (busy) raf = requestAnimationFrame(frame); else last = 0;
  }
  function kick() { if (!raf && alive) raf = requestAnimationFrame(frame); }
  const look = (e) => { if (calm) return; const r = cv.getBoundingClientRect(); aim = Math.max(-1, Math.min(1, (e.clientX - r.left) / r.width * 2 - 1)); kick(); };
  // a tap anywhere on a tool (or just beside it) switches it. It's the browser's own click, which forgives a finger that moves
  // a little: counting it ourselves missed many real taps.
  const under = (e) => { const r = cv.getBoundingClientRect(); return toolAt(left() + (e.clientX - r.left) / r.width * vw, topY() + (e.clientY - r.top) / r.height * vh); };
  let over = null; const hover = (id) => { if (id === over) return; if (over) names[over].classList.remove("hov"); over = id; if (id) names[id].classList.add("hov"); cv.style.cursor = id ? "pointer" : ""; };
  cv.addEventListener("pointerdown", () => { down = true; });
  cv.addEventListener("pointermove", (e) => { if (down || e.pointerType === "mouse") look(e); if (e.pointerType === "mouse") hover(under(e)); });
  const rest = (e) => { down = null; if (e.type !== "pointerup" || e.pointerType !== "mouse") { aim = 0; kick(); } if (e.type === "pointerleave") hover(null); };
  for (const k of ["pointerup", "pointercancel", "pointerleave"]) cv.addEventListener(k, rest);
  cv.addEventListener("click", (e) => { const id = under(e); if (id) flip(id); });
  cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); lost = true; }); cv.addEventListener("webglcontextrestored", () => { lost = false; start(); W = 0; kick(); });
  addEventListener("resize", kick); document.addEventListener("visibilitychange", kick);
  function dispose() { if (!alive) return; alive = false; cancelAnimationFrame(raf); if (io) io.disconnect(); removeEventListener("resize", kick); document.removeEventListener("visibilitychange", kick); const x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); }
  size();
  kick();
  return { set: (id, v) => { if (id in on) put(id, v); }, dispose };
}
export function webglOK() { try { const c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && c.getContext("webgl")); } catch (e) { return false; } }
