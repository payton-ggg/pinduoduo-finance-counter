export type ProductSectionKey =
  | "shoes"
  | "outerwear"
  | "tshirts"
  | "sweaters"
  | "pants"
  | "accessories";

export const UNCATEGORIZED_SECTION_KEY = "uncategorized" as const;
export type SectionFilterValue =
  | ProductSectionKey
  | typeof UNCATEGORIZED_SECTION_KEY
  | null;

export interface ProductSectionMeta {
  key: ProductSectionKey;
  label: string;
  color: string;
}

export const PRODUCT_SECTIONS: ProductSectionMeta[] = [
  { key: "shoes", label: "Обувь", color: "#f59e0b" },
  { key: "outerwear", label: "Верхняя одежда", color: "#3b82f6" },
  { key: "tshirts", label: "Футболки", color: "#10b981" },
  { key: "sweaters", label: "Кофты", color: "#8b5cf6" },
  { key: "pants", label: "Штаны", color: "#ec4899" },
  { key: "accessories", label: "Аксессуары", color: "#06b6d4" },
];

export const PRODUCT_SECTION_MAP: Record<ProductSectionKey, ProductSectionMeta> =
  Object.fromEntries(
    PRODUCT_SECTIONS.map((s) => [s.key, s]),
  ) as Record<ProductSectionKey, ProductSectionMeta>;

const VALID_SECTION_KEYS = new Set<string>(
  PRODUCT_SECTIONS.map((s) => s.key),
);

export function isValidSection(value: unknown): value is ProductSectionKey {
  return typeof value === "string" && VALID_SECTION_KEYS.has(value);
}

export function normalizeSection(value: unknown): ProductSectionKey | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().toLowerCase();
  if (VALID_SECTION_KEYS.has(trimmed)) {
    return trimmed as ProductSectionKey;
  }
  const byLabel = PRODUCT_SECTIONS.find(
    (s) => s.label.toLowerCase() === trimmed,
  );
  return byLabel ? byLabel.key : null;
}

export function getSectionMeta(
  key: ProductSectionKey | string | null | undefined,
): ProductSectionMeta | null {
  if (!isValidSection(key)) return null;
  return PRODUCT_SECTION_MAP[key];
}

