import path from "path";
import { cache } from "react";
import { cardHasRarityTag } from "@/app/lib/cardRarityTags";
import { isCustomOrderCategory } from "@/app/lib/customOrderHeroCarousel";
import { DURABLE_JSON_KEYS, loadDurableJsonText } from "@/app/lib/durableJson";
import {
  effectiveCardPriceByn,
  effectiveCardPriceRub,
} from "@/app/lib/formatPrice";
import { loadGitCatalogCards } from "@/app/lib/loadCatalogCards";
import { loadGitCategoryTiles } from "@/app/lib/loadCategoryTiles";
import {
  DEFAULT_SOCIAL_LINKS_CONFIG,
  parseSocialLinksConfig,
  SOCIAL_NETWORK_LABELS,
  SOCIAL_NETWORK_ORDER,
  type SocialNetworkId,
} from "@/app/lib/socialLinksJson";

export type SiteSearchItem = {
  id: string;
  title: string;
  category: string;
  image: string;
  byn: number;
  rub: number;
  adult: boolean;
};

export type SiteSocial = { id: SocialNetworkId; label: string; href: string };

export type SiteChromeData = {
  socials: SiteSocial[];
  search: SiteSearchItem[];
  customOrderHref: string | null;
  /** Обложка серии по названию коллекции в нижнем регистре — задник 3D-карточек. */
  cardBacks: Record<string, string>;
};

async function readSocials(): Promise<SiteSocial[]> {
  const filePath = path.join(process.cwd(), "data", "social-links.json");
  let config = DEFAULT_SOCIAL_LINKS_CONFIG;
  try {
    const raw = await loadDurableJsonText(DURABLE_JSON_KEYS.social, filePath);
    if (raw) config = parseSocialLinksConfig(JSON.parse(raw));
  } catch {
    /* defaults */
  }
  return SOCIAL_NETWORK_ORDER.filter((id) => id !== "threads")
    .map((id) => ({ id, label: SOCIAL_NETWORK_LABELS[id], href: config.links[id] }))
    .filter((s) => s.href);
}

/** Шапка и подвал всех страниц: соцсети, индекс поиска, ссылка на карточку на заказ. */
export const loadSiteChrome = cache(async (): Promise<SiteChromeData> => {
  const [cards, socials, tiles] = await Promise.all([
    loadGitCatalogCards(),
    readSocials(),
    loadGitCategoryTiles(),
  ]);
  const cardBacks: Record<string, string> = {};
  for (const tile of tiles) {
    const pack = tile.packImage?.trim();
    if (pack && tile.name.trim()) cardBacks[tile.name.trim().toLowerCase()] = pack;
  }
  const withImage = cards.filter((c) => c.frontImage?.trim());
  const customCard = withImage.find((c) => isCustomOrderCategory(c.category));
  const search = withImage
    .filter((c) => !isCustomOrderCategory(c.category))
    .map((c) => ({
      id: c.id,
      title: c.title,
      category: c.category,
      image: c.frontImage,
      byn: effectiveCardPriceByn(c),
      rub: effectiveCardPriceRub(c),
      adult: cardHasRarityTag(c, "adult"),
    }));
  return {
    socials,
    search,
    customOrderHref: customCard ? "/create" : null,
    cardBacks,
  };
});
