// The everyday grocery catalog now lives in catalog.js (built from USDA FoodData Central + the ALDI price snapshot).
export { CATALOG as PRODUCTS, CATS } from "./catalog.js";
import { CATALOG } from "./catalog.js";
export const productById = (id) => CATALOG.find((p) => p.id === id);
export const ALLERGENS = [["peanuts", "Peanuts"], ["treenuts", "Tree nuts"], ["dairy", "Dairy"], ["eggs", "Eggs"], ["gluten", "Gluten / wheat"], ["soy", "Soy"], ["shellfish", "Shellfish"], ["fish", "Fish"], ["sesame", "Sesame"]];
