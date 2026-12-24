import { cache } from "react";
import type { StoredCard } from "@/app/api/cards/route";
import type { CategoryTile } from "@/app/lib/categoriesJson";
import { loadCatalogCards } from "@/app/lib/loadCatalogCards";
import { loadCategoryTiles } from "@/app/lib/loadCategoryTiles";
import { sortSectionCardsForDefaultCatalog } from "@/app/lib/collectionFilter";
import { buildCollectionSummaries } from "@/app/lib/collectionSummaries";
import { resolveTmntCollections } from "@/app/lib/tmntCollections";

export type ProductCollectionLink = {
  name: string;
  href: string;
  art: string;
  fit: "cover" | "contain";
  count: number;
};

export type ProductPageData = {
  card: StoredCard;
  categoryCards: StoredCard[];
  categoryNames: string[];
  firstCardIdByCategory: Record<string, string>;
  tmntCollections: ReturnType<typeof resolveTmntCollections>;
  collections: ProductCollectionLink[];
};

function bundleFromList(
  card: StoredCard,
  all: StoredCard[],
  categoryTiles: CategoryTile[],
): ProductPageData {
  const cat = card.category?.trim() ?? "";
  const categoryCards =
    cat.length > 0
      ? all.filter((c) => (c.category?.trim() ?? "") === cat)
      : [card];
  const firstCardIdByCategory: Record<string, string> = {};
  const categoryNames = [
    ...new Set(
      all.map((c) => c.category?.trim() ?? "").filter((n) => n.length > 0),
    ),
  ].sort((a, b) => a.localeCompare(b, "ru"));
  for (const name of categoryNames) {
    const inCat = all.filter((c) => (c.category?.trim() ?? "") === name);
    const first = sortSectionCardsForDefaultCatalog(inCat, all)[0];
    if (first) firstCardIdByCategory[name] = first.id;
  }
  const collections = buildCollectionSummaries(all, categoryTiles)
    .summaries.filter((s) => s.name !== cat && s.count > 0)
    .map((s) => ({
      name: s.name,
      href: s.href,
      art: s.packArt,
      fit: s.packFit,
      count: s.count,
    }));
  return {
    card,
    categoryCards,
    categoryNames,
    firstCardIdByCategory,
    tmntCollections: resolveTmntCollections(categoryTiles),
    collections,
  };
}

/** Каталог из админки (Redis), иначе git-файл. */
export const loadProductPageData = cache(
  async (id: string): Promise<ProductPageData | null> => {
    const [cards, tiles] = await Promise.all([loadCatalogCards(), loadCategoryTiles()]);
    const hit = cards.find((c) => c.id === id);
    if (!hit) return null;
    return bundleFromList(hit, cards, tiles);
  },
);
