// Store cards: your loyalty and membership cards on your phone, shown as the same barcode the plastic card has,
// so the cashier (or the self-checkout scanner) scans your phone. That works today at any store whose card has a barcode.
// What it can't do: no app can make its own QR code that a store's register accepts; that needs the store's own system.
import { S, save, $, $$, esc, toast, sheet, storeById } from "./core.js";
import { icon } from "./icons.js";

// how each store's program works at the register
export const PROGRAMS = {
  aldi: { name: null, how: "none", note: "ALDI has no loyalty card, no app coupons and doesn't take store coupons from other apps. Its low prices and weekly ad are already in Smart Cart; just pay." },
  walmart: { name: null, how: "none", note: "Walmart has no loyalty card. Walmart+ members can use Scan & Go in the Walmart app." },
  hannaford: { name: "My Hannaford Rewards", how: "phone", note: "Enter your phone number at the register or scan your card." },
  pricechopper: { name: "AdvantEdge Rewards", how: "card", note: "Scan your AdvantEdge card, or enter your phone number." },
  stopandshop: { name: "Stop & Shop Card", how: "card", note: "Scan your card, or enter your phone number." },
  kroger: { name: "Kroger Plus Card", how: "card", note: "Scan your card or enter your Alt ID (usually your phone number)." }, smiths: { name: "Smith's Rewards", how: "card" }, fredmeyer: { name: "Fred Meyer Rewards", how: "card" }, harristeeter: { name: "VIC card", how: "card" },
  target: { name: "Target Circle", how: "phone", note: "Give your phone number, or show the barcode from the Target app." },
  shoprite: { name: "Price Plus club card", how: "card" }, wegmans: { name: "Shoppers Club", how: "card" }, giant: { name: "Giant Choice Card", how: "card" }, gianteagle: { name: "myPerks", how: "card" }, foodlion: { name: "MVP card", how: "card" },
  safeway: { name: "Safeway for U", how: "phone" }, albertsons: { name: "Albertsons for U", how: "phone" }, jewelosco: { name: "Jewel-Osco for U", how: "phone" }, publix: { name: "Club Publix", how: "phone" }, heb: { name: "H-E-B account", how: "phone" }, meijer: { name: "mPerks", how: "phone" },
  hyvee: { name: "Hy-Vee Perks", how: "card" }, schnucks: { name: "Schnucks Rewards", how: "card" }, foodcity: { name: "ValuCard", how: "card" }, lidl: { name: "Lidl Plus", how: "app", note: "Lidl Plus shows its own code in the Lidl app." },
  costco: { name: "Costco membership", how: "app", note: "Costco checks the digital card in the Costco app (or your plastic card)." }, sams: { name: "Sam's Club membership", how: "card" }, bjs: { name: "BJ's membership", how: "card" },
  cvs: { name: "ExtraCare", how: "card" }, dollargeneral: { name: "myDG", how: "phone" }
};
export const myCard = (store) => (S.cards || []).find((c) => c.store === store);
const guessFmt = (n) => /^\d{12}$/.test(n) ? "UPC" : /^\d{13}$/.test(n) ? "EAN13" : /^\d{8}$/.test(n) ? "EAN8" : "CODE128";
const loadJB = () => window.JsBarcode ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement("script"); s.src = "vendor/jsbarcode/JsBarcode.all.min.js"; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
// draw a card's barcode into an element (falls back to CODE128, which encodes anything, if the number doesn't fit the format)
export async function drawCode(el, c, big = false) {
  if (c.format === "QR") { const q = window.qrcode(0, "M"); q.addData(c.number); q.make(); el.innerHTML = q.createSvgTag({ cellSize: big ? 8 : 4, margin: 2, scalable: true }); return; }
  if (c.format === "phone") { el.innerHTML = `<div class="phonecode">${esc(c.number)}</div>`; return; }
  await loadJB(); el.innerHTML = `<svg></svg>`; const svg = el.firstChild, fmt = { UPC: "UPC", EAN13: "EAN13", EAN8: "EAN8", CODE39: "CODE39", ITF: "ITF", CODE128: "CODE128" }[c.format] || "CODE128";
  const o = { format: fmt, displayValue: true, fontSize: big ? 20 : 14, height: big ? 140 : 70, width: big ? 3 : 2, margin: 12, background: "#ffffff" };
  try { window.JsBarcode(svg, c.number, o); } catch (e) { window.JsBarcode(svg, c.number, Object.assign(o, { format: "CODE128" })); }
}
// full screen, white, bright: hold it under the scanner
export function showCard(c) {
  const s = storeById(c.store) || { name: c.name, color: "#17261D" };
  const w = document.createElement("div"); w.className = "cardfull"; w.innerHTML = `<div class="cf-top" style="background:${esc(s.color)}"><b>${esc(s.name)}</b><span>${esc(c.name || (PROGRAMS[c.store] || {}).name || "Card")}</span></div>
    <div class="cf-code" id="cfc"></div><p class="small center">Turn your screen brightness all the way up. Hold the phone flat under the scanner, 4–6 inches away.</p><button class="btn big" id="cfx">Done</button>`;
  document.body.appendChild(w); drawCode($("#cfc", w), c, true);
  let lock = null; if (navigator.wakeLock) navigator.wakeLock.request("screen").then((l) => lock = l).catch(() => {});
  $("#cfx", w).onclick = () => { if (lock) lock.release().catch(() => {}); w.remove(); };
}
// add or edit a card: scan the plastic card, or type the number
export function cardSheet(store, after, existing) {
  const P = PROGRAMS[store] || {}, s = storeById(store) || { name: "Store" };
  sheet(`<h3>${esc(s.name)} card</h3>${P.note ? `<p class="small muted">${esc(P.note)}</p>` : ""}
    ${P.how === "none" ? "" : `<button class="btn big" id="csc">${icon("scan-barcode", 20)} Scan the barcode on your card</button><div id="ccam" class="ccam"></div>
    <p class="small center muted">or type it</p><input class="search" id="cnum" inputmode="text" placeholder="Card number${P.how === "phone" ? " or phone number" : ""}" value="${esc(existing ? existing.number : "")}">
    <div class="seg sm" id="cfm">${[["auto", "Barcode"], ["QR", "QR code"], ["phone", "Phone number"]].map(([k, l]) => `<button data-f="${k}" class="${(existing ? (existing.format === "QR" ? "QR" : existing.format === "phone" ? "phone" : "auto") : P.how === "phone" ? "phone" : "auto") === k ? "on" : ""}">${l}</button>`).join("")}</div>
    <div id="cprev" class="cprev"></div><button class="btn big" id="csv">Save card</button>${existing ? `<button class="btn ghost bad" id="cdel">Remove card</button>` : ""}`}`, (sh, close) => {
    if (P.how === "none") return;
    let fmt = existing ? existing.format : P.how === "phone" ? "phone" : "", cam = null;
    const cur = () => { const n = $("#cnum", sh).value.trim().replace(/\s+/g, P.how === "phone" && fmt === "phone" ? " " : ""); const mode = $("#cfm .on", sh).dataset.f; return { store, name: P.name || "", number: n, format: mode === "auto" ? (fmt && fmt !== "QR" && fmt !== "phone" ? fmt : guessFmt(n)) : mode }; };
    const prev = () => { const c = cur(); if (c.number) drawCode($("#cprev", sh), c); else $("#cprev", sh).innerHTML = ""; };
    $$("#cfm button", sh).forEach((b) => b.onclick = () => { $$("#cfm button", sh).forEach((x) => x.classList.toggle("on", x === b)); fmt = b.dataset.f === "auto" ? "" : b.dataset.f; prev(); });
    $("#cnum", sh).oninput = prev; prev();
    $("#csc", sh).onclick = async () => { const { startScanner } = await import("./scanner.js"); const holder = $("#ccam", sh); holder.innerHTML = ""; holder.classList.add("on");
      cam = await startScanner(holder, (code, f) => { holder.classList.remove("on"); holder.innerHTML = ""; $("#cnum", sh).value = code; fmt = f || guessFmt(code);
        $$("#cfm button", sh).forEach((x) => x.classList.toggle("on", x.dataset.f === (fmt === "QR" ? "QR" : "auto"))); prev(); toast("Card read"); }, { onStatus: (st) => { if (st === "blocked" || st === "nocamera") toast("Camera not available: type the number"); } }); };
    $("#csv", sh).onclick = () => { if (cam) cam.stop(); const c = cur(); if (c.number.replace(/\D/g, "").length < 4 && c.format !== "QR") return toast("Enter the card number"); S.cards = (S.cards || []).filter((x) => x.store !== store); S.cards.push(c); save(); toast("Card saved"); close(); after && after(); };
    const d = $("#cdel", sh); if (d) d.onclick = () => { S.cards = (S.cards || []).filter((x) => x.store !== store); save(); close(); after && after(); };
    const obs = new MutationObserver(() => { if (!document.body.contains(sh)) { if (cam) cam.stop(); obs.disconnect(); } }); obs.observe(document.body, { childList: true });
  });
}
