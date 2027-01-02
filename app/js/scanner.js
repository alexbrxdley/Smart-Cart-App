// The camera scanner: reads UPC/EAN barcodes and QR codes from the live camera.
// Engine: ZXing-C++ compiled to WebAssembly (zxing-wasm, vendored): far faster and more forgiving than the old JavaScript port,
// reads at any angle, upside down, inverted, small or blurry. Android's built-in BarcodeDetector runs alongside it where it exists.
// Each frame is read whole, then the middle at full resolution (for small or distant codes), alternating.
let zx = null;
function loadZX() { if (window.ZXing) return Promise.resolve(); if (!zx) zx = new Promise((ok, no) => { const s = document.createElement("script"); s.src = "vendor/zxing/zxing.min.js"; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); return zx; }
const FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e", "qr_code", "code_128"];
let W = null;   // zxing-wasm module
let lastFmt = "";
// one name for a barcode type, whichever reader saw it: CODE128, EAN13, UPC, CODE39, QR, PDF417, DATAMATRIX
export function normFmt(f, code = "") { const x = String(f || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  if (/qr/.test(x)) return "QR"; if (/pdf417/.test(x)) return "PDF417"; if (/datamatrix/.test(x)) return "DATAMATRIX"; if (/code39/.test(x)) return "CODE39"; if (/itf/.test(x)) return "ITF";
  if (/upca|^upc$/.test(x)) return "UPC"; if (/ean13/.test(x)) return /^0\d{12}$/.test(code) ? "UPC" : "EAN13"; if (/ean8/.test(x)) return "EAN8"; if (/code128/.test(x)) return "CODE128";
  return /^\d{12}$/.test(code) ? "UPC" : /^\d{13}$/.test(code) ? "EAN13" : "CODE128"; }
export async function wasm() {
  if (W) return W; if (typeof WebAssembly !== "object") throw new Error("no wasm");
  const base = new URL("../vendor/zxing-wasm/", import.meta.url).href, m = await import("../vendor/zxing-wasm/reader/index.js");
  // (the reader's file is fetched here and handed over whole: inside the phone apps, WebAssembly can refuse to stream it)
  const bin = await fetch(base + "zxing_reader.wasm").then((r) => r.ok || r.status === 0 ? r.arrayBuffer() : Promise.reject(new Error("wasm " + r.status)));
  await m.prepareZXingModule({ overrides: { wasmBinary: bin, locateFile: (path, prefix) => path.endsWith(".wasm") ? base + path : prefix + path }, fireImmediately: true }); W = m; return W;
}
const WOPT = { formats: ["EAN13", "EAN8", "UPCA", "UPCE", "QRCode", "Code128", "Code39", "ITF", "DataMatrix", "PDF417"], tryHarder: true, tryRotate: true, tryInvert: true, tryDownscale: true, maxNumberOfSymbols: 1 };
// unsharp mask on brightness: makes slightly blurry bars crisp again (camera shake, focus hunting)
export function sharpen(d, k = 2, R = 2) {
  const w = d.width, h = d.height, a = d.data, n = w * h, g = new Float32Array(n), b = new Float32Array(n), t = new Float32Array(n), D = 2 * R + 1;
  for (let j = 0; j < n; j++) g[j] = a[j * 4] * 0.3 + a[j * 4 + 1] * 0.59 + a[j * 4 + 2] * 0.11;
  for (let y = 0; y < h; y++) { const o = y * w; let s = 0; for (let x = -R; x <= R; x++) s += g[o + Math.min(w - 1, Math.max(0, x))]; for (let x = 0; x < w; x++) { t[o + x] = s / D; s += g[o + Math.min(w - 1, x + R + 1)] - g[o + Math.max(0, x - R)]; } }
  for (let x = 0; x < w; x++) { let s = 0; for (let y = -R; y <= R; y++) s += t[Math.min(h - 1, Math.max(0, y)) * w + x]; for (let y = 0; y < h; y++) { b[y * w + x] = s / D; s += t[Math.min(h - 1, y + R + 1) * w + x] - t[Math.max(0, y - R) * w + x]; } }
  for (let j = 0; j < n; j++) { const v = g[j] + k * (g[j] - b[j]); a[j * 4] = a[j * 4 + 1] = a[j * 4 + 2] = v < 0 ? 0 : v > 255 ? 255 : v; }
  return d;
}
const SHARP = Object.assign({}, { formats: ["EAN13", "EAN8", "UPCA", "UPCE", "QRCode", "Code128", "DataMatrix"], tryHarder: true, tryRotate: true, tryInvert: false, tryDownscale: true, maxNumberOfSymbols: 1, binarizer: "FixedThreshold" });
// UPC/EAN check digit (a second guard against misreads)
export function checkDigitOK(c) { if (!/^\d{8}$|^\d{12,13}$/.test(c)) return true; const d = c.padStart(13, "0").split("").map(Number); const sum = d.slice(0, 12).reduce((t, v, i) => t + v * (i % 2 ? 3 : 1), 0); return (10 - sum % 10) % 10 === d[12]; }
const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("timeout")), ms))]);
// The iPhone's own full-screen barcode camera. Only the spare now: the camera opens inside the Scan window (below), and this is used
// if that one can't start. -> { code, fmt } | { cancelled } | { blocked } | null: not there, or it didn't work
export const nativeReady = () => { const C = window.Capacitor; return !!(C && C.isNativePlatform && C.isNativePlatform() && C.getPlatform() === "ios" && !(C.isPluginAvailable && !C.isPluginAvailable("CapacitorBarcodeScanner")) && C.Plugins && C.Plugins.CapacitorBarcodeScanner); };
export async function nativeScan() {
  if (!nativeReady()) return null; const P = window.Capacitor.Plugins.CapacitorBarcodeScanner;
  try {
    const r = await P.scanBarcode({ hint: 17, scanInstructions: "Point at the barcode", scanButton: false, scanText: "", cameraDirection: 1, scanOrientation: 1, vibrateOnScan: true });
    const t = String((r && r.ScanResult) || "").trim(); return t ? { code: t, fmt: normFmt(["qr", "", "", "code39", "", "code128", "datamatrix", "", "itf", "ean13", "ean8", "pdf417", "", "", "upca", "upce"][r.format] || "", t) } : null;
  } catch (e) { const c = String((e && e.code) || "") + " " + String((e && e.message) || ""); return /0006|cancel/i.test(c) ? { cancelled: true } : /0007|permission|denied/i.test(c) ? { blocked: true } : null; }
}
export async function startScanner(box, onCode, { onStatus = () => {} } = {}) {
  box.innerHTML = `<video playsinline muted autoplay></video><div class="sc-frame"><i></i></div><div class="sc-line"></div>`;
  const video = box.querySelector("video");
  let stream, stopped = false, timer = 0, detector = null, Z = null, reader = null;
  const stop = () => { stopped = true; clearTimeout(timer); if (stream) stream.getTracks().forEach((t) => t.stop()); };
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { onStatus("nocamera"); return { stop, torch: async () => false }; }
  const ask = (c) => navigator.mediaDevices.getUserMedia({ audio: false, video: c });
  try { stream = await ask({ facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } }); }
  catch (e) { if (e && e.name === "NotAllowedError") { onStatus("blocked"); return { stop, torch: async () => false }; }
    try { stream = await ask({ facingMode: "environment" }); } catch (e2) { onStatus(e2 && e2.name === "NotAllowedError" ? "blocked" : "nocamera"); return { stop, torch: async () => false }; } }
  // an iPhone with two or three back cameras: the one that switches lenses by itself focuses up close, as its Camera app does
  // (the plain one can't get a small barcode sharp)
  try { if (/iPhone|iPad/.test(navigator.userAgent)) { const all = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput"), best = all.find((d) => /back triple/i.test(d.label)) || all.find((d) => /back dual wide/i.test(d.label)), now = stream.getVideoTracks()[0];
    if (best && now.getSettings().deviceId !== best.deviceId) { now.stop(); stream = await ask({ deviceId: { exact: best.deviceId }, width: { ideal: 1920 }, height: { ideal: 1080 } }).catch(() => ask({ facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } })); } } } catch (e) {}
  if (stopped) { stream.getTracks().forEach((t) => t.stop()); return { stop, torch: async () => false }; }
  video.setAttribute("playsinline", ""); video.muted = true; video.srcObject = stream; await within(video.play(), 2500).catch(() => {});
  const track = stream.getVideoTracks()[0], caps = track.getCapabilities ? track.getCapabilities() : {};
  try { if ((caps.focusMode || []).includes("continuous")) await track.applyConstraints({ advanced: [{ focusMode: "continuous" }] }); } catch (e) {}
  // phones with several lenses can't focus up close on the main one: a little zoom lets you hold the phone farther away, where it focuses
  let zoom = null; if (caps.zoom && caps.zoom.max > 1) { zoom = { min: caps.zoom.min || 1, max: Math.min(caps.zoom.max, 4), v: Math.min(2, caps.zoom.max) }; try { await track.applyConstraints({ advanced: [{ zoom: zoom.v }] }); } catch (e) { zoom = null; } }
  if ("BarcodeDetector" in window) { try { const ok = await window.BarcodeDetector.getSupportedFormats(); const f = FORMATS.filter((x) => ok.includes(x)); if (f.includes("ean_13")) detector = new window.BarcodeDetector({ formats: f }); } catch (e) {} }
  try { Z = await within(wasm(), 6000); } catch (e) { console.warn("zxing-wasm", e); wasm().then((m) => { Z = m; }).catch(() => {}); }   // (slow to load: start with the other reader, and switch when it arrives)
  if (!Z && !detector) { await loadZX(); const X = window.ZXing, h = new Map(); h.set(X.DecodeHintType.POSSIBLE_FORMATS, [X.BarcodeFormat.EAN_13, X.BarcodeFormat.EAN_8, X.BarcodeFormat.UPC_A, X.BarcodeFormat.UPC_E, X.BarcodeFormat.QR_CODE, X.BarcodeFormat.CODE_128]); h.set(X.DecodeHintType.TRY_HARDER, true); reader = new X.MultiFormatReader(); reader.setHints(h); }
  onStatus("scanning");
  const cv = document.createElement("canvas"), cx = cv.getContext("2d", { willReadFrequently: true });
  let turn = 0, busy = false;
  const grab = (center) => { const vw = video.videoWidth, vh = video.videoHeight;
    // what's in the window (it shows the middle of the camera's picture, filled to its shape), or only what's in the rectangle with
    // a little around it, at full resolution
    const bw = box.clientWidth || vw, bh = box.clientHeight || vh, z = Math.max(bw / vw, bh / vh), fr = box.querySelector(".sc-frame"), fw = Math.min(bw, (fr ? fr.clientWidth : bw * 0.84) + 28), fh = Math.min(bh, (fr ? fr.clientHeight : bh * 0.44) + 36);
    const sw = Math.min(vw, (center ? fw : bw) / z), sh = Math.min(vh, (center ? fh : bh) / z), sx = (vw - sw) / 2, sy = (vh - sh) / 2, k = Math.min(1, (center ? 1600 : 1280) / Math.max(sw, sh));
    cv.width = Math.round(sw * k); cv.height = Math.round(sh * k); cx.drawImage(video, sx, sy, sw, sh, 0, 0, cv.width, cv.height); return cx.getImageData(0, 0, cv.width, cv.height); };
  // five ways to look, taken in turn: the whole frame; the whole frame sharpened; the middle at full resolution, plain and sharpened;
  // and (every fifth frame) Android's detector or the older ZXing, which each catch a few codes the others miss
  let js = null; loadZX().then(() => { const X = window.ZXing, h = new Map(); h.set(X.DecodeHintType.POSSIBLE_FORMATS, [X.BarcodeFormat.EAN_13, X.BarcodeFormat.EAN_8, X.BarcodeFormat.UPC_A, X.BarcodeFormat.UPC_E, X.BarcodeFormat.QR_CODE]); h.set(X.DecodeHintType.TRY_HARDER, true); js = new X.MultiFormatReader(); js.setHints(h); }).catch(() => {});
  const read = async () => {
    const mode = turn++ % 5;
    if (Z && mode < 4) { try { const d = grab(mode >= 2); const r = await Z.readBarcodes(mode % 2 ? sharpen(d) : d, mode % 2 ? SHARP : WOPT); if (r.length && r[0].text) { lastFmt = r[0].format; return r[0].text; } } catch (e) {} return null; }
    if (detector) { try { const r = await detector.detect(video); if (r.length) { lastFmt = r[0].format; return r[0].rawValue; } } catch (e) {} return null; }
    if (js) { try { const X = window.ZXing, d = grab(false); cv.width = d.width; cv.height = d.height; cx.putImageData(d, 0, 0); const t = js.decodeWithState(new X.BinaryBitmap(new X.HybridBinarizer(new X.HTMLCanvasElementLuminanceSource(cv)))).getText(); return t ? "js:" + t : null; } catch (e) { return null; } }
    if (Z) return null;
    if (detector) { try { const r = await detector.detect(video); if (r.length) { lastFmt = r[0].format; return r[0].rawValue; } } catch (e) {} return null; }
    try { const X = window.ZXing, d = grab(mode === 1); cv.width = d.width; cv.height = d.height; cx.putImageData(d, 0, 0); return reader.decodeWithState(new X.BinaryBitmap(new X.HybridBinarizer(new X.HTMLCanvasElementLuminanceSource(cv)))).getText(); } catch (e) { return null; }
  };
  let last = "", same = 0;
  const tick = async () => {
    if (stopped) return;
    if (!busy && video.readyState >= 2 && video.videoWidth) { busy = true; let code = null; try { code = await within(read(), 3000); } catch (e) {} busy = false;
      const weak = code && code.startsWith("js:"), c = weak ? code.slice(3) : code;
      if (c && !stopped && checkDigitOK(c)) {
        // ZXing-C++ checks its own codes; a read from the older engines must repeat (or match ZXing-C++) before we trust it
        if (c === last) same++; else same = 1; last = c;
        const strong = Z && !weak && !(detector && (turn - 1) % 5 === 4);
        if (strong || same >= 2 || /[^0-9]/.test(c)) { const code = c; navigator.vibrate && navigator.vibrate(60); box.classList.add("hit"); stop(); onCode(code, normFmt(lastFmt, code)); return; } } }
    // (a plain timer, not the video's own frame signal: on iPhones that signal can stop, and the scanner with it)
    if (video.paused && !document.hidden) video.play().catch(() => {});
    if (!told && performance.now() - t0 > 9000) { told = true; onStatus("slow"); }
    timer = setTimeout(tick, 30);
  };
  let told = false; const t0 = performance.now();
  // the camera stopped (a call, another app): start it again instead of showing a frozen picture
  const again = async () => { if (stopped || track.readyState === "live" && stream.active) return; try { const s2 = await ask({ facingMode: { ideal: "environment" } }); if (stopped) return s2.getTracks().forEach((t) => t.stop()); stream = s2; video.srcObject = s2; video.play().catch(() => {}); } catch (e) {} };
  track.addEventListener("ended", again);
  tick();
  let lit = false;
  return { stop, hasTorch: !!caps.torch, zoom, setZoom: async (v) => { try { await track.applyConstraints({ advanced: [{ zoom: v }] }); } catch (e) {} },
    torch: async () => { try { lit = !lit; await track.applyConstraints({ advanced: [{ torch: lit }] }); return lit; } catch (e) { return false; } } };
}

