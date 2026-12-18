"use client";

import { useMemo } from "react";
import type { StoredCard } from "@/app/api/cards/route";
import { useCart } from "@/app/context/CartContext";
import { playClick } from "@/app/lib/cartUx/playClick";
import {
  collectionOfferPrice,
  collectionPackCards,
} from "@/app/lib/collectionBundle";
import { isCustomOrderCategory } from "@/app/lib/customOrderHeroCarousel";

function money(n: number, suffix: string): string {
  const safe = Number.isFinite(n) ? n : 0;
  return `${safe.toLocaleString("ru-RU")} ${suffix}`;
}

type Props = {
  collectionName: string;
  cards: readonly StoredCard[];
};

export function BuyWholeCollectionButton({ collectionName, cards }: Props) {
  const { addCollectionToCart, openCart } = useCart();
  const packCards = useMemo(() => collectionPackCards(cards), [cards]);
  const offer = useMemo(
    () => collectionOfferPrice(collectionName, packCards),
    [collectionName, packCards],
  );

  if (!collectionName.trim() || isCustomOrderCategory(collectionName)) {
    return null;
  }
  if (packCards.length === 0 || offer.byn <= 0) return null;

  const onClick = () => {
    playClick();
    addCollectionToCart({
      collectionName,
      cards: packCards,
      priceByn: offer.byn,
      priceRub: offer.rub,
    });
    openCart();
  };

  return (
    <div className="flex justify-start px-1">
      <button
        type="button"
        onClick={onClick}
        className="inline-flex max-w-full flex-wrap items-center gap-x-3 gap-y-0.5 rounded-full bg-gradient-to-r from-violet-600 via-fuchsia-600 to-pink-600 px-4 py-2 text-left shadow-[0_8px_28px_-6px_rgba(192,38,211,0.6)] ring-1 ring-violet-300/40 transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300/90 sm:px-5 sm:py-2.5"
      >
        <span className="text-[13px] font-semibold text-white sm:text-sm">
          Купить всю коллекцию · {packCards.length}{" "}
          {packCards.length === 1 ? "карточка" : "карточек"}
        </span>
        <span className="inline-flex items-baseline gap-2 tabular-nums">
          {offer.discounted ? (
            <s className="text-[11px] text-violet-100/70 decoration-violet-100/50 sm:text-xs">
              {money(offer.retail.byn, "BYN")}
            </s>
          ) : null}
          <span className="text-[13px] font-bold text-white sm:text-sm">
            {money(offer.byn, "BYN")} · {money(offer.rub, "₽")}
          </span>
        </span>
      </button>
    </div>
  );
}
