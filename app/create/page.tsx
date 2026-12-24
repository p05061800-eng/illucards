import type { Metadata } from "next";
import { toStorefrontCard } from "@/app/lib/cardsJson";
import { buildCollectionSummaries } from "@/app/lib/collectionSummaries";
import { isCustomOrderCategory } from "@/app/lib/customOrderHeroCarousel";
import { CUSTOM_ORDER_PRICE_BYN, CUSTOM_ORDER_PRICE_RUB } from "@/app/lib/customOrderPricing";
import { loadGitCatalogCards } from "@/app/lib/loadCatalogCards";
import { loadGitCategoryTiles } from "@/app/lib/loadCategoryTiles";
import { CardBuilder } from "@/components/create/CardBuilder";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Карточка на заказ — IlluCards",
  description: "Карточка на заказ: вселенная, персонаж, фото, название, описание и характеристики",
  alternates: { canonical: "https://www.illucards.by/create" },
};

export default async function CreatePage() {
  const [cards, tiles] = await Promise.all([loadGitCatalogCards(), loadGitCategoryTiles()]);
  const { summaries } = buildCollectionSummaries(cards, tiles);
  const collections = summaries.map((s) => ({ name: s.name })).filter((c) => c.name.trim());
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
