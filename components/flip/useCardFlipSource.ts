"use client";

import type { CSSProperties } from "react";
import type { StoredCard } from "@/app/api/cards/route";
import {
  cardHasKnownArtBoxAspect,
  cardUsesPosterContainFit,
  resolveCardArtBoxAspectCss,
} from "@/app/lib/cardAspectRatio";
import { categoryFocusContainStyle, categoryFocusCoverStyle } from "@/app/lib/imageFocus";
import { useIntrinsicImageAspect } from "@/app/lib/useIntrinsicImageAspect";
import { useCardBack } from "./CardBacksContext";

export type CardFlipSource = {
  frameA: string;
  frameB: string | null;
  back: string | null;
  backLabel: string;
  aspectRatio: string;
  fit: "cover" | "contain";
  frameAStyle: CSSProperties;
  frameBStyle: CSSProperties;
};

/** Кадры A/B — лицо и оборот варио из базы, задник — обложка коллекции. */
export function useCardFlipSource(card: StoredCard): CardFlipSource {
  const frameA = card.frontImage?.trim() ?? "";
  const rawB = card.backImage?.trim() ?? "";
  const back = useCardBack(card.category);
  const { aspectRatioCss } = useIntrinsicImageAspect(
    cardHasKnownArtBoxAspect(card) ? undefined : frameA || undefined,
  );
  const contain = cardUsesPosterContainFit(card.category);
  const focusStyle = contain ? categoryFocusContainStyle : categoryFocusCoverStyle;
  return {
    frameA,
    frameB: rawB && rawB !== frameA ? rawB : null,
    back,
    backLabel: card.category?.trim() ?? "",
    aspectRatio: resolveCardArtBoxAspectCss(card, aspectRatioCss, null),
    fit: contain ? "contain" : "cover",
    frameAStyle: focusStyle(card.frontImageFocus),
    frameBStyle: focusStyle(card.backImageFocus),
  };
}
