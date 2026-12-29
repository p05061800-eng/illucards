"use client";

import { forwardRef, type ReactNode } from "react";
import type { StoredCard } from "@/app/api/cards/route";
import { AdultContentBlurGate } from "@/app/components/AdultContentBlurGate";
import { cardRequiresAgeConfirmation } from "@/app/lib/cardRequiresAgeConfirmation";
import { cardDepthMap } from "./cardDepth";
import { FlipCard, type FlipCardHandle, type FlipMode, type FlipSide } from "./FlipCard";
import { useCardFlipSource } from "./useCardFlipSource";

type Props = {
  card: StoredCard;
  mode?: FlipMode;
  rest?: number;
  sweepOnMount?: number | false;
  sweepDurationMs?: number;
  priority?: boolean;
  cartFlySource?: boolean;
  className?: string;
  onSideChange?: (side: FlipSide) => void;
  children?: ReactNode;
};

/** FlipCard для карточки из базы: кадры варио, задник коллекции, гейт 18+. */
export const CardFlip = forwardRef<FlipCardHandle, Props>(function CardFlip(
  { card, ...rest },
  ref,
) {
  const src = useCardFlipSource(card);
  if (!src.frameA) return null;
  return (
    <AdultContentBlurGate isAdult={cardRequiresAgeConfirmation(card)} cardId={card.id}>
      <FlipCard
        ref={ref}
        alt={card.title}
        frameA={src.frameA}
        frameB={src.frameB}
        frameM={src.frameM}
        back={src.back}
        backFit={src.backFit}
        backLabel={src.backLabel}
        aspectRatio={src.aspectRatio}
        backAspectRatio={src.backAspectRatio}
        fit={src.fit}
        frameAStyle={src.frameAStyle}
        frameBStyle={src.frameBStyle}
        frameMStyle={src.frameMStyle}
        depthMap={src.frameB ? null : cardDepthMap(card.id)}
        {...rest}
      />
    </AdultContentBlurGate>
  );
});
