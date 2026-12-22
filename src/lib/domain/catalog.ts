/**
 * Rental styles listed on robbiesuitsnyc.com (Black/Gray/Blue/White/Red style pages and
 * the Collections page), as of Dec 2026. The site lists names only: no prices or stock,
 * so stock counts live in the app (Inventory page) and start at placeholder numbers.
 */
export type StyleGroup = "black" | "gray" | "blue" | "white" | "red" | "collection";

export interface Style {
  id: string;
  name: string;
  group: StyleGroup;
  /** Product photo on robbiesuitsnyc.com, when the site has one for this style. */
  photo?: string;
  /** Approximate cloth colour, for a swatch next to the name, and its plain name. */
  swatch: string;
  colour: string;
}

export const GROUP_LABEL: Record<StyleGroup, string> = {
  black: "Black styles",
  gray: "Gray styles",
  blue: "Blue styles",
  white: "White and ivory styles",
  red: "Red and burgundy styles",
  collection: "Suit collection (Super 150's)",
};

const NAMES: Record<StyleGroup, string[]> = {
  black: ["Black Sterling 471", "Onyx MK Legacy 921", "Black Berkeley 990", "Black Columbia 274", "Black Raven 204", "Black Chandler 155", "Black Ritz 1207", "Black Hamilton 1000", "Black 560", "Chrome Black MK 206", "Granite Aries", "IB Mason"],
  gray: ["Gray Ashton 152", "Gray Hamilton 231", "Gray Plaid 559", "Heather Gray Allure 262", "Steel Grey Sterling 391", "Gray Aspen 322", "Gray 262", "Heather Gray Aspen 362", "Sterling Gray 4", "Charcoal Xavier 158", "Gray Aiden 163", "Grey Eternity 201", "Grey Esses MK 1001", "Heather Gray", "Medium Gray", "Medium Gray 3-piece", "Light Gray"],
  blue: ["Cobalt Tuxedo", "Cobalt Greenwich 159", "Cornflower Allure 562", "Navy Sterling Suit 371", "Blue Paisley Chase Tuxedo 164", "Navy Tuxedo, Black Satin Lapels 153", "Blue Indigo", "Blue IKE Lane 221", "Navy Tuxedo, Navy Satin Lapel", "Navy Double Breasted Tuxedo", "Denim Blue", "Blue Velvet", "French Blue Suit", "Seaglass"],
  white: ["White JFW Waverly 751", "White Sarno Tail Coat 112", "Ivory Dawson Sarno 160", "Ivory Harrison Sarno 161", "White Spectre Sarno 603", "White Franklin Sarno 605", "White Platinum Aries Sarno 751", "White Paisley"],
  red: ["Red MK 604", "Red Illusion 504", "Burgundy Equinox 750", "Burgundy Camden 154", "JFW Burgundy Empire Tuxedo 201", "JFW Apple Red Aries Paisley 122"],
  collection: ["Super 150's Navy", "Super 150's Blue", "Super 150's Medium Gray", "Super 150's Beige", "Super 150's Royal Blue", "Super 150's Light Gray", "Super 150's French Blue", "Super 150's Black", "Super 150's Medium Sharkskin Blue", "Super 150's Charcoal"],
};

const U = "https://robbiesuitsnyc.com/wp-content/uploads/";
/**
 * Photos as placed on the site's style pages (Dec 2026). Most are matched by the style number in
 * the file name; the ones marked "by position" sit next to the name on the page but the file name
 * doesn't confirm it, so check those with the shop.
 */
