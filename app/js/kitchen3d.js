// The 3D kitchen for picking your tools (three.js). Tap an appliance: it gets a green outline and turns on —
// the oven glows, the microwave plate turns, burners heat up, blades spin, steam rises. Tools you don't have stay faded.
import * as THREE from "../vendor/three/three.module.min.js";
import { RoomEnvironment } from "../vendor/three/RoomEnvironment.js";

const GREEN = 0x2f9e5f;
const NAMES = { stove: "Stove", oven: "Oven", microwave: "Microwave", airfryer: "Air fryer", toaster: "Toaster", blender: "Blender", paninipress: "Panini press", crockpot: "Slow cooker",
  instantpot: "Instant Pot", ricecooker: "Rice cooker", grill: "Grill", foodprocessor: "Food processor", mixer: "Stand mixer", waffle: "Waffle maker", kettle: "Kettle" };

export function mountKitchen(host, selected, onToggle) {
  const W = host.clientWidth || 360, H = host.clientHeight || Math.round(Math.min(window.innerHeight * 0.66, W * 1.6));
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(W, H); renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.76;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.appendChild(renderer.domElement); renderer.domElement.className = "k3d-canvas";
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1b1714); scene.fog = new THREE.Fog(0x1b1714, 10, 18);   // evening: the room is dim so appliances that are on glow
  const portrait = H > W * 1.05, camera = new THREE.PerspectiveCamera(portrait ? 46 : 38, W / H, 0.1, 60);
  const target = new THREE.Vector3(0, 0.9, portrait ? 0.42 : 0.5);
  let yaw = 0, pitch = portrait ? 0.74 : 0.5, dist = portrait ? 7.9 : 5.9; const home = { t: target.clone(), d: dist }; let focus = null;
  const place = () => { camera.position.set(target.x + Math.sin(yaw) * Math.cos(pitch) * dist, target.y + Math.sin(pitch) * dist, target.z + Math.cos(yaw) * Math.cos(pitch) * dist); camera.lookAt(target); };
  place();

  // soft reflections from a studio-like room, so steel, glass and glossy counters look real
  try { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.46; pm.dispose(); } catch (e) {}
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7560, 0.5));
  const sun = new THREE.DirectionalLight(0xfff0dc, 1.05); sun.position.set(-2.5, 7, 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 16 }); sun.shadow.bias = -0.0015; sun.shadow.radius = 7; scene.add(sun);
  const fill = new THREE.DirectionalLight(0x9fb4ff, 0.12); fill.position.set(5, 3, 2); scene.add(fill);

  const M = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.55, metalness: 0.05 }, o));
  // (an appliance's boxes have soft, rounded edges that catch the light, as real ones do; the room's own stay plain)
  const soft = (w, h, d) => { const b = Math.min(0.022, Math.min(w, h, d) * 0.3), r = Math.min(w, d) * 0.09 + b, s = new THREE.Shape(), x = w / 2 - b, z = d / 2 - b, q = Math.min(r, x, z);
    s.moveTo(-x + q, -z); s.lineTo(x - q, -z); s.quadraticCurveTo(x, -z, x, -z + q); s.lineTo(x, z - q); s.quadraticCurveTo(x, z, x - q, z); s.lineTo(-x + q, z); s.quadraticCurveTo(-x, z, -x, z - q); s.lineTo(-x, -z + q); s.quadraticCurveTo(-x, -z, -x + q, -z);
    const g = new THREE.ExtrudeGeometry(s, { depth: h - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 5 }); g.rotateX(-Math.PI / 2); g.center(); return g; };
  const box = (w, h, d, mat, x, y, z, parent = scene) => { const m = new THREE.Mesh(parent !== scene && Math.min(w, h, d) >= 0.05 ? soft(w, h, d) : new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); parent.add(m); return m; };
  const cyl = (rt, rb, h, mat, x, y, z, parent = scene, seg = 28) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, Math.max(seg, 40)), mat); m.position.set(x, y, z); parent.add(m); return m; };
  const rbox = (w, h, d, r, mat, x, y, z, parent) => { // a box with rounded vertical edges
    const s = new THREE.Shape(), hw = w / 2 - r, hd = d / 2 - r;
    s.moveTo(-hw, -d / 2); s.lineTo(hw, -d / 2); s.quadraticCurveTo(w / 2, -d / 2, w / 2, -hd); s.lineTo(w / 2, hd); s.quadraticCurveTo(w / 2, d / 2, hw, d / 2); s.lineTo(-hw, d / 2); s.quadraticCurveTo(-w / 2, d / 2, -w / 2, hd); s.lineTo(-w / 2, -hd); s.quadraticCurveTo(-w / 2, -d / 2, -hw, -d / 2);
    const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.01, h - 0.036), bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.018, bevelOffset: -0.018, bevelSegments: 3, curveSegments: 8 }); g.rotateX(-Math.PI / 2); g.translate(0, -h / 2, 0); g.center();
    const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); parent.add(m); return m; };

  // surfaces drawn once on a canvas (wood floor, subway tile, quartz): real-looking and far fewer pieces than boxes
  const canvasTex = (w, h, draw, rx = 1, ry = 1) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t; };
  const rnd = (() => { let a = 7; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; })();
  const woodTex = canvasTex(512, 512, (x, w, h) => { const n = 6, pw = w / n;
    for (let k = 0; k < n; k++) { const base = ((k) => [206, 178, 143].map((v) => v + k))((rnd() - 0.5) * 16); x.fillStyle = `rgb(${base.map(Math.round)})`; x.fillRect(k * pw, 0, pw, h);
      for (let g = 0; g < 26; g++) { x.strokeStyle = `rgba(134,100,66,${0.04 + rnd() * 0.06})`; x.lineWidth = 0.6 + rnd() * 1.4; x.beginPath(); const gx = k * pw + rnd() * pw; x.moveTo(gx, 0); x.bezierCurveTo(gx + rnd() * 6 - 3, h * 0.3, gx + rnd() * 6 - 3, h * 0.7, gx + rnd() * 4 - 2, h); x.stroke(); }
      x.fillStyle = "rgba(96,70,46,.32)"; x.fillRect(k * pw, 0, 1.5, h); const cut = rnd() * h; x.fillRect(k * pw, cut, pw, 1.5); } }, 2.2, 2.7);
  const tileTex = canvasTex(256, 256, (x, w, h) => { x.fillStyle = "#d9d3c8"; x.fillRect(0, 0, w, h); const tw = 64, th = 32;
    for (let r = 0; r < h / th; r++) for (let c = -1; c < w / tw + 1; c++) { const ox = c * tw + (r % 2 ? tw / 2 : 0), v = 238 + Math.round((rnd() - 0.5) * 8); const g = x.createLinearGradient(0, r * th, 0, r * th + th);
      g.addColorStop(0, `rgb(${v + 4},${v + 2},${v - 2})`); g.addColorStop(1, `rgb(${v - 8},${v - 10},${v - 14})`); x.fillStyle = g; x.fillRect(ox + 1.5, r * th + 1.5, tw - 3, th - 3); } }, 6, 1.4);
  const quartzTex = canvasTex(512, 512, (x, w, h) => { x.fillStyle = "#f1eee8"; x.fillRect(0, 0, w, h);
    for (let k = 0; k < 2600; k++) { x.fillStyle = `rgba(${rnd() < 0.5 ? "120,115,108" : "255,255,255"},${0.05 + rnd() * 0.12})`; x.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); }
    for (let v = 0; v < 3; v++) { x.strokeStyle = "rgba(150,145,138,.18)"; x.lineWidth = 1 + rnd() * 2; x.beginPath(); x.moveTo(rnd() * w, 0); x.bezierCurveTo(rnd() * w, h * 0.3, rnd() * w, h * 0.6, rnd() * w, h); x.stroke(); } }, 1, 1);

  // ---------------------------------------------------------------- the room: a U-shaped kitchen with an island
  const floorM = M(0xffffff, { map: woodTex, roughness: 0.62 }); box(4.4, 0.1, 5.4, floorM, 0, -0.05, 1.1);                      // oak planks
  const wallM = M(0xece7de, { roughness: 0.95 }); box(4.4, 3.6, 0.1, wallM, 0, 1.8, -1.25); box(0.1, 3.6, 5.4, wallM, -2.05, 1.8, 1.1); box(0.1, 3.6, 5.4, wallM, 2.05, 1.8, 1.1);
  const cab = M(0xe9e6df, { roughness: 0.6 }), door = M(0xf3f1ec, { roughness: 0.42 }), top = M(0xffffff, { map: quartzTex, roughness: 0.22, metalness: 0.02 }), knob = M(0xb08d57, { metalness: 0.9, roughness: 0.3 });
  const tile = (x0, x1, z, rot) => { const len = x1 - x0, t = tileTex.clone(); t.needsUpdate = true; t.repeat.set(len / 0.6, 1.4);
    const m = box(len, 0.62, 0.015, M(0xffffff, { map: t, roughness: 0.18, metalness: 0.02 }), 0, 0, 0);
    if (rot) { m.rotation.y = rot; m.position.set(z, 1.23, (x0 + x1) / 2); } else m.position.set((x0 + x1) / 2, 1.23, z); };
  // back run (stove in the middle)
  for (const [x, w] of [[-1.24, 1.5], [1.24, 1.5]]) { box(w, 0.86, 0.62, cab, x, 0.43, -0.9); box(w + 0.02, 0.06, 0.66, top, x, 0.89, -0.88);
    for (let k = 0; k < 3; k++) { const cx = x - w / 2 + w / 6 + k * w / 3; box(w / 3 - 0.04, 0.74, 0.02, door, cx, 0.43, -0.585); box(0.1, 0.018, 0.03, knob, cx, 0.72, -0.57); }
    box(w, 0.7, 0.36, cab, x, 2.45, -1.05); for (let k = 0; k < 3; k++) { const cx = x - w / 2 + w / 6 + k * w / 3; box(w / 3 - 0.04, 0.62, 0.02, door, cx, 2.45, -0.865); } }
  tile(-2.0, 2.0, -1.19);
  // side runs (left and right walls)
  for (const sx of [-1, 1]) { const x = sx * 1.69; box(0.62, 0.86, 3.2, cab, x, 0.43, 0.75); box(0.66, 0.06, 3.22, top, x - sx * 0.01, 0.89, 0.75);
    for (let k = 0; k < 5; k++) { const cz = -0.75 + 0.32 + k * 0.64; const d = box(0.02, 0.74, 0.6, door, x - sx * 0.315, 0.43, cz); box(0.03, 0.018, 0.1, knob, x - sx * 0.33, 0.72, cz); }
    box(0.36, 0.7, 2.6, cab, sx * 1.84, 2.45, 0.45); tile(-0.6, 2.3, sx * 1.99, Math.PI / 2); }
  // island with stools
  box(1.9, 0.86, 0.9, M(0x5f7a6a, { roughness: 0.55 }), 0, 0.43, 1.85); for (const x of [-0.62, 0, 0.62]) box(0.56, 0.7, 0.02, M(0x6b8777, { roughness: 0.5 }), x, 0.42, 2.305); box(2.05, 0.07, 1.02, top, 0, 0.895, 1.85);
  for (const x of [-0.55, 0.55]) { cyl(0.2, 0.2, 0.05, M(0x2b2e33), x, 0.66, 2.62); cyl(0.025, 0.025, 0.64, M(0x9aa3aa, { metalness: 0.8 }), x, 0.32, 2.62); }
  // pendant lights over the island
  for (const x of [-0.6, 0.6]) { const pl = new THREE.PointLight(0xffc77a, 2.2, 3.6, 1.7); pl.position.set(x, 2.6, 1.85); scene.add(pl); }   // warm light over the island
  // a plant and a cutting board for life
  cyl(0.09, 0.07, 0.16, M(0xd9c2a5), -1.55, 1.0, -0.98); for (let k = 0; k < 6; k++) { const lf = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), M(0x4f9a4a)); lf.position.set(-1.55 + Math.cos(k) * 0.07, 1.16 + (k % 3) * 0.05, -0.98 + Math.sin(k) * 0.07); lf.scale.set(1, 1.6, 0.6); scene.add(lf); }
  box(0.5, 0.025, 0.3, M(0xc9955f, { roughness: 0.6 }), 0.0, 0.94, 1.95);

  // ---------------------------------------------------------------- the tools
  const tools = {}, anim = [];
  const T = (id, x, y, z, ry = 0, sc = 1.55) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(sc); g.userData.id = id; scene.add(g); tools[id] = { g, glow: [], spin: [], steam: null, extra: null }; return tools[id]; };
  const steel = () => M(0xcfd3d6, { metalness: 0.88, roughness: 0.24 }), dark = () => M(0x34373b, { roughness: 0.38, metalness: 0.2 }), glassM = (op = 0.35) => M(0xcfeaf5, { transparent: true, opacity: Math.max(op, 0.42), roughness: 0.1, metalness: 0.1, depthWrite: false });
  const glowM = (c) => M(0x222222, { emissive: new THREE.Color(c), emissiveIntensity: 0 });

  // stove + oven (center)
  { const t = T("oven", 0, 0, -0.9, 0, 1); box(0.95, 0.86, 0.64, steel(), 0, 0.43, 0, t.g); box(0.8, 0.12, 0.02, dark(), 0, 0.76, 0.33, t.g);
    const win = box(0.62, 0.36, 0.02, glowM(0xff8a2a), 0, 0.42, 0.33, t.g); t.glow.push([win, 1.6]); box(0.66, 0.03, 0.04, M(0x9aa3aa, { metalness: 0.8 }), 0, 0.66, 0.36, t.g);
    for (let k = 0; k < 4; k++) cyl(0.025, 0.025, 0.04, dark(), -0.3 + k * 0.2, 0.76, 0.35, t.g).rotation.x = Math.PI / 2; }
  { const t = T("stove", 0, 0.925, -0.9, 0, 1); box(0.95, 0.03, 0.66, M(0x1d1f22, { roughness: 0.2, metalness: 0.3 }), 0, 0, 0, t.g);
    for (const [x, z, r] of [[-0.22, -0.15, 0.13], [0.22, -0.15, 0.1], [-0.22, 0.17, 0.1], [0.22, 0.17, 0.13]]) { const b = cyl(r, r, 0.012, glowM(0xff4a1c), x, 0.02, z, t.g, 32); t.glow.push([b, 2.2]); } }
  { const t = T("microwave", 0, 1.88, -0.97, 0, 1); const body = M(0xd7dbdf, { metalness: 0.5, roughness: 0.35 });
    box(0.95, 0.04, 0.5, body, 0, 0.2, 0, t.g); box(0.95, 0.04, 0.5, body, 0, -0.2, 0, t.g); box(0.04, 0.44, 0.5, body, -0.455, 0, 0, t.g); box(0.22, 0.44, 0.5, body, 0.365, 0, 0, t.g);
    const inner = box(0.68, 0.36, 0.02, glowM(0xffcf6b), -0.09, 0, -0.24, t.g); t.glow.push([inner, 1.1]); box(0.68, 0.02, 0.46, M(0xb9bec4), -0.09, -0.17, 0, t.g);
    box(0.7, 0.38, 0.015, glassM(0.28), -0.09, 0, 0.255, t.g); box(0.16, 0.32, 0.02, dark(), 0.365, 0, 0.26, t.g);
    const plate = cyl(0.15, 0.15, 0.012, M(0xf2f2f2), -0.09, -0.15, 0, t.g, 24); const bowl = cyl(0.07, 0.05, 0.08, M(0xe4533a), -0.04, -0.1, 0, t.g); t.spin.push([plate, 1.4, "y"]); t.extra = { plate, bowl, a: 0 };
    const disp = box(0.11, 0.05, 0.01, glowM(0x6bff8a), 0.365, 0.1, 0.275, t.g); t.glow.push([disp, 1.5]); }
  // left counter
  const CT = 0.92;
  { const t = T("airfryer", -1.62, CT, -0.25, Math.PI / 2); rbox(0.42, 0.46, 0.42, 0.12, dark(), 0, 0.23, 0, t.g); box(0.34, 0.16, 0.02, M(0x1a1a1a), 0, 0.1, 0.21, t.g); box(0.14, 0.03, 0.06, M(0x111111), 0, 0.1, 0.25, t.g);
    const d = box(0.16, 0.07, 0.01, glowM(0x37d3ff), 0, 0.34, 0.215, t.g); t.glow.push([d, 2]); }
  { const t = T("kettle", -1.62, CT, 1.95, Math.PI / 2); cyl(0.13, 0.13, 0.04, dark(), 0, 0.02, 0, t.g); const ring = cyl(0.135, 0.135, 0.012, glowM(0x3aa0ff), 0, 0.045, 0, t.g); t.glow.push([ring, 2.2]);
    cyl(0.1, 0.13, 0.3, steel(), 0, 0.2, 0, t.g); cyl(0.05, 0.08, 0.04, steel(), 0, 0.37, 0, t.g); const h = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.018, 8, 20, Math.PI), dark()); h.position.set(-0.12, 0.22, 0); h.rotation.z = Math.PI / 2; t.g.add(h);
    const sp = cyl(0.02, 0.035, 0.12, steel(), 0.14, 0.28, 0, t.g); sp.rotation.z = -0.9; t.steam = [0.18, 0.4, 0]; }
  { const t = T("waffle", -1.62, CT, 1.3, Math.PI / 2); cyl(0.2, 0.2, 0.07, dark(), 0, 0.05, 0, t.g); const plateG = cyl(0.17, 0.17, 0.012, glowM(0xffa23a), 0, 0.09, 0, t.g); t.glow.push([plateG, 1]);
    const lid = new THREE.Group(); lid.position.set(0, 0.1, -0.2); t.g.add(lid); cyl(0.2, 0.2, 0.06, dark(), 0, 0.02, 0.2, lid); box(0.06, 0.03, 0.12, dark(), 0, 0.03, 0.42, lid); t.extra = { lid };
    const led = cyl(0.015, 0.015, 0.01, glowM(0x6bff8a), 0.14, 0.08, 0.17, t.g); led.rotation.x = Math.PI / 2; t.glow.push([led, 3]); }
  { const t = T("paninipress", -1.62, CT, 0.55, Math.PI / 2); box(0.44, 0.07, 0.34, dark(), 0, 0.04, 0, t.g); const pl = box(0.38, 0.01, 0.28, glowM(0xff6a2a), 0, 0.085, 0, t.g); t.glow.push([pl, 1.2]);
    const lid = new THREE.Group(); lid.position.set(0, 0.09, -0.17); t.g.add(lid); box(0.44, 0.06, 0.34, M(0x3b3f45, { metalness: 0.4 }), 0, 0.03, 0.17, lid); box(0.3, 0.03, 0.05, dark(), 0, 0.06, 0.36, lid); t.extra = { lid }; }
  { const t = T("toaster", -0.95, CT, -0.88); rbox(0.38, 0.26, 0.24, 0.08, M(0xe4533a, { roughness: 0.4 }), 0, 0.13, 0, t.g);
    for (const z of [-0.045, 0.045]) { const sl = box(0.26, 0.012, 0.035, glowM(0xff5a1a), 0, 0.265, z, t.g); t.glow.push([sl, 2.5]); }
    const lever = box(0.03, 0.03, 0.06, dark(), 0.2, 0.2, 0, t.g); t.extra = { lever }; }
  // right counter
  { const t = T("blender", 0.95, CT, -0.9); rbox(0.24, 0.14, 0.24, 0.06, dark(), 0, 0.07, 0, t.g); const d = box(0.08, 0.025, 0.01, glowM(0x6bff8a), 0, 0.08, 0.122, t.g); t.glow.push([d, 2]);
    cyl(0.1, 0.08, 0.36, glassM(0.3), 0, 0.33, 0, t.g); const liq = cyl(0.085, 0.075, 0.16, M(0xb04a7a, { transparent: true, opacity: 0.85 }), 0, 0.24, 0, t.g); cyl(0.105, 0.105, 0.04, dark(), 0, 0.53, 0, t.g);
    const blade = box(0.13, 0.01, 0.02, steel(), 0, 0.17, 0, t.g); t.spin.push([blade, 30, "y"], [liq, 6, "y"]); t.extra = { liq }; }
  { const t = T("foodprocessor", 1.62, CT, 0.45, -Math.PI / 2); rbox(0.3, 0.14, 0.26, 0.06, M(0xf2f2f2), 0, 0.07, 0, t.g); cyl(0.13, 0.13, 0.2, glassM(0.3), 0, 0.24, 0, t.g); cyl(0.135, 0.135, 0.03, M(0xd9d9d9), 0, 0.355, 0, t.g); cyl(0.03, 0.03, 0.1, M(0xd9d9d9), 0.06, 0.41, 0, t.g);
    const blade = box(0.2, 0.01, 0.03, steel(), 0, 0.17, 0, t.g); t.spin.push([blade, 25, "y"]); const d = box(0.06, 0.02, 0.01, glowM(0x6bff8a), 0, 0.07, 0.131, t.g); t.glow.push([d, 2]); }
  { const t = T("mixer", 1.62, CT, -0.25, -Math.PI / 2); box(0.34, 0.04, 0.24, M(0x2f6fb5), 0, 0.02, 0, t.g); box(0.09, 0.36, 0.12, M(0x2f6fb5), -0.12, 0.22, 0, t.g);
    const head = rbox(0.34, 0.13, 0.14, 0.05, M(0x2f6fb5), 0.02, 0.43, 0, t.g); cyl(0.1, 0.07, 0.14, steel(), 0.06, 0.12, 0, t.g);
    const whisk = new THREE.Group(); whisk.position.set(0.06, 0.24, 0); t.g.add(whisk); for (let k = 0; k < 4; k++) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.005, 6, 16), steel()); w.rotation.y = k * Math.PI / 4; whisk.add(w); } cyl(0.008, 0.008, 0.14, steel(), 0, 0.09, 0, whisk);
    t.spin.push([whisk, 14, "y"]); const d = cyl(0.015, 0.015, 0.01, glowM(0x6bff8a), -0.12, 0.3, 0.061, t.g); d.rotation.x = Math.PI / 2; t.glow.push([d, 3]); }
  { const t = T("ricecooker", 1.62, CT, 1.15, -Math.PI / 2); cyl(0.17, 0.16, 0.24, M(0xf4f4f2), 0, 0.12, 0, t.g); const lid = cyl(0.17, 0.17, 0.06, M(0xe8e8e4), 0, 0.27, 0, t.g); lid.scale.y = 0.8;
    box(0.12, 0.06, 0.02, M(0x444444), 0, 0.12, 0.165, t.g); const led = box(0.03, 0.02, 0.01, glowM(0xffa020), 0.03, 0.13, 0.178, t.g); t.glow.push([led, 3]); t.steam = [0, 0.32, 0]; }
  // island
  const IT = 0.93;
  { const t = T("crockpot", -0.55, IT, 1.75, 0, 1.3); rbox(0.5, 0.22, 0.36, 0.14, M(0x9a9da2, { metalness: 0.6, roughness: 0.3 }), 0, 0.11, 0, t.g); const lid = rbox(0.46, 0.05, 0.32, 0.13, glassM(0.55), 0, 0.245, 0, t.g); cyl(0.03, 0.03, 0.04, dark(), 0, 0.29, 0, t.g);
    box(0.1, 0.05, 0.02, dark(), 0, 0.08, 0.18, t.g); const led = box(0.025, 0.015, 0.01, glowM(0xff4040), 0.03, 0.09, 0.192, t.g); t.glow.push([led, 3]); t.steam = [0.1, 0.3, 0]; }
  { const t = T("grill", 1.62, CT, 1.95, -Math.PI / 2); box(0.6, 0.06, 0.4, dark(), 0, 0.03, 0, t.g); for (let k = 0; k < 7; k++) { const l = box(0.52, 0.012, 0.018, glowM(0xff3a10), 0, 0.068, -0.15 + k * 0.05, t.g); t.glow.push([l, 2]); }
    box(0.08, 0.03, 0.06, M(0x111111), 0.34, 0.03, 0, t.g); }
  { const t = T("instantpot", 0.62, IT, 1.72, 0, 1.25); cyl(0.2, 0.19, 0.3, M(0xc9ced3, { metalness: 0.7, roughness: 0.28 }), 0, 0.15, 0, t.g); cyl(0.21, 0.21, 0.06, dark(), 0, 0.33, 0, t.g); cyl(0.025, 0.03, 0.05, dark(), 0.08, 0.38, 0, t.g);
    box(0.16, 0.12, 0.02, M(0x111111), 0, 0.15, 0.195, t.g); const d = box(0.1, 0.04, 0.01, glowM(0xff2a2a), 0, 0.17, 0.207, t.g); t.glow.push([d, 2.4]); t.steam = [0.08, 0.42, 0]; }

  // ---------------------------------------------------------------- outlines, faded and on states
  const steamTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, "rgba(255,255,255,.85)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const gray = new THREE.Color();
  for (const id in tools) {
    const t = tools[id]; t.parts = []; 
    const meshes = []; t.g.traverse((o) => { if (o.isMesh) meshes.push(o); });
    meshes.forEach((o) => { const m = o.material; t.parts.push({ o, base: m.color.clone(), op: m.opacity, tr: m.transparent });
    });
    if (t.steam) { t.puffs = Array.from({ length: 6 }, (_, i) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex, transparent: true, opacity: 0, depthWrite: false })); sp.position.set(...t.steam); sp.scale.setScalar(0.12); sp.userData.ph = i / 6; t.g.add(sp); return sp; }); }
  }
  // a soft halo around everything that lights up (a cheap bloom)
  const haloTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.35, "rgba(255,255,255,.45)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  for (const id in tools) for (const [m] of tools[id].glow) { const sz = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()), r = Math.max(sz.x, sz.z, sz.y) / tools[id].g.scale.x;
    const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: m.material.emissive, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    h.position.copy(m.position); h.scale.setScalar(Math.max(0.12, r * 2.2)); h.userData.halo = true; m.parent.add(h); (tools[id].halos = tools[id].halos || []).push(h); }
  // a warm pool of light on the counter under each appliance that's on (cheaper than a real light per tool)
  const poolTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(255,214,150,.9)"); g.addColorStop(0.45, "rgba(255,190,110,.35)"); g.addColorStop(1, "rgba(255,170,90,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  for (const id in tools) { const t = tools[id], sz = new THREE.Box3().setFromObject(t.g).getSize(new THREE.Vector3()), w = Math.max(sz.x, sz.z) / (t.g.scale.x || 1) * 2.4;
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(w, w), new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    pool.rotation.x = -Math.PI / 2; pool.position.y = 0.006; pool.userData.halo = true; pool.renderOrder = 2; t.g.add(pool); t.pool = pool; }
  const setState = (id, on) => { const t = tools[id]; t.on = on; (t.halos || []).forEach((h) => h.material.opacity = 0); if (t.pool) t.pool.material.opacity = on ? 0.5 : 0;
    for (const p of t.parts) { const m = p.o.material; if (on) { m.color.copy(p.base); m.opacity = p.op; m.transparent = p.tr; } else { const l = p.base.r * 0.3 + p.base.g * 0.59 + p.base.b * 0.11; gray.setRGB(l, l, l); m.color.copy(p.base).lerp(gray, 0.35).multiplyScalar(0.9); m.transparent = p.tr; m.opacity = p.op; }   // (off: the same real appliance, only a little quieter)
      if (m.emissive && !on) m.emissiveIntensity = 0; m.needsUpdate = true; }
    if (t.nameEl) t.nameEl.classList.toggle("on", on);
    if (t.puffs) t.puffs.forEach((s) => s.material.opacity = 0); };
  // a name tag over every appliance, so you can see what each one is (tap the tag or the appliance)
  const tagsEl = document.createElement("div"); tagsEl.className = "k3d-names"; host.appendChild(tagsEl);
  const anchors = {}; for (const id in tools) { const b = new THREE.Box3().setFromObject(tools[id].g); anchors[id] = new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y + 0.06, (b.min.z + b.max.z) / 2);
    if (id === "oven") anchors[id].set(0, 0.2, -0.5);                     // (the oven's tag goes on its door, under the stove's)
    const n = document.createElement("button"); n.type = "button"; n.className = "k3d-name"; n.dataset.id = id; n.textContent = NAMES[id]; tagsEl.appendChild(n); tools[id].nameEl = n;
    n.addEventListener("click", (e) => { e.stopPropagation(); const on = !tools[id].on; setState(id, on); onToggle(id, on); if (on) pop(id); kick(); }); }
  const v3 = new THREE.Vector3();
  function placeNames() { const W2 = host.clientWidth, H2 = host.clientHeight; for (const id in tools) { v3.copy(anchors[id]).project(camera); const el = tools[id].nameEl;
    const hw = (el.offsetWidth || 40) / 2 + 4, x = Math.max(hw, Math.min(W2 - hw, (v3.x + 1) / 2 * W2)), y = (1 - v3.y) / 2 * H2; el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`; el.style.visibility = v3.z < 1 && y > 26 && y < H2 - 40 ? "visible" : "hidden"; } }
  for (const id in tools) setState(id, selected.includes(id));

  scene.traverse((o) => { if (o.isMesh && !o.userData.hull && o.material && o.material.depthWrite !== false && !(o.material.transparent && o.material.opacity < 0.9)) { o.castShadow = o.position.y > 0.05 || !!o.parent.userData.id; o.receiveShadow = true; } });
  // a ring that pops out from a tool when you switch it on
  const ringTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"); x.strokeStyle = "rgba(255,255,255,.9)"; x.lineWidth = 4; x.beginPath(); x.arc(64, 64, 52, 0, 7); x.stroke(); return new THREE.CanvasTexture(c); })();
  const pops = [];
  function pop(id) { const t = tools[id], b = new THREE.Box3().setFromObject(t.g), c = b.getCenter(new THREE.Vector3()); const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex, transparent: true, depthTest: false }));
    sp.position.copy(c); sp.userData.t0 = performance.now(); sp.userData.s = b.getSize(new THREE.Vector3()).length(); scene.add(sp); pops.push(sp); }

  // ---------------------------------------------------------------- tap to toggle, drag to look around
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(); let down = null, lastX = 0;
  const el = renderer.domElement;
  el.addEventListener("pointerdown", (e) => { down = { x: e.clientX, y: e.clientY }; lastX = e.clientX; el.setPointerCapture(e.pointerId); });
  el.addEventListener("pointermove", (e) => { if (!down) return; const dx = e.clientX - lastX; lastX = e.clientX; if (Math.abs(e.clientX - down.x) > 6) { yaw = Math.max(-0.5, Math.min(0.5, yaw - dx * 0.006)); place(); kick(); } });
  el.addEventListener("pointerup", (e) => {
    const moved = down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8; down = null; if (moved) return;
    const r = el.getBoundingClientRect(); ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ptr, camera);
    const hits = ray.intersectObjects(Object.values(tools).map((t) => t.g), true).filter((h) => !h.object.userData.hull && !h.object.userData.halo && !h.object.isSprite);
    if (!hits.length) return; let o = hits[0].object; while (o && !o.userData.id) o = o.parent; if (!o) return;
    const id = o.userData.id, on = !tools[id].on; setState(id, on); onToggle(id, on); if (on) pop(id); kick();
  });
  // a small floating label where you tapped
  const tag = document.createElement("div"); tag.className = "k3d-tag"; host.appendChild(tag); let tagT = 0;
  function label(id, on, pt) { const v = pt.clone().project(camera); tag.textContent = NAMES[id] + (on ? " · on" : " · off"); tag.className = "k3d-tag show" + (on ? " on" : ""); tag.style.left = ((v.x + 1) / 2 * 100) + "%"; tag.style.top = ((1 - v.y) / 2 * 100) + "%"; clearTimeout(tagT); tagT = setTimeout(() => tag.className = "k3d-tag", 1400); }

  // ---------------------------------------------------------------- animation (runs only while something is on or you're dragging)
  let raf = 0, idleUntil = 0, alive = true;
  function frame() {
    raf = 0; if (!alive || !host.isConnected) { dispose(); return; }
    const t = performance.now() / 1000; let any = false;
    for (const id in tools) { const k = tools[id]; if (!k.on) continue; any = true;
      for (const [m, s] of k.glow) m.material.emissiveIntensity = s * (0.82 + 0.18 * Math.sin(t * (id === "grill" ? 9 : 3) + m.position.x * 7));
      (k.halos || []).forEach((h, i) => h.material.opacity = 0.34 + 0.08 * Math.sin(t * 3 + i));
      for (const [m, sp, ax] of k.spin) m.rotation[ax] += sp * 0.016;
      if (k.extra && k.extra.lid) k.extra.lid.rotation.x = id === "waffle" ? -0.08 - 0.06 * Math.sin(t * 2) : -0.05;
      if (k.extra && k.extra.lever) k.extra.lever.position.y = 0.09;
      if (k.extra && k.extra.bowl) { k.extra.a += 0.025; k.extra.bowl.position.x = -0.09 + Math.cos(k.extra.a) * 0.06; k.extra.bowl.position.z = Math.sin(k.extra.a) * 0.06; }
      if (k.extra && k.extra.liq) k.extra.liq.scale.y = 1 + 0.12 * Math.sin(t * 14);
      if (k.puffs) k.puffs.forEach((s) => { const ph = (t * 0.45 + s.userData.ph) % 1; s.position.set(k.steam[0] + Math.sin(ph * 6 + s.userData.ph * 9) * 0.04, k.steam[1] + ph * 0.55, k.steam[2]); s.scale.setScalar(0.08 + ph * 0.22); s.material.opacity = 0.55 * Math.sin(ph * Math.PI); });
    }
    for (const id in tools) { const k = tools[id]; if (k.on || !k.extra) continue; if (k.extra.lever) k.extra.lever.position.y = 0.2; if (k.extra.lid) k.extra.lid.rotation.x = 0; }
    for (let k = pops.length - 1; k >= 0; k--) { const sp = pops[k], a = (performance.now() - sp.userData.t0) / 600; if (a >= 1) { scene.remove(sp); sp.material.dispose(); pops.splice(k, 1); continue; } sp.scale.setScalar(sp.userData.s * (0.6 + a)); sp.material.opacity = 1 - a; }
    renderer.render(scene, camera); placeNames();
    if (any || pops.length || performance.now() < idleUntil) raf = requestAnimationFrame(frame);
  }
  function kick() { idleUntil = performance.now() + 400; if (!raf) raf = requestAnimationFrame(frame); }
  function dispose() { alive = false; cancelAnimationFrame(raf); renderer.dispose(); scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
  const vis = () => { if (!document.hidden) kick(); }; document.addEventListener("visibilitychange", vis);
  kick();
  return { set(id, on) { if (tools[id]) { setState(id, on); if (on) pop(id); kick(); } }, dispose };
}
export function webglOK() { try { const c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); } catch (e) { return false; } }
