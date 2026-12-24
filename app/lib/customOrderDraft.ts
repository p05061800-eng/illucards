/** Черновик конструктора «карточка на заказ». Хранится в аккаунте, пока заказ не в корзине. */

export type CustomOrderStat = {
  name: string;
  value: string;
};

export type CustomOrderDraft = {
  universe: string;
  customUniverse: string;
  characters: string;
  photoUrl: string;
  title: string;
  description: string;
  cardNumber: string;
  stats: CustomOrderStat[];
  savedAt: number;
};

/** Данные карточки на заказ в корзине и в заказе (без savedAt). */
export type CustomOrderLineMeta = Omit<CustomOrderDraft, "savedAt">;

export function sanitizeCustomOrderLineMeta(raw: unknown): CustomOrderLineMeta | null {
  const draft = sanitizeCustomOrderDraft(raw);
  if (!draft) return null;
  const { savedAt: _savedAt, ...meta } = draft;
  return meta;
}

export const CUSTOM_ORDER_STAT_COUNT = 5;

/** Значение характеристики на макете: до трёх цифр (0–999). */
export const CUSTOM_ORDER_STAT_VALUE_MAX_LEN = 3;

function sanitizeStatValue(raw: unknown): string {
  return clip(raw, CUSTOM_ORDER_STAT_VALUE_MAX_LEN)
    .replace(/\D/g, "")
    .slice(0, CUSTOM_ORDER_STAT_VALUE_MAX_LEN);
}

export function emptyCustomOrderStats(): CustomOrderStat[] {
  return Array.from({ length: CUSTOM_ORDER_STAT_COUNT }, () => ({ name: "", value: "" }));
}

function clip(value: unknown, max: number): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

function safePhotoUrl(value: unknown): string {
  const url = clip(value, 500).trim();
  if (!url) return "";
  if (url.startsWith("/uploads/") || url.startsWith("/")) return url.slice(0, 500);
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") return url;
  } catch {
    /* ignore */
  }
  return "";
}

export function sanitizeCustomOrderDraft(raw: unknown): CustomOrderDraft | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const statsRaw = Array.isArray(o.stats) ? o.stats : [];
  const stats = emptyCustomOrderStats().map((blank, i) => {
    const row = statsRaw[i];
    if (!row || typeof row !== "object") return blank;
    const s = row as Record<string, unknown>;
    return {
      name: clip(s.name, 32).trim(),
      value: sanitizeStatValue(s.value),
    };
  });
  const draft: CustomOrderDraft = {
    universe: clip(o.universe, 80).trim(),
    customUniverse: clip(o.customUniverse, 80).trim(),
    characters: clip(o.characters, 240).trim(),
    photoUrl: safePhotoUrl(o.photoUrl),
    title: clip(o.title, 80).trim(),
    description: clip(o.description, 400).trim(),
    cardNumber: clip(o.cardNumber, 4).trim(),
    stats,
    savedAt:
      typeof o.savedAt === "number" && Number.isFinite(o.savedAt) ? Math.floor(o.savedAt) : Date.now(),
  };
  return isCustomOrderDraftEmpty(draft) ? null : draft;
}

export function isCustomOrderDraftEmpty(draft: CustomOrderDraft): boolean {
  return (
    !draft.universe &&
    !draft.customUniverse &&
    !draft.characters &&
    !draft.photoUrl &&
    !draft.title &&
    !draft.description &&
    !draft.cardNumber &&
    draft.stats.every((s) => !s.name && !s.value)
  );
}

/** Текст позиции в корзине: название, номер, вселенная, персонажи, описание и характеристики. */
export function customOrderCartTitle(draft: CustomOrderDraft): string {
  const universe = draft.customUniverse || draft.universe;
  const stats = draft.stats
    .filter((s) => s.name || s.value)
    .map((s) => [s.name || "характеристика", s.value].filter(Boolean).join(" "))
    .join(", ");
  return [
    draft.cardNumber ? `${draft.title} №${draft.cardNumber}` : draft.title,
    universe,
    draft.characters,
    draft.description,
    stats,
  ]
    .filter(Boolean)
    .join(" · ")
    .slice(0, 300);
}
