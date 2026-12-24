/** Задники карточек (`public/backs`). Нет задника — FlipCard рисует фирменную рубашку. */

/** Общий задник коллекции, ключ — название в нижнем регистре. */
const BACK_BY_CATEGORY: Readonly<Record<string, string>> = {
  marvel: "/backs/marvel.webp",
  dc: "/backs/dc.webp",
  tmnt: "/backs/tmnt.webp",
  "stranger things": "/backs/stranger-things.webp",
  "the boys": "/backs/the-boys.webp",
  naruto: "/backs/naruto.webp",
  football: "/backs/football.webp",
  "трансформеры прайм": "/backs/transformers-prime.webp",
};

/** У Attack on Titan задник у каждого персонажа свой, ключ — id карточки. */
const BACK_BY_CARD_ID: Readonly<Record<string, string>> = {
  "4a3f302f-a115-4f05-b6c0-859042aa570d": "/backs/aot-eren.webp",
  "032661cb-1d3b-4c2f-8bb7-0d42ab0f593c": "/backs/aot-armored.webp",
  "10cde4e3-c39a-451a-9ba6-8fd16aa7bf83": "/backs/aot-colossal.webp",
  "8ab1e1b9-1c32-4467-86e1-9549196a44be": "/backs/aot-female.webp",
  "3d3de2e3-174f-450a-a24e-2de921e790f0": "/backs/aot-mikasa.webp",
};

export function cardBackImage(card: { id: string; category?: string }): string | null {
  const category = card.category?.trim().toLowerCase() ?? "";
  return BACK_BY_CARD_ID[card.id] ?? BACK_BY_CATEGORY[category] ?? null;
}
