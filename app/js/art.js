// Food illustrations, drawn for Smart Cart: flat cartoon style, 64x64, outlined in a darker shade of each fill.
// food(id) gives a catalog item's picture; pkg() draws packaged goods; plate() composes a dish from its ingredients.
const sh = (hex, k) => { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = (c) => Math.max(0, Math.min(255, Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k))); return "#" + ((1 << 24) + (f(r) << 16) + (f(g) << 8) + f(b)).toString(16).slice(1); };
const O = (c) => `fill="${c}" stroke="${sh(c, -0.42)}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"`;
const L = (c, w = 2.2) => `fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
const HI = (x, y, rx, ry, r = -30) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fff" opacity=".38" transform="rotate(${r} ${x} ${y})"/>`;
const svg = (body) => `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const LEAF = "#5DB34A", STEM = "#7A4B2A";

// ---------------------------------------------------------------- produce
const round = (c, { leaf = true, stem = true, r = 21, cy = 36, dimple = false, dots = null } = {}) =>
  `${stem ? `<path d="M32 ${cy - r + 3} C32 ${cy - r - 4} 33 ${cy - r - 7} 35 ${cy - r - 9}" ${L(STEM, 3)}/>` : ""}${leaf ? `<path d="M34 ${cy - r - 4} C40 ${cy - r - 12} 49 ${cy - r - 9} 50 ${cy - r - 6} C45 ${cy - r - 1} 38 ${cy - r - 1} 34 ${cy - r - 4}Z" ${O(LEAF)}/>` : ""}
  <circle cx="32" cy="${cy}" r="${r}" ${O(c)}/>${dimple ? `<path d="M27 ${cy - r + 2} Q32 ${cy - r + 6} 37 ${cy - r + 2}" ${L(sh(c, -0.42), 2)}/>` : ""}${dots ? Array.from({ length: 9 }, (_, i) => `<circle cx="${20 + (i * 7) % 24}" cy="${cy - 10 + Math.floor(i / 3) * 9}" r="1" fill="${dots}"/>`).join("") : ""}${HI(24, cy - 8, 6, 3.5)}`;
const P = {
  apple: () => round("#E5483B", { dimple: true }),
  orange: () => round("#F59A23", { stem: false, dots: "#D97C0E" }),
  lemon: () => `<path d="M10 34 C10 20 22 13 32 13 C42 13 54 20 54 34 C54 46 44 53 32 53 C20 53 10 46 10 34Z" ${O("#F7D33D")}/><circle cx="9" cy="33" r="3" ${O("#F7D33D")}/>${HI(24, 24, 8, 3.5)}`,
  lime: () => `<circle cx="32" cy="34" r="19" ${O("#8BC34A")}/><circle cx="32" cy="34" r="12" fill="#C5E1A5" stroke="#6E9A3A" stroke-width="1.5"/>${[0, 60, 120, 180, 240, 300].map((a) => `<path d="M32 34 L${32 + 11 * Math.cos(a * Math.PI / 180)} ${34 + 11 * Math.sin(a * Math.PI / 180)}" ${L("#8BC34A", 1.6)}/>`).join("")}`,
  tomato: () => `<circle cx="32" cy="36" r="20" ${O("#E8412E")}/><path d="M22 18 L28 22 L32 15 L36 22 L42 18 L38 25 L26 25Z" ${O(LEAF)}/>${HI(24, 30, 6, 3.5)}`,
  grapes: () => `<path d="M33 8 C34 12 34 14 32 16" ${L(STEM, 3)}/><path d="M34 12 C40 6 48 9 49 12 C44 16 38 15 34 12Z" ${O(LEAF)}/>${[[24, 22], [33, 21], [42, 22], [28, 31], [37, 31], [46, 30], [24, 40], [33, 40], [42, 40], [28, 49], [37, 49], [33, 57]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" ${O("#8E5BB8")}/>`).join("")}`,
  blueberry: () => [[22, 38], [40, 40], [31, 26]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="12" ${O("#4F63B5")}/><path d="M${x - 4} ${y - 9} l4 3 l4 -3" ${L("#2F3C78", 2)}/>${HI(x - 5, y + 1, 3, 2)}`).join(""),
  strawberry: () => `<path d="M32 58 C18 50 11 38 13 28 C15 20 24 19 32 22 C40 19 49 20 51 28 C53 38 46 50 32 58Z" ${O("#E43D4B")}/><path d="M20 20 L26 22 L32 13 L38 22 L44 20 L40 26 L24 26Z" ${O(LEAF)}/>${[[24, 33], [32, 31], [40, 33], [27, 41], [36, 41], [31, 49], [22, 42 - 6], [43, 40]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="1.2" ry="1.8" fill="#F8D66B"/>`).join("")}`,
  banana: () => `<path d="M12 22 C14 40 30 52 52 46 C54 45 54 41 51 41 C34 44 22 36 18 20 C17 17 12 18 12 22Z" ${O("#F6D343")}/><path d="M12 22 L10 16 L15 15 L17 19" ${O(STEM)}/><path d="M18 26 C22 36 32 42 46 42" ${L("#E0B52A", 1.8)}/>`,
  avocado: () => `<path d="M32 8 C42 8 46 20 50 32 C54 46 45 57 32 57 C19 57 10 46 14 32 C18 20 22 8 32 8Z" ${O("#4F7D2B")}/><path d="M32 13 C40 13 42 23 45 33 C48 44 41 52 32 52 C23 52 16 44 19 33 C22 23 24 13 32 13Z" fill="#D7E77A"/><circle cx="32" cy="38" r="9" ${O("#9A5B2E")}/>${HI(29, 35, 3, 2)}`,
  pineapple: () => `<path d="M32 22 L24 4 L30 10 L32 2 L34 10 L40 4Z" ${O(LEAF)}/><ellipse cx="32" cy="40" rx="15" ry="20" ${O("#F2B63A")}/><path d="M20 30 L44 52 M18 42 L36 58 M26 22 L46 40 M44 30 L20 52 M46 42 L28 58 M38 22 L18 40" ${L("#C98A16", 1.6)}/>`,
  onion: () => `<path d="M32 10 C33 6 34 5 36 4" ${L("#B98A44", 2.5)}/><path d="M32 12 C46 20 54 30 50 42 C47 52 40 56 32 56 C24 56 17 52 14 42 C10 30 18 20 32 12Z" ${O("#E4B866")}/><path d="M32 14 C26 26 25 42 30 55 M32 14 C38 26 39 42 34 55" ${L("#C2913C", 1.6)}/>${HI(22, 32, 4, 7, 15)}`,
  garlic: () => `<path d="M32 8 C33 12 33 14 32 16" ${L("#C9B892", 3)}/><path d="M32 16 C44 20 52 30 50 42 C48 52 40 56 32 56 C24 56 16 52 14 42 C12 30 20 20 32 16Z" ${O("#F3EBDD")}/><path d="M32 18 C28 30 28 44 32 55 M24 22 C20 34 21 46 26 54 M40 22 C44 34 43 46 38 54" ${L("#D4C3A3", 1.6)}/>`,
  potato: () => `<path d="M10 34 C8 22 20 15 34 16 C49 17 57 26 54 38 C51 50 38 53 26 51 C15 49 11 42 10 34Z" ${O("#C79A5B")}/>${[[22, 28], [38, 25], [44, 40], [28, 42]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#8E6634"/>`).join("")}${HI(22, 24, 6, 3)}`,
  sweetpotato: () => `<path d="M6 36 C10 24 26 20 40 22 C52 24 60 30 57 38 C54 46 38 48 24 46 C12 44 4 42 6 36Z" ${O("#C0582F")}/><path d="M2 38 L8 37 M57 34 L62 32" ${L("#8C3B1C", 2)}/>${HI(24, 28, 7, 2.5, -10)}`,
  carrot: () => `<path d="M30 14 C24 6 20 6 17 8 C20 11 24 14 30 16Z M33 14 C33 6 36 3 39 3 C39 8 37 12 34 16Z M35 15 C42 8 47 9 49 11 C45 14 40 16 36 17Z" ${O(LEAF)}/><path d="M24 18 C30 14 40 16 42 22 C38 34 30 48 22 58 C20 60 18 59 18 56 C18 44 20 28 24 18Z" ${O("#F28A2E")}/><path d="M25 28 L31 30 M23 38 L28 39 M21 47 L25 48" ${L("#C9631A", 1.8)}/>`,
  broccoli: () => `<path d="M27 38 L24 58 L40 58 L37 38Z" ${O("#8BC34A")}/>${[[20, 30, 10], [32, 22, 12], [44, 30, 10], [26, 38, 9], [38, 38, 9]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" ${O("#3E8E3A")}/>`).join("")}${HI(28, 18, 4, 2)}`,
  leafy: (c) => `<path d="M32 58 C14 52 8 36 12 24 C16 12 26 8 32 8 C38 8 48 12 52 24 C56 36 50 52 32 58Z" ${O(c)}/><path d="M32 56 L32 14 M32 26 L22 20 M32 34 L20 30 M32 42 L22 40 M32 26 L42 20 M32 34 L44 30 M32 42 L42 40" ${L(sh(c, 0.45), 2)}/>`,
  lettuce: () => `<path d="M10 40 C8 26 18 14 32 14 C46 14 56 26 54 40 C52 52 42 56 32 56 C22 56 12 52 10 40Z" ${O("#8CCB5E")}/><path d="M16 38 C18 26 26 20 32 20 C38 20 46 26 48 38 M22 46 C24 36 28 30 32 30 C36 30 40 36 42 46" ${L("#5E9E35", 2)}/>`,
  cabbage: () => `<circle cx="32" cy="35" r="21" ${O("#B7D98C")}/><path d="M14 30 C22 22 42 22 50 30 M16 42 C24 34 40 34 48 42 M32 15 C26 26 26 44 32 56" ${L("#86B35C", 2)}/>`,
  celery: () => [22, 32, 42].map((x, i) => `<path d="M${x - 4} 58 L${x - 3} 22 L${x + 3} 22 L${x + 4} 58Z" ${O("#A9D07A")}/><path d="M${x} 22 C${x - 6} 12 ${x - 3} 6 ${x} 6 C${x + 3} 6 ${x + 6} 12 ${x} 22Z" ${O(LEAF)}/>`).join(""),
  herb: () => `<path d="M32 58 L32 30 M32 40 L22 30 M32 46 L42 36" ${L("#3E7F2E", 2.4)}/>${[[32, 22], [20, 26], [44, 30], [24, 16], [40, 16]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" ${O("#4CAF50")}/>`).join("")}`,
  greenonion: () => [24, 32, 40].map((x) => `<path d="M${x - 3} 58 L${x - 2} 36 L${x + 2} 36 L${x + 3} 58Z" ${O("#F1F1E6")}/><path d="M${x - 2} 37 C${x - 4} 22 ${x - 2} 10 ${x} 4 C${x + 2} 10 ${x + 4} 22 ${x + 2} 37Z" ${O("#4CAF50")}/>`).join(""),
  pepper: () => `<path d="M30 14 C30 8 34 6 37 5" ${L("#3E7F2E", 3.5)}/><path d="M16 26 C16 16 26 14 32 17 C38 14 48 16 48 26 C48 40 44 56 36 56 C33 56 32 53 32 53 C32 53 31 56 28 56 C20 56 16 40 16 26Z" ${O("#E53935")}/><path d="M32 18 L32 50" ${L("#B71C1C", 1.6)}/>${HI(23, 28, 3.5, 7, 10)}`,
  cucumber: (c = "#4C9A3C") => `<path d="M10 46 C6 40 12 30 26 22 C40 14 52 12 56 18 C60 24 52 32 38 40 C24 48 14 52 10 46Z" ${O(c)}/>${[[22, 34], [32, 28], [42, 22], [28, 40], [40, 32]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.4" fill="${sh(c, -0.3)}"/>`).join("")}${HI(28, 27, 9, 2.5, -32)}`,
  mushroom: () => `<path d="M24 34 L22 54 C22 57 42 57 42 54 L40 34Z" ${O("#F3EAD8")}/><path d="M8 34 C8 18 20 10 32 10 C44 10 56 18 56 34 C56 37 8 37 8 34Z" ${O("#D9CBB2")}/>${HI(24, 20, 7, 3)}`,
  corn: () => `<path d="M20 14 C10 24 12 46 22 58 C18 40 18 26 24 14Z M44 14 C54 24 52 46 42 58 C46 40 46 26 40 14Z" ${O(LEAF)}/><path d="M32 6 C40 6 42 20 42 34 C42 50 38 58 32 58 C26 58 22 50 22 34 C22 20 24 6 32 6Z" ${O("#F6C944")}/>${Array.from({ length: 12 }, (_, i) => `<path d="M${25 + (i % 3) * 6} ${14 + Math.floor(i / 3) * 10} h3" ${L("#D9A51E", 2)}/>`).join("")}`,
  ginger: () => `<path d="M8 40 C6 32 14 28 20 30 C20 22 28 18 34 24 C38 16 50 16 52 26 C58 28 58 38 50 42 C46 50 30 52 20 48 C14 50 8 46 8 40Z" ${O("#D9A863")}/><path d="M20 38 h8 M34 34 h8" ${L("#A9783A", 1.8)}/>`,
  // ---------------------------------------------------------------- meat & seafood
  steak: () => `<path d="M8 32 C6 20 20 12 34 14 C50 16 58 26 56 38 C54 50 40 54 26 52 C14 50 9 42 8 32Z" ${O("#C9473F")}/><path d="M12 34 C12 24 22 18 34 19 C47 20 52 28 51 37" ${L("#F4E2D8", 3)}/><circle cx="38" cy="34" r="4" fill="#F4E2D8"/>`,
  chickenbreast: () => `<path d="M10 40 C8 26 22 14 38 14 C50 14 58 22 54 32 C50 44 38 52 24 52 C16 52 11 48 10 40Z" ${O("#F5C9B5")}/><path d="M18 40 C24 30 34 24 46 22" ${L("#E3A58C", 2)}/>${HI(30, 22, 8, 3)}`,
  drumstick: () => `<path d="M14 50 L22 42" ${L("#F4EDE0", 6)}/><circle cx="11" cy="53" r="3.5" ${O("#F4EDE0")}/><circle cx="15" cy="57" r="3.5" ${O("#F4EDE0")}/><path d="M22 42 C16 30 24 10 40 10 C54 10 58 24 50 36 C44 46 30 50 22 42Z" ${O("#D98B47")}/>${HI(38, 20, 7, 3)}`,
  ground: (c) => `<path d="M6 40 L10 54 L54 54 L58 40Z" ${O("#E9EEF2")}/><path d="M12 40 C10 28 20 20 32 20 C44 20 54 28 52 40Z" ${O(c)}/>${Array.from({ length: 14 }, (_, i) => `<circle cx="${16 + (i * 13) % 32}" cy="${26 + (i * 7) % 12}" r="1.4" fill="${sh(c, -0.35)}"/>`).join("")}`,
  porkchop: () => `<path d="M10 30 C10 18 24 12 36 14 C50 16 56 26 52 34 L44 40 L46 52 C42 56 34 54 32 48 C22 50 10 44 10 30Z" ${O("#F0A894")}/><path d="M16 30 C16 22 26 18 34 19" ${L("#F8E3DA", 3)}/><circle cx="40" cy="44" r="3" fill="#F8E3DA"/>`,
  bacon: () => [0, 1, 2].map((i) => `<path d="M6 ${18 + i * 14} C14 ${12 + i * 14} 22 ${24 + i * 14} 32 ${18 + i * 14} C42 ${12 + i * 14} 50 ${24 + i * 14} 58 ${18 + i * 14} L58 ${26 + i * 14} C50 ${32 + i * 14} 42 ${20 + i * 14} 32 ${26 + i * 14} C22 ${32 + i * 14} 14 ${20 + i * 14} 6 ${26 + i * 14}Z" ${O("#C8473F")}/><path d="M8 ${22 + i * 14} C16 ${17 + i * 14} 22 ${27 + i * 14} 32 ${22 + i * 14} C42 ${17 + i * 14} 50 ${27 + i * 14} 56 ${22 + i * 14}" ${L("#F6D7CC", 2)}/>`).join(""),
  salmon: () => `<path d="M6 40 L14 22 L58 26 L54 46Z" ${O("#F48A5C")}/><path d="M18 24 L14 42 M26 24 L22 43 M34 25 L30 44 M42 25 L38 45 M50 26 L46 46" ${L("#FDD3BF", 2)}/><path d="M6 40 L54 46" ${L("#9E9E9E", 3)}/>`,
  shrimp: () => `<path d="M48 18 C58 26 56 46 40 52 C26 57 12 50 10 40 C18 44 26 44 30 38 C34 30 30 24 36 18 C40 14 44 14 48 18Z" ${O("#F58E6A")}/><path d="M38 20 C44 26 44 36 38 42 M30 38 C34 42 34 48 30 52" ${L("#D0613E", 1.8)}/><path d="M10 40 L4 34 L4 46Z" ${O("#F58E6A")}/><circle cx="46" cy="22" r="1.6" fill="#333"/>`,
  fish: () => `<path d="M8 32 C18 18 40 16 52 32 C40 48 18 46 8 32Z" ${O("#7FA7C9")}/><path d="M52 32 L60 22 L60 42Z" ${O("#7FA7C9")}/><circle cx="18" cy="30" r="2" fill="#223"/>`,
  deli: () => [0, 1, 2].map((i) => `<ellipse cx="${26 + i * 6}" cy="${40 - i * 6}" rx="20" ry="11" ${O(["#F2C7B3", "#F5D2C1", "#F8DECF"][i])}/>`).join(""),
  // ---------------------------------------------------------------- bakery
  bread: () => `<path d="M8 30 C8 18 20 14 32 14 C44 14 56 18 56 30 C56 34 52 36 50 36 L50 54 L14 54 L14 36 C12 36 8 34 8 30Z" ${O("#D49A5B")}/><path d="M14 36 L14 54 L50 54 L50 36" fill="#F3DDB8" stroke="#A9763E" stroke-width="2.2"/>${HI(22, 22, 8, 3)}`,
  tortilla: () => [2, 1, 0].map((i) => `<ellipse cx="32" cy="${40 - i * 6}" rx="26" ry="9" ${O("#F1D9A6")}/>`).join("") + `<circle cx="24" cy="28" r="1.5" fill="#C99B4F"/><circle cx="38" cy="27" r="1.8" fill="#C99B4F"/>`,
  bagel: () => `<ellipse cx="32" cy="34" rx="24" ry="20" ${O("#C98A45")}/><ellipse cx="32" cy="34" rx="7" ry="5.5" fill="#fff" stroke="#8E5D27" stroke-width="2.2"/>${[[18, 26], [24, 20], [40, 20], [46, 28], [22, 44], [42, 44]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="1.6" ry="0.9" fill="#FFF7E0"/>`).join("")}`,
  // ---------------------------------------------------------------- dairy & eggs
  eggs: () => `<path d="M4 38 L60 38 L56 54 L8 54Z" ${O("#C9B79A")}/>${[14, 26, 38, 50].map((x) => `<ellipse cx="${x}" cy="31" rx="6" ry="8" ${O("#F7EBDD")}/>`).join("")}`,
  egg: () => `<path d="M32 8 C44 8 52 28 52 38 C52 50 43 57 32 57 C21 57 12 50 12 38 C12 28 20 8 32 8Z" ${O("#F7EBDD")}/>${HI(24, 26, 4, 8, 15)}`,
  carton: (c, band = "#fff") => `<path d="M18 18 L32 8 L46 18Z" ${O(sh(c, 0.6))}/><rect x="18" y="18" width="28" height="40" rx="2" ${O("#FFFFFF")}/><rect x="18" y="32" width="28" height="16" fill="${c}"/><path d="M18 32 h28 M18 48 h28" ${L(sh(c, -0.42), 1.5)}/><circle cx="32" cy="40" r="4" fill="${band}"/>`,
  butter: () => `<path d="M8 34 L22 24 L58 30 L44 40Z" ${O("#FBE38A")}/><path d="M8 34 L44 40 L44 50 L8 44Z" ${O("#F4D35E")}/><path d="M44 40 L58 30 L58 40 L44 50Z" ${O("#E6C247")}/>`,
  cheese: (c) => `<path d="M6 44 L52 18 L58 40 L58 50 L6 54Z" ${O(c)}/><path d="M6 44 L58 40" ${L(sh(c, -0.42), 2)}/>${[[24, 48], [40, 46], [46, 34], [34, 38]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 2 ? 2.5 : 3}" fill="${sh(c, -0.18)}"/>`).join("")}`,
  cup: (c, lid = "#fff") => `<path d="M14 22 L50 22 L46 56 L18 56Z" ${O("#FFFFFF")}/><path d="M16 34 L48 34 L47 44 L17 44Z" fill="${c}"/><rect x="11" y="16" width="42" height="7" rx="3" ${O(lid)}/>`,
  block: (c) => `<path d="M8 28 L28 18 L56 24 L36 34Z" ${O(sh(c, 0.35))}/><path d="M8 28 L36 34 L36 52 L8 46Z" ${O(c)}/><path d="M36 34 L56 24 L56 42 L36 52Z" ${O(sh(c, -0.12))}/>`,
  // ---------------------------------------------------------------- packaged goods
  can: (c, mark = "") => `<ellipse cx="32" cy="14" rx="16" ry="5" ${O("#C9CED6")}/><path d="M16 14 L16 52 C16 58 48 58 48 52 L48 14" ${O("#DDE1E7")}/><path d="M16 22 L48 22 L48 46 L16 46Z" fill="${c}"/><path d="M16 22 h32 M16 46 h32" ${L(sh(c, -0.4), 1.5)}/>${mark}`,
  bottle: (c, cap = "#333", h = 1) => `<rect x="27" y="4" width="10" height="7" rx="2" ${O(cap)}/><path d="M28 11 L36 11 L37 18 C44 22 46 28 46 34 L46 56 C46 59 18 59 18 56 L18 34 C18 28 20 22 27 18Z" ${O(c)}/><rect x="20" y="34" width="24" height="14" rx="2" fill="#fff" opacity=".85"/>${HI(23, 28, 2, 6, 0)}`,
  jar: (c, lid = "#C94B3C", label = "#fff") => `<rect x="17" y="8" width="30" height="9" rx="2" ${O(lid)}/><path d="M16 17 L48 17 C50 17 52 20 52 24 L52 52 C52 56 48 58 44 58 L20 58 C16 58 12 56 12 52 L12 24 C12 20 14 17 16 17Z" ${O(c)}/><rect x="16" y="28" width="32" height="16" rx="3" fill="${label}" opacity=".9"/>`,
  tub: (c, lid) => `<ellipse cx="32" cy="22" rx="24" ry="7" ${O(lid || sh(c, -0.1))}/><path d="M8 22 L12 50 C12 56 52 56 52 50 L56 22" ${O(c)}/><path d="M11 34 C24 38 40 38 53 34" ${L("#fff", 3)}/>`,
  bag: (c, mark = "", top = null) => `<path d="M14 12 L50 12 L52 20 C56 30 56 48 52 58 L12 58 C8 48 8 30 12 20Z" ${O(c)}/><path d="M14 12 L50 12 L50 17 L14 17Z" fill="${top || sh(c, -0.18)}"/>${mark}`,
  box: (c, mark = "") => `<path d="M12 12 L44 8 L52 14 L52 56 L12 58Z" ${O(c)}/><path d="M44 8 L52 14 L44 16 L12 12" ${L(sh(c, -0.4), 2)}/><path d="M44 16 L44 58" ${L(sh(c, -0.4), 1.6)}/>${mark}`,
  spice: (c) => `<rect x="22" y="6" width="20" height="10" rx="2" ${O("#E53935")}/><rect x="20" y="16" width="24" height="42" rx="4" ${O("#F5F0E8")}/><rect x="20" y="28" width="24" height="18" fill="${c}"/>`,
  pile: (c, n = 9) => Array.from({ length: n }, (_, i) => { const x = 14 + (i % 4) * 11 + (Math.floor(i / 4) % 2) * 5, y = 50 - Math.floor(i / 4) * 10; return `<ellipse cx="${x}" cy="${y}" rx="7" ry="4.5" transform="rotate(${(i * 37) % 60 - 30} ${x} ${y})" ${O(c)}/>`; }).join(""),
  pasta: () => `<path d="M14 54 L50 54" ${L("#B08A3C", 3)}/>${Array.from({ length: 8 }, (_, i) => `<path d="M${16 + i * 4} 56 L${26 + i * 3} 6" ${L("#F1C766", 2.6)}/>`).join("")}<rect x="20" y="32" width="26" height="8" rx="2" ${O("#2F6FB5")}/>`,
  penne: () => [[18, 26], [36, 20], [26, 40], [44, 38], [16, 50], [36, 52]].map(([x, y], i) => `<path d="M${x - 8} ${y + 4} L${x + 4} ${y - 6} L${x + 10} ${y - 2} L${x - 2} ${y + 8}Z" ${O("#F1C766")}/><path d="M${x - 4} ${y + 2} L${x + 6} ${y - 6}" ${L("#D9A93A", 1.4)}/>`).join(""),
  rice: () => `<path d="M8 32 L56 32 C56 46 46 56 32 56 C18 56 8 46 8 32Z" ${O("#E9EEF2")}/><path d="M10 32 C10 22 20 16 32 16 C44 16 54 22 54 32Z" ${O("#FFFFFF")}/>${Array.from({ length: 10 }, (_, i) => `<ellipse cx="${16 + (i * 9) % 32}" cy="${22 + (i * 5) % 9}" rx="2.4" ry="1.2" fill="#E4E4D8"/>`).join("")}`,
  pizza: () => `<circle cx="32" cy="32" r="26" ${O("#E9B55E")}/><circle cx="32" cy="32" r="21" fill="#F6D776"/>${[[24, 24], [40, 26], [30, 40], [44, 40], [20, 38]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" ${O("#D9473A")}/>`).join("")}<path d="M32 6 L32 58 M6 32 L58 32" ${L("#C98A35", 1.5)}/>`,
  fries: () => `${[16, 22, 28, 34, 40, 46].map((x, i) => `<rect x="${x}" y="${8 + (i % 3) * 4}" width="5" height="26" rx="1.5" ${O("#F7C948")}/>`).join("")}<path d="M12 26 L52 26 L46 58 L18 58Z" ${O("#E53935")}/><path d="M24 40 C28 46 36 46 40 40" ${L("#fff", 2.4)}/>`,
  icecream: () => `<ellipse cx="32" cy="18" rx="22" ry="7" ${O("#F2EAD8")}/><path d="M10 18 L14 52 C14 58 50 58 50 52 L54 18" ${O("#FFFFFF")}/><path d="M12 30 L52 30 L51 42 L13 42Z" fill="#9B6B4A"/>`,
  chips: (c = "#F2C230") => `<path d="M12 8 L52 8 L48 14 C52 26 52 44 48 50 L52 58 L12 58 L16 50 C12 44 12 26 16 14Z" ${O(c)}/><ellipse cx="32" cy="34" rx="12" ry="9" fill="#F6DC7C" stroke="#C49A2A" stroke-width="1.6"/>`,
  popcorn: () => `${[[22, 16], [32, 10], [42, 16], [27, 20], [38, 20]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" ${O("#FFF6D8")}/>`).join("")}<path d="M12 22 L52 22 L46 58 L18 58Z" ${O("#fff")}/>${[20, 28, 36, 44].map((x) => `<path d="M${x - 2} 22 L${x - 1} 58" ${L("#E53935", 4)}/>`).join("")}`,
  chocolate: () => `<path d="M10 20 L54 14 L54 52 L10 56Z" ${O("#6B3E26")}/>${[0, 1, 2].map((r) => [0, 1].map((c) => `<rect x="${15 + c * 19}" y="${21 + r * 11}" width="15" height="8" rx="1.5" fill="#7C4A2E" stroke="#4E2A17" stroke-width="1.2"/>`).join("")).join("")}<path d="M10 40 L54 36 L54 52 L10 56Z" fill="#C8A060"/>`,
  sandwichcookie: () => `<ellipse cx="32" cy="38" rx="22" ry="9" ${O("#3A2A23")}/><rect x="10" y="28" width="44" height="7" fill="#F7F3EC" stroke="#CFC6B8" stroke-width="1.5"/><ellipse cx="32" cy="27" rx="22" ry="9" ${O("#3A2A23")}/><circle cx="32" cy="26" r="6" fill="none" stroke="#5A463C" stroke-width="1.5"/>`,
  sodacan: (c) => `<ellipse cx="32" cy="10" rx="14" ry="4" ${O("#C9CED6")}/><path d="M18 10 L18 54 C18 59 46 59 46 54 L46 10" ${O(c)}/><path d="M18 28 C26 34 38 22 46 28" ${L("#fff", 3)}/>${HI(23, 30, 2, 10, 0)}`,
  coffeebag: () => `<path d="M16 14 L48 14 L52 58 L12 58Z" ${O("#4E342E")}/><path d="M16 14 L18 6 L46 6 L48 14" ${O("#3E2723")}/><ellipse cx="32" cy="36" rx="7" ry="10" ${O("#A1673C")}/><path d="M32 27 C29 33 35 39 32 45" ${L("#5D3A1E", 1.6)}/>`,
  nut: (c) => `<path d="M32 8 C42 10 48 24 46 40 C44 52 38 58 32 58 C26 58 20 52 18 40 C16 24 22 10 32 8Z" ${O(c)}/><path d="M32 12 C28 26 28 44 32 56" ${L(sh(c, -0.25), 1.6)}/>`,
  seeds: () => `<path d="M8 40 C8 30 20 26 32 26 C44 26 56 30 56 40 C56 50 44 54 32 54 C20 54 8 50 8 40Z" ${O("#E9EEF2")}/>${Array.from({ length: 30 }, (_, i) => `<circle cx="${14 + (i * 13) % 36}" cy="${32 + (i * 7) % 16}" r="1.6" fill="${i % 3 ? "#5C5C5C" : "#BDBDBD"}"/>`).join("")}`,
  tofu: () => `<path d="M8 30 L26 20 L56 26 L38 36Z" ${O("#FBF7EA")}/><path d="M8 30 L38 36 L38 52 L8 46Z" ${O("#F3EBD2")}/><path d="M38 36 L56 26 L56 42 L38 52Z" ${O("#E7DDBF")}/>`
};

// a small mark on a package
const M = {
  bean: (c) => `<ellipse cx="32" cy="34" rx="6" ry="4" fill="${c}" stroke="#222" stroke-width="1"/>`,
  leaf: `<path d="M24 40 C26 28 36 26 42 28 C40 36 32 42 24 40Z" fill="#7CC46A"/>`,
  drop: (c) => `<path d="M32 26 C36 32 38 35 38 38 C38 41.5 35.3 44 32 44 C28.7 44 26 41.5 26 38 C26 35 28 32 32 26Z" fill="${c}"/>`,
  snow: `<path d="M32 26 V44 M24 30 L40 40 M24 40 L40 30" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>`,
  dot: (c) => `<circle cx="32" cy="35" r="7" fill="${c}"/>`,
  wheat: `<path d="M32 26 V46 M32 30 L27 27 M32 34 L27 31 M32 38 L27 35 M32 30 L37 27 M32 34 L37 31 M32 38 L37 35" stroke="#B9852F" stroke-width="2" stroke-linecap="round"/>`
};

// ---------------------------------------------------------------- the catalog
const ART = {
  banana: P.banana, apple: P.apple, orange: P.orange, grapes: P.grapes, strawberry: P.strawberry, blueberry: P.blueberry, lemon: P.lemon, lime: P.lime, avocado: P.avocado, pineapple: P.pineapple,
  tomato: P.tomato, onion: P.onion, garlic: P.garlic, potato: P.potato, sweetpotato: P.sweetpotato, carrot: P.carrot, broccoli: P.broccoli, spinach: () => P.leafy("#2E8B3D"), lettuce: P.lettuce,
  kale: () => P.leafy("#2F6E3A"), cabbage: P.cabbage, celery: P.celery, bellpepper: P.pepper, cucumber: () => P.cucumber(), zucchini: () => P.cucumber("#3A7D2E"), mushroom: P.mushroom, cilantro: P.herb,
  ginger: P.ginger, greenonion: P.greenonion, corn: P.corn,
  chickenbreast: P.chickenbreast, chickenthigh: P.drumstick, groundbeef: () => P.ground("#C2463F"), groundturkey: () => P.ground("#E8A08C"), steak: P.steak, porkchop: P.porkchop, bacon: P.bacon,
  salmon: P.salmon, shrimp: P.shrimp, tuna: () => P.can("#2F80C2", `<path d="M22 34 C27 28 37 28 42 34 C37 40 27 40 22 34Z M42 34 L46 30 L46 38Z" fill="#fff"/>`), turkeydeli: P.deli,
  eggs: P.eggs, milk: () => P.carton("#2F7FD0"), wholemilk: () => P.carton("#D84343"), almondmilk: () => P.carton("#B78553", "#F3E3CF"), butter: P.butter, cheddar: () => P.cheese("#F4A93B"),
  mozzarella: () => P.cheese("#F6F0DC"), parmesan: () => P.cheese("#F2DC8C"), greekyogurt: () => P.cup("#4A90D9"), cottagecheese: () => P.tub("#FFFFFF", "#5CA9E6"), creamcheese: () => P.block("#E9F1F7"),
  sourcream: () => P.tub("#FFFFFF", "#43A047"), tofu: P.tofu,
  bread: P.bread, tortilla: P.tortilla, corntortilla: () => P.tortilla().replace(/#F1D9A6/g, "#F2CB62"), bagel: P.bagel, rice: P.rice, brownrice: () => P.rice().replace(/#FFFFFF/, "#E3C79A"),
  pasta: P.pasta, penne: P.penne, oats: () => P.box("#E9C46A", M.wheat), quinoa: () => P.bag("#D9C7A0", M.dot("#F2E6CC")), breadcrumbs: () => P.box("#F0A33A", M.wheat), flour: () => P.bag("#F5F1E8", M.wheat, "#D6CDBB"),
  oliveoil: () => P.bottle("#6E8B2E", "#3B4A16"), vegoil: () => P.bottle("#F2C94C", "#D4A11E"), soysauce: () => P.bottle("#3E2A1E", "#C62828"), blackbeans: () => P.can("#3C3C46", M.bean("#2A2A2A")),
  chickpeas: () => P.can("#E0B861", M.bean("#E7C98A")), lentils: () => P.bag("#C97B4A", M.dot("#A35B2C")), crushedtomato: () => P.can("#D84339", M.dot("#F4A79F")), marinara: () => P.jar("#C9372C", "#2E7D32"),
  salsa: () => P.jar("#D85A2E", "#2E7D32"), broth: () => P.box("#F1C232", M.drop("#E3A21A")), vegbroth: () => P.box("#7CB342", M.drop("#558B2F")), peanutbutter: () => P.jar("#B27A3E", "#C62828"),
  almonds: () => P.pile("#B87A45"), honey: () => P.jar("#F2A900", "#8D5A12"), maple: () => P.bottle("#B5651D", "#5D3A1A"), chilipowder: () => P.spice("#C62828"), currypowder: () => P.spice("#E6A817"),
  coconutmilk: () => P.can("#F3EDE2", M.dot("#8D6E63")), hummus: () => P.tub("#E8D3A6", "#8BC34A"), granola: () => P.bag("#C68A4B", M.wheat), chiaseeds: P.seeds, proteinpowder: () => P.tub("#2B2B2B", "#E53935"),
  ketchup: () => P.bottle("#D32F2F", "#F5F5F5"), mustard: () => P.bottle("#F2C200", "#D32F2F"), mayo: () => P.jar("#FAF7EE", "#1E5BB8"), jam: () => P.jar("#C2185B", "#E9E3D5"), sugar: () => P.bag("#FFFFFF", M.dot("#E9EEF2"), "#5C8FD6"),
  frozenberries: () => P.bag("#3D7DC8", M.snow), frozenveg: () => P.bag("#2E9E5B", M.snow), frozenpeas: () => P.bag("#3FA34D", M.snow), frozenpizza: P.pizza, frozenfries: P.fries, icecream: P.icecream,
  chips: () => P.chips(), popcorn: P.popcorn, darkchoc: P.chocolate, cookies: P.sandwichcookie, cola: () => P.sodacan("#C62828"), sparkling: () => P.sodacan("#4FC3F7"), orangejuice: () => P.carton("#F57C00"),
  coffee: P.coffeebag, jerky: () => P.bag("#6D4C41", M.dot("#A1503B"))
};
const cache = {};
export function food(id) { if (!(id in cache)) cache[id] = ART[id] ? svg(ART[id]()) : null; return cache[id]; }
export const hasArt = (id) => !!ART[id];

// pictures for whole groups (USDA categories, store shelves, brands without a photo)
const GROUP = [[/fast food|restaurant/i, () => P.fries()], [/baked|bread/i, P.bread], [/cereal|grain|pasta/i, P.rice], [/beverage|drink|soda/i, () => P.sodacan("#E53935")], [/dairy|egg|cheese/i, () => P.cheese("#F4A93B")],
  [/fruit/i, P.apple], [/vegetable/i, P.broccoli], [/legume|bean/i, () => P.can("#3C3C46", M.bean("#2A2A2A"))], [/nut|seed/i, () => P.pile("#B87A45")], [/beef|pork|lamb|veal|game|sausage|luncheon|meat/i, P.steak],
  [/poultry|chicken|turkey/i, P.drumstick], [/fish|shellfish|seafood/i, P.fish], [/sweet|snack|candy|cookie/i, P.sandwichcookie], [/soup|sauce|gravy/i, () => P.jar("#C9372C")], [/fats|oil/i, () => P.bottle("#6E8B2E", "#3B4A16")],
  [/spice|herb/i, () => P.spice("#C62828")], [/frozen/i, () => P.bag("#3D7DC8", M.snow)], [/meal|entree|side/i, P.rice]];
export function groupArt(text) { const g = GROUP.find(([r]) => r.test(text || "")); return svg(g ? g[1]() : P.bag("#B0BEC5", M.leaf)); }

// a finished dish: a plate with its main ingredients on it
export function plate(ids) {
  const pick = ids.filter((id) => ART[id]).slice(0, 3), spots = [[18, 14, 0.52], [30, 22, 0.5], [12, 26, 0.48]];
  return `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><ellipse cx="32" cy="36" rx="30" ry="24" fill="#E7ECEF"/><ellipse cx="32" cy="34" rx="29" ry="23" fill="#FFFFFF" stroke="#D5DCE1" stroke-width="1.5"/><ellipse cx="32" cy="34" rx="21" ry="16" fill="none" stroke="#EEF2F4" stroke-width="1.5"/>
    ${pick.map((id, i) => `<g transform="translate(${spots[i][0]} ${spots[i][1]}) scale(${spots[i][2]})">${ART[id]()}</g>`).join("")}</svg>`;
}

// store badges: the store's own logo when a logo source is set up (see Account), else a clean monogram in its color
export function storeBadge(s, size = 36, logoKey = "") {
  const ini = s.name.replace(/[^A-Za-z&' ]/g, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
  const st = `--b:${s.color};width:${size}px;height:${size}px;background:${s.color};font-size:${Math.round(size * (ini.length > 1 ? 0.36 : 0.44))}px`;
  if (!logoKey || !s.domain) return `<span class="sbadge" style="${st}">${ini}</span>`;
  return `<span class="sbadge logo" style="${st}"><img src="https://cdn.brandfetch.io/${s.domain}/w/${size * 2}/h/${size * 2}/icon?c=${encodeURIComponent(logoKey)}" alt="" loading="lazy" onerror="this.parentNode.classList.add('fail')"><i>${ini}</i></span>`;
}

// one picture for anything: a product photo (brands, scanned packages), our drawing of a grocery, or a group drawing
export function pic(x, cls = "") {
  if (!x) return `<span class="pic ${cls}">${groupArt("")}</span>`;
  if (x.img) return `<span class="pic photo ${cls}"><img src="${x.img}" alt="" loading="lazy" onerror="this.remove()"></span>`;
  if (x.recipe && x.ing) return `<span class="pic ${cls}">${plate(x.ing.map((i) => i[0]))}</span>`;
  const s = food(x.art || x.catalog || x.id); if (s) return `<span class="pic ${cls}">${s}</span>`;
  return `<span class="pic ${cls}">${groupArt(x.cat || x.name || "")}</span>`;
}
// the dish's main ingredients go on the plate: biggest first, oils/spices/sauces only if nothing else
const MINOR = /oil|soysauce|chilipowder|currypowder|honey|maple|mustard|ketchup|mayo|garlic|ginger|cilantro|greenonion|lemon|lime|sugar|flour|broth|butter|breadcrumbs|chiaseeds/;
export const recipePic = (r, cls = "") => { const ids = r.ing.slice().sort((a, b) => b[1] - a[1]).map((i) => i[0]); const main = ids.filter((id) => !MINOR.test(id)); return `<span class="pic dish ${cls}">${plate(main.concat(ids.filter((id) => MINOR.test(id))))}</span>`; };
