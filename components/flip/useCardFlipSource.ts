"use client";

import type { CSSProperties } from "react";
import type { StoredCard } from "@/app/api/cards/route";
import { aspectRatioCssFromDimensions } from "@/app/lib/cardAspectRatio";
import { cardBackImage } from "@/app/lib/cardBacks";
import { useRawImageAspect } from "@/app/lib/useIntrinsicImageAspect";

export type CardFlipSource = {
  frameA: string;
  frameB: string | null;
  /** Средняя сторона тройного варио, между лицом и оборотом. */
  frameM: string | null;
  back: string | null;
  /** Задник всегда целиком, без обрезки краёв. */
  backFit: "cover" | "contain";
  backLabel: string;
  aspectRatio: string;
  /** Пропорции задника: на обороте карточка принимает размер своего фото. */
  backAspectRatio: string | null;
  fit: "cover" | "contain";
  frameAStyle: CSSProperties;
  frameBStyle: CSSProperties;
  frameMStyle: CSSProperties;
};

const PHOTO_FIT: CSSProperties = {
  objectFit: "contain",
  objectPosition: "50% 50%",
};

function storedFrontAspect(card: StoredCard): string | null {
  const w = card.frontImageWidth;
  const h = card.frontImageHeight;
  if (typeof w === "number" && typeof h === "number" && w > 0 && h > 0) {
    return aspectRatioCssFromDimensions(w, h);
  }
  return null;
}

/** Кадры A/B — лицо и оборот варио, середина — `middleImage`. Задник — из админки (`categoryBg`), иначе готовая рубашка коллекции. */
export function useCardFlipSource(card: StoredCard): CardFlipSource {
  const frameA = card.frontImage?.trim() ?? "";
  const rawB = card.backImage?.trim() ?? "";
  const rawM = card.middleImage?.trim() ?? "";
  const customBack = card.categoryBg?.trim() ?? "";
  const back = customBack || cardBackImage(card);
  const frontAspect = useRawImageAspect(frameA);
  const backAspect = useRawImageAspect(back);
  return {
    frameA,
    frameB: rawB && rawB !== frameA ? rawB : null,
    frameM: rawM && rawM !== frameA && rawM !== rawB ? rawM : null,
    back,
    backFit: "contain",
    backLabel: card.category?.trim() ?? "",
    /* Лицо — размер своего файла, без общей рамки коллекции и без кадра 2:3. */
    aspectRatio: frontAspect ?? storedFrontAspect(card) ?? "2 / 3",
    backAspectRatio: backAspect,
    fit: "contain",
    frameAStyle: PHOTO_FIT,
    frameBStyle: PHOTO_FIT,
    frameMStyle: PHOTO_FIT,
  };
}