const PHOTOS: Record<string, string> = {
  "Black Sterling 471": "2019/04/471_black_sterling_1.jpg",
  "Onyx MK Legacy 921": "2019/04/921_MK_Legacy-Onyx-2.jpg",
  "Black Berkeley 990": "2019/04/990_berkeley_2.jpg",
  "Black Columbia 274": "2019/04/274_1.jpg",
  "Black Raven 204": "2019/04/204_1.jpg",
  "Black Chandler 155": "2019/04/155_1.jpg",
  "Black Ritz 1207": "2019/04/1207_1-446x629.jpg",
  "Black Hamilton 1000": "2019/04/1000_1-446x629.jpg",
  "Black 560": "2019/04/560_1-446x629.jpg",
  "Chrome Black MK 206": "2019/04/206_1.jpg",
  "Granite Aries": "2019/07/192_granite_aries_tuxedo-19-3.jpg",
  "IB Mason": "2019/07/162_IB_Mason_0589.jpg",
  "Gray Ashton 152": "2019/04/152_1-446x629.jpg",
  "Gray Hamilton 231": "2019/04/231_hamilton_3.jpg",
  "Gray Plaid 559": "2019/04/559_1-446x629.jpg",
  "Heather Gray Allure 262": "2019/04/262_allure_heather_grey_grey_plaid_bow-19.jpg",
  "Steel Grey Sterling 391": "2019/04/391_steel_grey_sterling_1.jpg",
  "Gray Aspen 322": "2019/04/322_aspen_3.jpg",
  "Gray 262": "2019/04/262_clayton_1.jpg",
  "Heather Gray Aspen 362": "2019/04/362_aspen_heather_gray_aspen.jpg",
  "Sterling Gray 4": "2019/04/prom_sterling_4.jpg",
  "Charcoal Xavier 158": "2019/04/158_2.jpg",
  "Gray Aiden 163": "2019/04/163_1-446x629.jpg",
  "Grey Eternity 201": "2019/04/201_3-446x629.jpg",
  "Grey Esses MK 1001": "2019/04/1001_3-446x629.jpg",
  "Cobalt Tuxedo": "2019/04/prom_tribeca_1.jpg", // by position
  "Cobalt Greenwich 159": "2019/04/159_2.jpg",
  "Cornflower Allure 562": "2019/04/562_4-446x629.jpg",
  "Navy Sterling Suit 371": "2019/04/371_navy_sterling_1.jpg",
  "Blue Paisley Chase Tuxedo 164": "2019/04/164_1-446x629.jpg",
  "Navy Tuxedo, Black Satin Lapels 153": "2019/04/153_1.jpg",
  "Blue Indigo": "2019/04/prom_lane_1.jpg", // by position
  "Blue IKE Lane 221": "2019/04/221_lane_3.jpg",
  "Navy Tuxedo, Navy Satin Lapel": "2022/01/156_1-446x629-1.jpg", // by position
  "Navy Double Breasted Tuxedo": "2022/01/navyDB.jpg",
  "Denim Blue": "2022/01/567_1-446x629-1.jpg", // by position
  "Blue Velvet": "2022/01/565_4-446x629-1.jpg", // by position
  "French Blue Suit": "2022/01/971_3-446x629-1.jpg", // by position
  "Seaglass": "2022/01/568_1-446x629-1.jpg", // by position
  "White JFW Waverly 751": "2019/04/751_waverly_1.jpg",
  "White Sarno Tail Coat 112": "2019/04/112_1-446x629.jpg",
  "Ivory Dawson Sarno 160": "2019/04/160_1-446x629.jpg",
  "Ivory Harrison Sarno 161": "2019/04/161_4-446x629.jpg",
  "White Spectre Sarno 603": "2019/04/603_2-446x629.jpg",
  "White Franklin Sarno 605": "2019/04/605_3-446x629.jpg",
  "White Platinum Aries Sarno 751": "2019/04/751_4.jpg",
  "White Paisley": "2019/07/LB_White_Paisley_1168.jpg",
  "Red MK 604": "2019/04/604_1-446x629.jpg",
  "Red Illusion 504": "2019/04/504_3-446x629.jpg",
  "Burgundy Equinox 750": "2019/04/750_4.jpg",
  "Burgundy Camden 154": "2019/04/154_2-446x629.jpg",
  "JFW Burgundy Empire Tuxedo 201": "2019/04/201_burgundy_empire_tuxedo-19-1-e1561996065805.jpg",
  "JFW Apple Red Aries Paisley 122": "2019/04/122_modern_distinction_apple_red_aries_paisley-19.jpg",
};