// Ordered rules: more specific/disambiguating categories come before overlapping words
// (e.g., "джинсовая куртка" -> outerwear before "джинс" -> pants; "носки для кроссовок" -> accessories before shoes).
const SECTION_KEYWORD_RULES: {
  key: ProductSectionKey;
  patterns: RegExp[];
}[] = [
  {
    key: "accessories",
    patterns: [
      /сумк/i,
      /рюкзак/i,
      /кепк/i,
      /бейсболк/i,
      /шапк/i,
      /панам/i,
      /балаклав/i,
      /шарф/i,
      /перчатк/i,
      /варежк/i,
      /ремень|ремн/i,
      /пояс(?:н|$|\s|а|о)/i,
      /(?:^|\s)очки(?:\s|$)/i,
      /солнцезащит/i,
      /(?:^|\s)часы(?:\s|$)/i,
      /кошелек|кошел[её]к/i,
      /картхолдер/i,
      /клатч/i,
      /барсетк/i,
      /бананк/i,
      /мессенджер/i,
      /шоппер/i,
      /кроссбоди/i,
      /носк/i,
      /подследник/i,
      /галстук/i,
      /бижутер/i,
      /кольц/i,
      /цепочк|цепь/i,
      /браслет/i,
      /серьг/i,
      /подвеск/i,
      /брелок/i,
      /зонт/i,
      /чехол/i,
      /аксессуар/i,
      /\b(bag|backpack|cap|beanie|hat|belt|glasses|sunglasses|watch|wallet|socks|scarf|gloves|ring|necklace|bracelet|pouch|tote|crossbody)\b/i,
      /[包帽袜带眼镜手表]/,
    ],
  },
  {
    key: "outerwear",
    patterns: [
      /куртк/i,
      /пуховик/i,
      /пальт/i,
      /полупальт/i,
      /ветровк/i,
      /жилет/i,
      /бомбер/i,
      /(?:^|\s)парк[аиуе]/i,
      /плащ/i,
      /тренч/i,
      /дубленк/i,
      /шуб/i,
      /косух/i,
      /анорак/i,
      /дождевик/i,
      /пиджак/i,
      /блейзер/i,
      /верхн/i,
      /\b(jacket|puffer|coat|parka|trench|bomber|windbreaker|vest|blazer|anorak|outerwear)\b/i,
      /外套|羽绒服|夹克|风衣|大衣|棉服/,
    ],
  },
  {
    key: "shoes",
    patterns: [
      /кроссов/i,
      /ботин/i,
      /кеды|кед(?:ы|\s|$)/i,
      /сапог|сапож/i,
      /туфл/i,
      /лофер/i,
      /мокасин/i,
      /шлеп|шл[её]пан/i,
      /тапк|тапоч/i,
      /сланц/i,
      /угги|\bugg\b/i,
      /сандал/i,
      /балетк/i,
      /сникер/i,
      /берц/i,
      /дутик/i,
      /мюли/i,
      /сабо/i,
      /обув/i,
      /\b(sneaker|sneakers|shoes|shoe|boot|boots|loafer|loafers|jordan|dunk|yeezy|crocs|slides|sandals|air force|air max|new balance|salomon|asics)\b/i,
      /[鞋靴]/,
    ],
  },
  {
    key: "tshirts",
    patterns: [
      /футболк/i,
      /майк/i,
      /(?:^|\s)поло(?:\s|$)/i,
      /тишк/i,
      /рашгард/i,
      /\b(t-shirt|tshirt|tee|polo|tank top|singlet)\b/i,
      /T恤|短袖/,
    ],
  },
  {
    key: "sweaters",
    patterns: [
      /кофт/i,
      /худи/i,
      /свитшот/i,
      /толстовк/i,
      /свитер/i,
      /джемпер/i,
      /кардиган/i,
      /зипк/i,
      /зип[-\s]?худи/i,
      /олимпийк/i,
      /флиск/i,
      /водолазк/i,
      /лонгслив/i,
      /пуловер/i,
      /батник/i,
      /кенгуру/i,
      /джерси/i,
      /\b(hoodie|sweatshirt|sweater|cardigan|fleece|pullover|longsleeve|zip-up|zipup|knit|knitwear)\b/i,
      /卫衣|毛衣|针织衫|开衫|长袖/,
    ],
  },
  {
    key: "pants",
    patterns: [
      /штан/i,
      /джинс/i,
      /брюк/i,
      /шорт/i,
      /джоггер/i,
      /карго/i,
      /треник/i,
      /спортивк/i,
      /леггинс/i,
      /тайтс/i,
      /чинос/i,
      /слакс/i,
      /кюлот/i,
      /бридж/i,
      /капри/i,
      /\b(pants|jeans|trousers|shorts|joggers|cargo|sweatpants|denim|chinos|slacks)\b/i,
      /裤|牛仔裤|休闲裤|短裤/,
    ],
  },
];

function matchSectionText(text: string): ProductSectionKey | null {
  for (const rule of SECTION_KEYWORD_RULES) {
    if (rule.patterns.some((pattern) => pattern.test(text))) {
      return rule.key;
    }
  }
  return null;
}

export function inferProductSection(
  name?: string | null,
  pddSearchQuery?: string | null,
): ProductSectionKey | null {
  const cleanName = name?.trim();
  if (cleanName) {
    const fromName = matchSectionText(cleanName);
    if (fromName) return fromName;
  }

  const cleanQuery = pddSearchQuery?.trim();
  if (cleanQuery) {
    return matchSectionText(cleanQuery);
  }

  return null;
}

export function getEffectiveSection(product: {
  section?: string | null;
  name?: string | null;
  variantsList?: { pddSearchQuery?: string | null }[];
  variants?: { pddSearchQuery?: string | null }[];
}): ProductSectionKey | null {
  const explicit = normalizeSection(product.section);
  if (explicit) return explicit;

  const query =
    product.variantsList?.[0]?.pddSearchQuery ??
    product.variants?.[0]?.pddSearchQuery ??
    null;

  return inferProductSection(product.name, query);
}
