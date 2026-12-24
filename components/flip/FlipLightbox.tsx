"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { StoredCard } from "@/app/api/cards/route";
import { CardFlip } from "./CardFlip";
import type { FlipCardHandle, FlipSide } from "./FlipCard";
import { FLIP_REST_LARGE } from "./flipMotion";

/** Полноэкранный просмотр: палец крутит карточку в обе стороны. */
export function FlipLightbox({ card, onClose }: { card: StoredCard; onClose: () => void }) {
  const flipRef = useRef<FlipCardHandle>(null);
  const [side, setSide] = useState<FlipSide>("front");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return createPortal(
    <div
      className="ic-flip-lb"
      role="dialog"
      aria-modal="true"
      aria-label={`${card.title} — 3D-просмотр`}
      onClick={onClose}
    >
      <button type="button" className="ic-flip-lb__close" onClick={onClose} aria-label="Закрыть">
        ×
      </button>
      <div className="ic-flip-lb__stage" onClick={(e) => e.stopPropagation()}>
        <CardFlip
          ref={flipRef}
          card={card}
          mode="free"
          rest={FLIP_REST_LARGE}
          priority
          sweepOnMount={250}
          sweepDurationMs={1400}
          onSideChange={setSide}
          className="ic-flip-lb__card"
        />
        <p className="ic-flip-lb__hint">Крутите карточку пальцем или мышью</p>
        <div className="ic-flip-ctrl">
          <button type="button" className="ic-flip-ctrl__btn" onClick={() => flipRef.current?.turn()}>
            {side === "front" ? "Обратная сторона" : "Лицевая сторона"}
          </button>
          <button
            type="button"
            className="ic-flip-ctrl__btn"
            onClick={() => {
              flipRef.current?.turn(false);
              flipRef.current?.sweep(1400);
            }}
          >
            Покачать
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
