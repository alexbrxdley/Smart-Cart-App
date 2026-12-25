// Real store locations near a ZIP code. The ZIP's center comes from Zippopotam.us; the stores come from
// OpenStreetMap (the Overpass API), the open map that has nearly every supermarket in the country. Both are free.
import { STORES } from "./data/stores.js";

const ALIAS = { walmart: ["walmart"], costco: ["costco"], kroger: ["kroger"], aldi: ["aldi"], target: ["target"], publix: ["publix"], safeway: ["safeway"],
  wholefoods: ["whole foods"], traderjoes: ["trader joe"], albertsons: ["albertsons"], sams: ["sam's club", "sams club"], heb: ["h-e-b", "heb"], foodlion: ["food lion"],
  meijer: ["meijer"], wegmans: ["wegmans"], bjs: ["bj's", "bjs wholesale"], lidl: ["lidl"], shoprite: ["shoprite"], giant: ["giant food", "giant"], sprouts: ["sprouts"],
  winco: ["winco"], marketbasket: ["market basket"], harristeeter: ["harris teeter"], hyvee: ["hy-vee", "hyvee"], hannaford: ["hannaford"], gianteagle: ["giant eagle"],
  jewelosco: ["jewel-osco", "jewel osco"], stopandshop: ["stop & shop", "stop and shop"], smiths: ["smith's"], fredmeyer: ["fred meyer"], schnucks: ["schnucks"], foodcity: ["food city"] };

export async function zipToPlace(zip) {
  const r = await fetch("https://api.zippopotam.us/us/" + encodeURIComponent(zip)); if (!r.ok) throw new Error("ZIP not found");
  const j = await r.json(), p = j.places[0]; return { zip, lat: +p.latitude, lon: +p.longitude, city: p["place name"], state: p["state abbreviation"] };
}

// every grocery store within ~radius miles, matched to the chains the app covers (and independents as "local")
export async function storesNear(place, miles = 12) {
  const m = Math.round(miles * 1609);
  const q = `[out:json][timeout:25];(nwr["shop"~"^(supermarket|wholesale|greengrocer|grocery)$"](around:${m},${place.lat},${place.lon}););out center tags;`;
  const r = await fetch("https://overpass-api.de/api/interpreter", { method: "POST", body: "data=" + encodeURIComponent(q) }); if (!r.ok) throw new Error("Map server busy, try again");
  const j = await r.json(), out = [];
  for (const e of j.elements || []) {
    const t = e.tags || {}, lat = e.lat || (e.center && e.center.lat), lon = e.lon || (e.center && e.center.lon); if (!lat) continue;
    const nm = (t.brand || t.name || "").toLowerCase(); if (!nm) continue;
    let chain = "local"; for (const id in ALIAS) if (ALIAS[id].some((a) => nm.startsWith(a) || nm === a)) { chain = id; break; }
    if (chain === "giant" && /eagle/.test(nm)) chain = "gianteagle";
    out.push({ chain, name: t.name || t.brand, lat, lon, mi: miles2(place, { lat, lon }), addr: [t["addr:housenumber"], t["addr:street"]].filter(Boolean).join(" ") + (t["addr:city"] ? ", " + t["addr:city"] : ""), hours: t.opening_hours || "", osm: e.type + "/" + e.id });
  }
  return out.sort((a, b) => a.mi - b.mi);
}
export function miles2(a, b) { const R = 3958.8, r = Math.PI / 180, dl = (b.lat - a.lat) * r, dn = (b.lon - a.lon) * r, x = Math.sin(dl / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); }
export const chainName = (id) => (STORES.find((s) => s.id === id) || { name: "Local store" }).name;
