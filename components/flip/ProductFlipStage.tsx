"use client";

import { useCallback, useRef, useState } from "react";
import type { StoredCard } from "@/app/api/cards/route";
import { CardFlip } from "./CardFlip";
import type { FlipCardHandle, FlipSide } from "./FlipCard";
import { FlipLightbox } from "./FlipLightbox";
import { FLIP_REST_LARGE } from "./flipMotion";

/** Карточка на странице товара: при открытии покачивается, кнопки задника и полного экрана. */
export function ProductFlipStage({ card }: { card: StoredCard }) {
  const flipRef = useRef<FlipCardHandle>(null);
  const [side, setSide] = useState<FlipSide>("front");
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  return (
    <div className="ic-flip-stage">
      <div className="ic-flip-stage__glow" aria-hidden />
      <CardFlip
        key={card.id}
        ref={flipRef}
        card={card}
        mode="grid"
        rest={FLIP_REST_LARGE}
        thicknessLayers={7}
        priority
        cartFlySource
        sweepOnMount={500}
        onSideChange={setSide}
        className="ic-flip-stage__card"
      />
      <div className="ic-flip-ctrl">
        <button type="button" className="ic-flip-ctrl__btn" onClick={() => flipRef.current?.turn()}>
          {side === "front" ? "Обратная сторона" : "Лицевая сторона"}
        </button>
        <button type="button" className="ic-flip-ctrl__btn" onClick={() => setOpen(true)}>
          На весь экран
        </button>
      </div>
      {open ? <FlipLightbox card={card} onClose={close} /> : null}
    </div>
  );
}
