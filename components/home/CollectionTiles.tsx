"use client";

import Link from "next/link";
import { useRef } from "react";
import { collectionEnglishName } from "@/app/lib/collectionEnglishName";
import { cardsCountLabel } from "@/app/lib/cardsWord";
import type { HomeCollection } from "@/app/lib/loadHomeStorefront";
import { ChevronIcon } from "@/components/site/icons";

/** Плитки коллекций с картинкой из админки; на телефоне листаются пальцем, на сайте — стрелками. */
export function CollectionTiles({ collections }: { collections: HomeCollection[] }) {
  const rowRef = useRef<HTMLUListElement>(null);

  const scroll = (dir: 1 | -1) => {
    const row = rowRef.current;
    if (!row) return;
    row.scrollBy({ left: dir * row.clientWidth * 0.9, behavior: "smooth" });
  };

  return (
    <div className="hs-ctiles">
      <ul ref={rowRef} className="hs-ctiles__row">
        {collections.map((c) => (
          <li key={c.name} className="hs-ctiles__item">
            <Link href={c.href} className="hs-ctile">
              {c.tileFit === "contain" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.tileArt} alt="" className="hs-ctile__blur" loading="lazy" aria-hidden />
              ) : null}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={c.tileArt}
                alt=""
                className={c.tileFit === "contain" ? "hs-ctile__art is-contain" : "hs-ctile__art"}
                loading="lazy"
              />
              <span className="hs-ctile__count">{cardsCountLabel(c.count)}</span>
              <span className="hs-ctile__meta">
                <span className="hs-ctile__name">{collectionEnglishName(c.name)}</span>
                <span className="hs-ctile__more">
                  Коллекция
                  <ChevronIcon className="hs-ctile__chev" />
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <button type="button" className="hs-ctiles__nav is-prev" aria-label="Назад" onClick={() => scroll(-1)}>
        <ChevronIcon className="hs-icon" />
      </button>
      <button type="button" className="hs-ctiles__nav is-next" aria-label="Вперёд" onClick={() => scroll(1)}>
        <ChevronIcon className="hs-icon" />
      </button>
    </div>
  );
}
