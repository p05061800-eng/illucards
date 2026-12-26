import { parseImageFocus, type ImageFocus } from "@/app/lib/imageFocus";
import { bucketCardArtFrameAspectCssFromDimensions } from "@/app/lib/cardAspectRatio";
import { publicCdnUploadUrl } from "@/app/lib/publicCdnUploadUrl";

export type TmntSubcollectionTile = {
  id: "turtles" | "foes";
  name: string;
};

function parseTmntSubcollectionId(raw: unknown): TmntSubcollectionTile["id"] | undefined {
  const s = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (s === "turtles" || s === "foes") return s;
  return undefined;
}

export type CategoryTile = {
  name: string;
  /** Горизонтальный баннер раздела в коллекции. */
  image: string;
  imageFocus?: ImageFocus;
  /** Вертикальный фон 9:16 для телефона; если пусто — обрезается `image`. */
  mobileImage?: string;
  /** Широкий фон 16:9 для компьютера; если пусто — `image`. */
  backdropImage?: string;
  /** Квадратная плашка в герое; если пусто — подставляется `image`. */
  plateImage?: string;
  plateImageFocus?: ImageFocus;
  /** Наклейка на бустере (вертикальный постер); если пусто — плашка. */
  packImage?: string;
  /** Картинка плитки «Популярные коллекции» на главной; если пусто — наклейка бустера. */
  tileImage?: string;
  /** Названия подколлекций TMNT (только для категории TMNT). */
  tmntSubcollections?: TmntSubcollectionTile[];
  /**
   * Эталонные пиксели рамки карточек витрины для этой категории (соотношение сторон).
   * Если не задано — общий fallback (файл лица / пресет карточки).
   */
  cardFrameWidth?: number;
  cardFrameHeight?: number;
};

export const CUSTOM_ORDER_CATEGORY_NAME = "Карточка на заказ";

/** Плашка «Карточка на заказ» всегда первая в ленте и в коллекции. */
export function withCustomOrderCategoryFirst(
  tiles: readonly CategoryTile[],
): CategoryTile[] {
  const list = tiles.slice();
  const idx = list.findIndex(
    (t) => t.name.trim().toLowerCase() === CUSTOM_ORDER_CATEGORY_NAME.toLowerCase(),
  );
  if (idx <= 0) return list;
  const [item] = list.splice(idx, 1);
  list.unshift(item);
  return list;
}

export function parseCategoriesJson(raw: unknown): CategoryTile[] {
  if (!Array.isArray(raw)) return [];
  const parsed = raw.map((row) => {
    const o = row as Record<string, unknown>;
    const tile: CategoryTile = {
      name: typeof o.name === "string" ? o.name : "",
      image:
        typeof o.image === "string" ? publicCdnUploadUrl(o.image) : "",
    };
    const f = parseImageFocus(o.imageFocus);
    if (f) {
      tile.imageFocus = f;
    }
    if (typeof o.plateImage === "string" && o.plateImage.trim()) {
      tile.plateImage = publicCdnUploadUrl(o.plateImage.trim());
    }
    if (typeof o.packImage === "string" && o.packImage.trim()) {
      tile.packImage = publicCdnUploadUrl(o.packImage.trim());
    }
    if (typeof o.tileImage === "string" && o.tileImage.trim()) {
      tile.tileImage = publicCdnUploadUrl(o.tileImage.trim());
    }
    if (typeof o.mobileImage === "string" && o.mobileImage.trim()) {
      tile.mobileImage = publicCdnUploadUrl(o.mobileImage.trim());
    }
    if (typeof o.backdropImage === "string" && o.backdropImage.trim()) {
      tile.backdropImage = publicCdnUploadUrl(o.backdropImage.trim());
    }
    const pf = parseImageFocus(o.plateImageFocus);
    if (pf) {
      tile.plateImageFocus = pf;
    }
    if (Array.isArray(o.tmntSubcollections)) {
      const subs: TmntSubcollectionTile[] = [];
      for (const row of o.tmntSubcollections) {
        if (!row || typeof row !== "object" || Array.isArray(row)) continue;
        const r = row as Record<string, unknown>;
        const id = parseTmntSubcollectionId(r.id);
        const name = typeof r.name === "string" ? r.name.trim() : "";
        if (id && name) subs.push({ id, name });
      }
      if (subs.length > 0) tile.tmntSubcollections = subs;
    }
    const cw = Number(o.cardFrameWidth);
    const ch = Number(o.cardFrameHeight);
    if (Number.isFinite(cw) && Number.isFinite(ch) && cw > 0 && ch > 0 && cw <= 65535 && ch <= 65535) {
      tile.cardFrameWidth = Math.round(cw);
      tile.cardFrameHeight = Math.round(ch);
    }
    return tile;
  });
  return withCustomOrderCategoryFirst(parsed);
}

