import type { StoredCard } from "@/app/api/cards/route";

/** Примеры карточек на заказ на главной: два кадра варио, задник — по категории (cardBacks). */
const EXAMPLES = [
  { id: "dima-arina", title: "Дима и Арина", category: "Marvel", w: 717 },
  { id: "mikhail-arina", title: "Михаил и Арина", category: "Marvel", w: 701 },
  { id: "yarik-ulyana", title: "Ярик и Ульяна", category: "DC", w: 698 },
] as const;

export const CUSTOM_ORDER_SHOWCASE: StoredCard[] = EXAMPLES.map((e) => ({
  id: `custom-order-${e.id}`,
  title: e.title,
  description: "",
  category: e.category,
  subcategory: "",
  frontImage: `/custom-order/${e.id}-a.webp`,
  backImage: `/custom-order/${e.id}-b.webp`,
  frontImageWidth: e.w,
  frontImageHeight: 1024,
  inStock: true,
  ratingAvg: 0,
  reviewCount: 0,
  isNew: false,
  isPopular: false,
  isSale: false,
  price: 0,
  rarity: "common",
  stats: { power: 0, speed: 0, intelligence: 0, magic: 0 },
}));
