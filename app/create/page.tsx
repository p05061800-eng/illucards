import type { Metadata } from "next";
import { toStorefrontCard } from "@/app/lib/cardsJson";
import { cardHasRarityTag } from "@/app/lib/cardRarityTags";
import { buildCollectionSummaries } from "@/app/lib/collectionSummaries";
import { isCustomOrderCategory } from "@/app/lib/customOrderHeroCarousel";
import { CUSTOM_ORDER_PRICE_BYN, CUSTOM_ORDER_PRICE_RUB } from "@/app/lib/customOrderPricing";
import { loadGitCatalogCards } from "@/app/lib/loadCatalogCards";
import { loadGitCategoryTiles } from "@/app/lib/loadCategoryTiles";
import { CardBuilder, type BuilderCollection } from "@/components/create/CardBuilder";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Своя карточка — IlluCards",
  description: "Соберите свою карточку: герой, фраза, оборот и версия — превью сразу",
  alternates: { canonical: "https://www.illucards.by/create" },
};

export default async function CreatePage() {
  const [cards, tiles] = await Promise.all([loadGitCatalogCards(), loadGitCategoryTiles()]);
  const { summaries, cardsByName } = buildCollectionSummaries(cards, tiles);
  const collections: BuilderCollection[] = summaries
    .map((s) => ({
      name: s.name,
      art: s.packArt,
      heroes: (cardsByName.get(s.name) ?? [])
        .filter((c) => c.frontImage?.trim() && !cardHasRarityTag(c, "adult"))
        .map((c) => ({ id: c.id, title: c.title, image: c.frontImage })),
    }))
    .filter((c) => c.heroes.length > 0);
  const customCard = cards.find((c) => isCustomOrderCategory(c.category));

  return (
    <CardBuilder
      collections={collections}
      orderCard={customCard ? toStorefrontCard(customCard) : null}
      priceByn={CUSTOM_ORDER_PRICE_BYN}
      priceRub={CUSTOM_ORDER_PRICE_RUB}
    />
  );
}
