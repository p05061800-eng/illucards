import type { StoredCard } from "@/app/api/cards/route";
import type { CategoryTile } from "@/app/lib/categoriesJson";
import { collectionPath } from "@/app/lib/collectionAnchor";
import { cardHasRarityTag } from "@/app/lib/cardRarityTags";
import { isCustomOrderCategory } from "@/app/lib/customOrderHeroCarousel";

export type CollectionSummary = {
  name: string;
  href: string;
  cover: string;
  /** Наклейка на бустере: постер коллекции, иначе плашка. */
  packArt: string;
  /** Постер заполняет пакет целиком; плашка вписывается на размытом фоне. */
  packFit: "cover" | "contain";
  /** Плитка «Популярные коллекции»; если своей картинки нет — наклейка бустера. */
  tileArt: string;
  tileFit: "cover" | "contain";
  /** Карточка, которая выезжает из открытого бустера (без 18+). */
  packCard: string;
  /** Горизонтальный баннер коллекции — приглушённый фон (как на странице коллекции). */
  banner: string;
  /** Вертикальный фон 9:16 для телефона; пусто — на телефоне тоже `banner`. */
  mobileBanner: string;
  count: number;
};

/** Коллекции в порядке админки; «на заказ» и пустые без наклейки бустера не показываем. */
export function buildCollectionSummaries(
  cards: readonly StoredCard[],
  tiles: readonly CategoryTile[],
): { summaries: CollectionSummary[]; cardsByName: Map<string, StoredCard[]> } {
  const cardsByName = new Map<string, StoredCard[]>();
  for (const card of cards) {
    if (!card.frontImage?.trim() || isCustomOrderCategory(card.category)) continue;
    const key = card.category.trim();
    if (!key) continue;
    const list = cardsByName.get(key);
    if (list) list.push(card);
    else cardsByName.set(key, [card]);
  }

  const summaries: CollectionSummary[] = [];
  for (const tile of tiles) {
    const name = tile.name.trim();
    if (!name || isCustomOrderCategory(name)) continue;
    const list = cardsByName.get(name) ?? [];
    const pack = tile.packImage?.trim() ?? "";
    const tileImg = tile.tileImage?.trim() ?? "";
    if (list.length === 0 && !pack && !tileImg) continue;
    const cover =
      tile.plateImage?.trim() ||
      tile.image?.trim() ||
      pack ||
      tileImg ||
      list[0]?.frontImage ||
      "";
    const safe = list.find((c) => !cardHasRarityTag(c, "adult"));
    const packArt = pack || cover;
    summaries.push({
      name,
      href: collectionPath(name),
      cover,
      packArt,
      packFit: pack ? "cover" : "contain",
      tileArt: tileImg || packArt,
      tileFit: tileImg || pack ? "cover" : "contain",
      packCard: safe?.frontImage ?? "",
      banner: tile.backdropImage?.trim() || tile.image?.trim() || "",
      mobileBanner: tile.mobileImage?.trim() ?? "",
      count: list.length,
    });
  }
  return { summaries, cardsByName };
}

export { cardsCountLabel, cardsWord } from "@/app/lib/cardsWord";
