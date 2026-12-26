import type { StoredCard } from "@/app/api/cards/route";
import { cardHasRarityTag } from "@/app/lib/cardRarityTags";
import { isCustomOrderCategory } from "@/app/lib/customOrderHeroCarousel";
import {
  inferNoveltySinceMsFromUploadPath,
  parseNoveltySinceMs,
  resolveNoveltySinceMs,
} from "@/app/lib/noveltyExpiry";

/** Если свежих меток нет, в герое остаются недавние новинки, не «на заказ». */
const HERO_FALLBACK_MAX_AGE_MS = 1000 * 60 * 60 * 24 * 90;

/** Новые карточки крутятся в «Новинках» 10 дней. */
export const HOME_NOVELTY_WINDOW_MS = 1000 * 60 * 60 * 24 * 10;
/** После 10 дней в ленте остаются только столько последних добавленных карточек. */
export const HOME_NOVELTY_KEEP = 15;

export type NoveltiesCarouselOrder = {
  /** Явный порядок id в карусели; если пусто — все из пула по умолчанию. */
  cardIds?: string[];
};

function noveltySortKey(card: StoredCard): number {
  return (
    parseNoveltySinceMs(card.noveltySince) ??
    inferNoveltySinceMsFromUploadPath(card.frontImage) ??
    0
  );
}

function sortByAddedDesc(cards: StoredCard[], orderSource: StoredCard[]): StoredCard[] {
  const idx = new Map(orderSource.map((c, i) => [c.id, i]));
  return [...cards].sort((a, b) => {
    const tb = noveltySortKey(b);
    const ta = noveltySortKey(a);
    if (tb !== ta) return tb - ta;
    return (idx.get(b.id) ?? 0) - (idx.get(a.id) ?? 0);
  });
}

/**
 * Лента «Новинки» на главной:
 * карточка, добавленная за последние 10 дней, всегда в ленте;
 * если таких меньше 15, лента добирается до 15 последних добавленных.
 */
export function buildHomeNoveltyCards(
  cards: StoredCard[],
  now = Date.now(),
): StoredCard[] {
  const ranked = sortByAddedDesc(cards, cards);
  const fresh = ranked.filter((card) => {
    const since = noveltySortKey(card);
    return since > 0 && now - since <= HOME_NOVELTY_WINDOW_MS;
  });
  if (fresh.length >= HOME_NOVELTY_KEEP) return fresh;
  return ranked.slice(0, HOME_NOVELTY_KEEP);
}

export function isHeroNoveltyCard(card: StoredCard): boolean {
  if (!card.frontImage?.trim()) return false;
  return card.isNew === true || cardHasRarityTag(card, "novelty");
}

/** Новинки в герое: сначала свежие, затем по порядку в файле. */
export function sortNoveltiesForHeroCarousel(
  cards: StoredCard[],
  globalCardsInFileOrder: StoredCard[],
): StoredCard[] {
  const idx = new Map(globalCardsInFileOrder.map((c, i) => [c.id, i]));
  return [...cards].sort((a, b) => {
    const tb = noveltySortKey(b);
    const ta = noveltySortKey(a);
    if (tb !== ta) return tb - ta;
    return (idx.get(a.id) ?? 0) - (idx.get(b.id) ?? 0);
  });
}

/**
 * Полный список карточек для карусели «Новинки» в герое:
 * все с активной меткой «Новинки» (не старше календарного месяца) или флагом isNew.
 * Если заданы `cardIds`, они идут первыми по порядку, затем остальные из пула.
 */
export function buildNoveltiesCarouselCards(
  cards: StoredCard[],
  order?: NoveltiesCarouselOrder,
): StoredCard[] {
  const pool = cards.filter((c) => isHeroNoveltyCard(c));

  const ids = order?.cardIds?.filter(Boolean) ?? [];
  if (ids.length === 0) {
    return sortNoveltiesForHeroCarousel(pool, cards);
  }

  const allCardsMap = new Map(cards.map((c) => [c.id, c]));
  const out: StoredCard[] = [];
  const seen = new Set<string>();

  for (const id of ids) {
    const c = allCardsMap.get(id);
    if (c && isHeroNoveltyCard(c) && !seen.has(c.id)) {
      seen.add(c.id);
      out.push(c);
    }
  }

  for (const c of pool) {
    if (!seen.has(c.id)) out.push(c);
  }

  return out;
}

/**
 * Правая витрина героя: активные новинки без категории «на заказ».
 * Когда месячная метка уже снята, берём недавние карточки с датой новинки,
 * чтобы слот не схлопывался в единственную карточку на заказ.
 */
export function buildHeroShowcaseCards(cards: StoredCard[]): StoredCard[] {
  const catalog = cards.filter(
    (c) => Boolean(c.frontImage?.trim()) && !isCustomOrderCategory(c.category),
  );
  const active = buildNoveltiesCarouselCards(catalog);
  if (active.length > 0) return active;

  const now = Date.now();
  const recent = catalog.filter((c) => {
    const since = resolveNoveltySinceMs(c);
    return since != null && now - since <= HERO_FALLBACK_MAX_AGE_MS;
  });
  if (recent.length > 0) {
    return sortNoveltiesForHeroCarousel(recent, cards);
  }

  return sortNoveltiesForHeroCarousel(catalog, cards).slice(0, 12);
}
