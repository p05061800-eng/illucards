import type { StoredCard } from "@/app/api/cards/route";
import { cardHasRarityTag } from "@/app/lib/cardRarityTags";
import { toStorefrontCard } from "@/app/lib/cardsJson";
import {
  buildCollectionSummaries,
  type CollectionSummary,
} from "@/app/lib/collectionSummaries";
import {
  collectionOfferPrice,
  collectionPackCards,
} from "@/app/lib/collectionBundle";
import { isCustomOrderCategory } from "@/app/lib/customOrderHeroCarousel";
import {
  CUSTOM_ORDER_PRICE_BYN,
  CUSTOM_ORDER_PRICE_RUB,
} from "@/app/lib/customOrderPricing";
import { loadGitCatalogCards } from "@/app/lib/loadCatalogCards";
import { loadGitCategoryTiles } from "@/app/lib/loadCategoryTiles";
import {
  buildNoveltiesCarouselCards,
  sortNoveltiesForHeroCarousel,
} from "@/app/lib/noveltiesHeroCarousel";
import { readUserReviews } from "@/app/lib/userReviews";

export type HomeCollection = CollectionSummary;

export type HomeBundle = HomeCollection & {
  byn: number;
  rub: number;
  retailByn: number;
  retailRub: number;
  discounted: boolean;
  cards: StoredCard[];
};

export type HomeReview = {
  id: string;
  author: string;
  rating: number;
  text: string;
  date: string;
  images: string[];
  cardTitle: string;
  cardHref: string;
};

export type HomeStorefrontData = {
  collections: HomeCollection[];
  novelties: StoredCard[];
  reviews: HomeReview[];
  bundles: HomeBundle[];
  customOrder: {
    href: string;
    image: string;
    byn: number;
    rub: number;
  } | null;
};

const NOVELTIES_LIMIT = 18;
const REVIEWS_LIMIT = 6;
/** Тестовые записи вида «кпекн» не выводим на главной. */
const REVIEW_MIN_TEXT = 20;

function hasImage(card: StoredCard): boolean {
  return Boolean(card.frontImage?.trim());
}

export async function loadHomeStorefront(): Promise<HomeStorefrontData> {
  const [cards, tiles, reviewsRaw] = await Promise.all([
    loadGitCatalogCards(),
    loadGitCategoryTiles(),
    readUserReviews().catch(() => []),
  ]);

  const shopCards = cards.filter(
    (c) => hasImage(c) && !isCustomOrderCategory(c.category),
  );
  const { summaries: collections, cardsByName } = buildCollectionSummaries(cards, tiles);
  const bundles: HomeBundle[] = [];
  for (const base of collections) {
    const pack = collectionPackCards(cardsByName.get(base.name) ?? []);
    const offer = collectionOfferPrice(base.name, pack);
    if (pack.length > 0 && offer.byn > 0) {
      bundles.push({
        ...base,
        count: pack.length,
        byn: offer.byn,
        rub: offer.rub,
        retailByn: offer.retail.byn,
        retailRub: offer.retail.rub,
        discounted: offer.discounted,
        cards: pack.map(toStorefrontCard),
      });
    }
  }

  const tagged = buildNoveltiesCarouselCards(shopCards);
  const novelties = (
    tagged.length > 0 ? tagged : sortNoveltiesForHeroCarousel(shopCards, shopCards)
  )
    .filter((c) => !cardHasRarityTag(c, "adult"))
    .slice(0, NOVELTIES_LIMIT)
    .map(toStorefrontCard);

  const cardById = new Map(cards.map((c) => [c.id, c]));
  const reviews: HomeReview[] = [...reviewsRaw]
    .filter((r) => r.text.trim().length >= REVIEW_MIN_TEXT)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, REVIEWS_LIMIT)
    .map((r) => {
      const card = cardById.get(r.cardId);
      return {
        id: r.id,
        author: r.author.trim() || "Покупатель",
        rating: r.rating,
        text: r.text.trim(),
        date: r.date,
        images: r.images ?? [],
        cardTitle: card?.title ?? "",
        cardHref: card ? `/card/${card.id}` : "",
      };
    });

  const customCard = cards.find(
    (c) => isCustomOrderCategory(c.category) && hasImage(c),
  );

  return {
    collections,
    novelties,
    reviews,
    bundles,
    customOrder: customCard
      ? {
          href: "/create",
          image: customCard.frontImage,
          byn: CUSTOM_ORDER_PRICE_BYN,
          rub: CUSTOM_ORDER_PRICE_RUB,
        }
      : null,
  };
}
