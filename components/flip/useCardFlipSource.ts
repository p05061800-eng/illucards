"use client";

import type { CSSProperties } from "react";
import type { StoredCard } from "@/app/api/cards/route";
import {
  cardHasKnownArtBoxAspect,
  resolveCardArtBoxAspectCss,
} from "@/app/lib/cardAspectRatio";
import { cardBackImage } from "@/app/lib/cardBacks";
import { categoryFocusContainStyle } from "@/app/lib/imageFocus";
import {
  useIntrinsicImageAspect,
  useRawImageAspect,
} from "@/app/lib/useIntrinsicImageAspect";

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
  fit: "cover" | "contain";
  frameAStyle: CSSProperties;
  frameBStyle: CSSProperties;
  frameMStyle: CSSProperties;
};

/** Кадры A/B — лицо и оборот варио, середина — `middleImage`. Задник — из админки (`categoryBg`), иначе готовая рубашка коллекции. */
export function useCardFlipSource(card: StoredCard): CardFlipSource {
  const frameA = card.frontImage?.trim() ?? "";
  const rawB = card.backImage?.trim() ?? "";
  const rawM = card.middleImage?.trim() ?? "";
  const customBack = card.categoryBg?.trim() ?? "";
  const back = customBack || cardBackImage(card);
  const { aspectRatioCss } = useIntrinsicImageAspect(
    cardHasKnownArtBoxAspect(card) ? undefined : frameA || undefined,
  );
  const backAspect = useRawImageAspect(back);
  const focusStyle = categoryFocusContainStyle;
  return {
    frameA,
    frameB: rawB && rawB !== frameA ? rawB : null,
    frameM: rawM && rawM !== frameA && rawM !== rawB ? rawM : null,
    back,
    backFit: "contain",
    backLabel: card.category?.trim() ?? "",
    /* Рамка по пропорциям задника: иначе кадр 2:3 срезает края картинки. */
    aspectRatio: backAspect ?? resolveCardArtBoxAspectCss(card, aspectRatioCss, null),
    fit: "contain",
    frameAStyle: focusStyle(card.frontImageFocus),
    frameBStyle: focusStyle(card.backImageFocus),
    frameMStyle: focusStyle(card.middleImageFocus),
  };
}