/** First colour word in the name wins; otherwise the group's colour. */
const COLOURS: [RegExp, string, string][] = [
  [/onyx|chrome black|raven|black(?! satin)/i, "#16171b", "Black"], [/charcoal/i, "#3a3d42", "Charcoal"], [/granite/i, "#4a4d52", "Granite"],
  [/steel/i, "#6b7280", "Steel gray"], [/heather/i, "#9a9ca1", "Heather gray"], [/light gray|platinum/i, "#c8cacd", "Light gray"], [/medium|med /i, "#8b8e93", "Medium gray"], [/gr[ae]y|sterling gray/i, "#7c7f84", "Gray"],
  [/navy/i, "#1d2b4f", "Navy"], [/cobalt/i, "#1f4fb4", "Cobalt"], [/royal/i, "#2747a8", "Royal blue"], [/cornflower/i, "#6a8fd8", "Cornflower"], [/french/i, "#5c7fc0", "French blue"], [/sharkskin/i, "#56647e", "Sharkskin blue"],
  [/denim/i, "#3f5f8a", "Denim blue"], [/seaglass/i, "#7fb7b0", "Seaglass"], [/indigo/i, "#2e2f7a", "Indigo"], [/velvet/i, "#24306a", "Blue velvet"], [/blue|ike/i, "#2f5aa8", "Blue"],
  [/ivory|dawson|harrison/i, "#efe6d2", "Ivory"], [/white/i, "#f7f7f5", "White"], [/beige/i, "#d6c3a1", "Beige"],
  [/burgundy/i, "#6d1f2c", "Burgundy"], [/apple red/i, "#b3202c", "Apple red"], [/red/i, "#a3202b", "Red"],
];
const GROUP_SWATCH: Record<StyleGroup, [string, string]> = { black: ["#16171b", "Black"], gray: ["#7c7f84", "Gray"], blue: ["#2f5aa8", "Blue"], white: ["#f7f7f5", "White"], red: ["#a3202b", "Red"], collection: ["#5a5d63", "Gray"] };
const colourOf = (name: string, group: StyleGroup): [string, string] => {
  const hit = COLOURS.find(([re]) => re.test(name));
  return hit ? [hit[1], hit[2]] : GROUP_SWATCH[group];
};
export const swatchFor = (name: string, group: StyleGroup) => colourOf(name, group)[0];

const slug = (s: string) => s.toLowerCase().replace(/'s\b/g, "s").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const STYLES: Style[] = (Object.keys(NAMES) as StyleGroup[]).flatMap((group) =>
  NAMES[group].map((name) => ({ id: `${group}-${slug(name)}`, name, group, photo: PHOTOS[name] ? U + PHOTOS[name] : undefined, swatch: colourOf(name, group)[0], colour: colourOf(name, group)[1] })),
);

export const styleById = (id: string | undefined) => STYLES.find((s) => s.id === id);

/** Placeholder stock until Rob gives real counts. Two styles start at 0 to show "Out of stock". */
const PLACEHOLDER_ZERO = new Set(["blue-blue-velvet", "white-white-sarno-tail-coat-112"]);
export function defaultStock(id: string): number {
  if (PLACEHOLDER_ZERO.has(id)) return 0;
  return id.startsWith("black-") ? 4 : 2;
}

export function stockFor(id: string, overrides: Record<string, number> | undefined): number {
  const v = overrides?.[id];
  return typeof v === "number" && v >= 0 ? v : defaultStock(id);
}

interface Booking {
  id: string;
  styleId?: string;
  status: string;
  pickupDate: string;
  dueDate: string;
}

/**
 * How many of a style are free for [pickup, due]. A unit is taken by any rental of that style
 * that isn't returned and whose dates overlap (inclusive: due-back day still counts as out).
 * Overdue rentals stay taken until they're marked returned.
 */
export function available(styleId: string, stock: number, rentals: Booking[], pickup: string, due: string, today: string, excludeId?: string): number {
  const taken = rentals.filter((r) => {
    if (r.styleId !== styleId || r.status === "returned" || r.status === "cancelled" || r.id === excludeId) return false;
    const end = r.status === "out" && r.dueDate < today ? "9999-12-31" : r.dueDate;
    return r.pickupDate <= due && end >= pickup;
  }).length;
  return Math.max(0, stock - taken);
}
