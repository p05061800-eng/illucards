"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect } from "react";
import type { StoredCard } from "@/app/api/cards/route";
import { cardRequiresAgeConfirmation } from "@/app/lib/cardRequiresAgeConfirmation";
import { stashProductCard } from "@/app/lib/productCardPreview";
import { ProductFlipStage } from "@/components/flip/ProductFlipStage";
import { ChevronIcon } from "@/components/site/icons";
import "./product.css";

const MAX_DOTS = 12;

type Props = {
  card: StoredCard;
  /** Карточки коллекции в порядке листания. */
  browseCards: StoredCard[];
};

/** Сцена товара: карточка с флипом, по бокам выглядывают соседние, стрелки и точки. */
export function ProductStage({ card, browseCards }: Props) {
  const router = useRouter();
  const n = browseCards.length;
  const found = browseCards.findIndex((c) => c.id === card.id);
  const idx = found >= 0 ? found : 0;
  const prev = n > 1 ? browseCards[(idx - 1 + n) % n] : null;
  const next = n > 1 ? browseCards[(idx + 1) % n] : null;

  const go = useCallback(
    (target: StoredCard | null) => {
      if (!target) return;
      stashProductCard(target);
      router.push(`/card/${target.id}`, { scroll: false });
    },
    [router],
  );

  useEffect(() => {
    if (n <= 1) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      const el = e.target as HTMLElement | null;
      if (el?.closest("input, textarea, select, [contenteditable='true'], [role='dialog']")) return;
      e.preventDefault();
      go(e.key === "ArrowLeft" ? prev : next);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [n, prev, next, go]);

  const peek = (c: StoredCard | null, side: "prev" | "next") => {
    if (!c || c.id === card.id) return null;
    const src = c.frontImage?.trim();
    if (!src) return null;
    const blur = cardRequiresAgeConfirmation(c);
    return (
      <Link
        href={`/card/${c.id}`}
        scroll={false}
        className={`ic-pstage__peek is-${side}`}
        onClick={() => stashProductCard(c)}
        aria-label={side === "prev" ? `Предыдущая: ${c.title}` : `Следующая: ${c.title}`}
        tabIndex={-1}
        draggable={false}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" draggable={false} className={blur ? "is-blur" : undefined} />
      </Link>
    );
  };

  return (
    <div className="ic-pstage">
      <div className="ic-pstage__row">
        {peek(prev, "prev")}
        {peek(next, "next")}
        <div className="ic-pstage__center">
          <ProductFlipStage card={card} />
        </div>
        {n > 1 ? (
          <>
            <button
              type="button"
              className="ic-pstage__nav is-prev"
              aria-label="Предыдущая карточка"
              onClick={() => go(prev)}
            >
              <ChevronIcon className="hs-icon" />
            </button>
            <button
              type="button"
              className="ic-pstage__nav is-next"
              aria-label="Следующая карточка"
              onClick={() => go(next)}
            >
              <ChevronIcon className="hs-icon" />
            </button>
          </>
        ) : null}
      </div>
      {n > 1 ? (
        n <= MAX_DOTS ? (
          <div className="ic-pstage__dots" aria-hidden>
            {browseCards.map((c, i) => (
              <i key={c.id} className={i === idx ? "is-on" : undefined} />
            ))}
          </div>
        ) : (
          <p className="ic-pstage__count">
            {idx + 1} / {n}
          </p>
        )
      ) : null}
    </div>
  );
}