function tileKey(name: string): string {
  return name.trim().toLowerCase();
}

function pickImage(primary: string | undefined, fallback: string | undefined): string {
  const a = primary?.trim() ?? "";
  if (a) return a;
  return fallback?.trim() ?? "";
}

/**
 * Git — полный набор плашек. Redis может быть короче после сброса:
 * не выкидываем git-категории и не затираем пустым image.
 */
export function mergeCategoryTiles(
  fileTiles: readonly CategoryTile[],
  redisTiles: readonly CategoryTile[],
): CategoryTile[] {
  if (redisTiles.length === 0) return [...fileTiles];
  if (fileTiles.length === 0) return [...redisTiles];

  const byKey = new Map<string, CategoryTile>();
  const order: string[] = [];

  const remember = (tile: CategoryTile, overlay: boolean) => {
    const key = tileKey(tile.name);
    if (!key) return;
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, { ...tile });
      order.push(key);
      return;
    }
    if (!overlay) return;
    byKey.set(key, {
      ...prev,
      ...tile,
      name: tile.name.trim() || prev.name,
      image: pickImage(tile.image, prev.image),
      plateImage: pickImage(tile.plateImage, prev.plateImage) || undefined,
      packImage: pickImage(tile.packImage, prev.packImage) || undefined,
      tileImage: pickImage(tile.tileImage, prev.tileImage) || undefined,
      mobileImage: pickImage(tile.mobileImage, prev.mobileImage) || undefined,
      backdropImage: pickImage(tile.backdropImage, prev.backdropImage) || undefined,
      imageFocus: tile.imageFocus ?? prev.imageFocus,
      plateImageFocus: tile.plateImageFocus ?? prev.plateImageFocus,
      tmntSubcollections:
        tile.tmntSubcollections && tile.tmntSubcollections.length > 0
          ? tile.tmntSubcollections
          : prev.tmntSubcollections,
      cardFrameWidth: tile.cardFrameWidth ?? prev.cardFrameWidth,
      cardFrameHeight: tile.cardFrameHeight ?? prev.cardFrameHeight,
    });
  };

  for (const tile of fileTiles) remember(tile, false);
  for (const tile of redisTiles) remember(tile, true);
  return withCustomOrderCategoryFirst(
    order.map((key) => byKey.get(key)!).filter(Boolean),
  );
}

/**
 * Сопоставление строки `category` из карточки с плиткой категории
 * (учёт регистра, Marvel ↔ Spider-Man, Stranger Things).
 */
export function findCategoryTileForCardCategory(
  tiles: readonly CategoryTile[],
  cardCategory: string | undefined,
): CategoryTile | undefined {
  const c = cardCategory?.trim() ?? "";
  if (!c) return undefined;
  const byExact = tiles.find((t) => t.name === c);
  if (byExact) return byExact;
  const lower = c.toLowerCase();
  const byLower = tiles.find((t) => t.name.toLowerCase() === lower);
  if (byLower) return byLower;
  if (c === "Очень странные дела") {
    return tiles.find((t) => t.name === "Stranger Things");
  }
  const marvel = tiles.find((t) => t.name === "Marvel");
  if (
    marvel &&
    (lower === "marvel" || lower === "spider-man" || lower === "spider man")
  ) {
    return marvel;
  }
  return undefined;
}

export function categoryFrameAspectCssFromTile(
  tile: CategoryTile | undefined,
): string | undefined {
  const w = tile?.cardFrameWidth;
  const h = tile?.cardFrameHeight;
  if (
    typeof w !== "number" ||
    typeof h !== "number" ||
    w <= 0 ||
    h <= 0
  ) {
    return undefined;
  }
  return bucketCardArtFrameAspectCssFromDimensions(w, h);
}

export function categoryFrameAspectCssFromTiles(
  tiles: readonly CategoryTile[],
  cardCategory: string | undefined,
): string | undefined {
  return categoryFrameAspectCssFromTile(
    findCategoryTileForCardCategory(tiles, cardCategory),
  );
}