// read every barcode in a still photo (used by the fridge scan)
export async function barcodesInImage(img) {
  try { const Z = await wasm(), cv = document.createElement("canvas"), W0 = img.naturalWidth || img.width, H0 = img.naturalHeight || img.height, k = Math.min(1, 2400 / Math.max(W0, H0)); cv.width = Math.round(W0 * k); cv.height = Math.round(H0 * k);
    const c = cv.getContext("2d", { willReadFrequently: true }); c.drawImage(img, 0, 0, cv.width, cv.height);
    const r = await Z.readBarcodes(c.getImageData(0, 0, cv.width, cv.height), Object.assign({}, WOPT, { formats: ["EAN13", "EAN8", "UPCA", "UPCE"], maxNumberOfSymbols: 20 }));
    const out = [...new Set(r.map((x) => x.text).filter((t) => t && checkDigitOK(t)))]; if (out.length) return out; } catch (e) {}
  if ("BarcodeDetector" in window) { try { const d = new window.BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e"] }); return [...new Set((await d.detect(img)).map((r) => r.rawValue))]; } catch (e) {} }
  await loadZX(); const Z = window.ZXing, out = new Set(), cv = document.createElement("canvas"), cx = cv.getContext("2d", { willReadFrequently: true });
  const r = new Z.MultiFormatReader(), h = new Map(); h.set(Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A, Z.BarcodeFormat.UPC_E]); h.set(Z.DecodeHintType.TRY_HARDER, true); r.setHints(h);
  const W = img.naturalWidth || img.width, H = img.naturalHeight || img.height;
  for (const g of [1, 2, 3]) for (let i = 0; i < g; i++) for (let j = 0; j < g; j++) { // whole photo, then halves, then thirds
    const w = W / g, hh = H / g, k = Math.min(1, 1400 / Math.max(w, hh)); cv.width = Math.round(w * k); cv.height = Math.round(hh * k); cx.drawImage(img, i * w, j * hh, w, hh, 0, 0, cv.width, cv.height);
    try { out.add(r.decodeWithState(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(cv)))).getText()); } catch (e) {}
  }
  return [...out];
}

// a barcode or QR code in a photo you took (the phone's own camera app focuses up close better than a browser can)
export async function readPhoto(file) {
  const img = new Image(), url = URL.createObjectURL(file); img.src = url; await img.decode(); URL.revokeObjectURL(url);
  const Z = await wasm(), cv = document.createElement("canvas"), W0 = img.naturalWidth, H0 = img.naturalHeight;
  for (const max of [1600, 2600, 1000]) { const k = Math.min(1, max / Math.max(W0, H0)); cv.width = Math.round(W0 * k); cv.height = Math.round(H0 * k);
    const c = cv.getContext("2d", { willReadFrequently: true }); c.drawImage(img, 0, 0, cv.width, cv.height);
    for (const sh of [false, true]) { const d = c.getImageData(0, 0, cv.width, cv.height); const r = await Z.readBarcodes(sh ? sharpen(d) : d, sh ? SHARP : WOPT); const t = r.find((x) => x.text && checkDigitOK(x.text)); if (t) return t.text; } }
  return null;
}
