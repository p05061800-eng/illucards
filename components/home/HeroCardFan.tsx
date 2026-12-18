"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export type FanCard = { src: string; href: string; title: string };

const AUTOPLAY_MS = 3400;

/** Позиция карточки относительно активной: -1 слева, 0 в центре, 1 справа, остальные спрятаны. */
function slot(i: number, active: number, n: number): number {
  let d = (i - active + n) % n;
  if (d > n / 2) d -= n;
  return Math.abs(d) <= 1 ? d : d < 0 ? -2 : 2;
}

/** Веер из трёх реальных карточек коллекций: сам листается, боковые кликабельны. */
export function HeroCardFan({ cards }: { cards: FanCard[] }) {
  const [active, setActive] = useState(0);
  const n = cards.length;

  useEffect(() => {
    if (n < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      if (!document.hidden) setActive((a) => (a + 1) % n);
    }, AUTOPLAY_MS);
    return () => window.clearInterval(id);
  }, [n, active]);

  if (n === 0) return null;
  const current = cards[active];

  return (
    <div className="hs-fan">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="hs-fan__ambient" src={current.src} alt="" aria-hidden key={current.src} />
      <div className="hs-fan__stage">
        {cards.map((card, i) => {
          const s = n === 1 ? 0 : slot(i, active, n);
          const frame = (
            <span className="hs-fan__frame">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={card.src} alt="" draggable={false} loading={Math.abs(s) <= 1 ? "eager" : "lazy"} />
              <span className="hs-fan__shine" aria-hidden />
            </span>
          );
          return s === 0 ? (
            <Link
              key={card.href + i}
              href={card.href}
              className="hs-fan__card"
              data-slot="0"
              aria-label={`Коллекция ${card.title}`}
            >
              {frame}
            </Link>
          ) : (
            <button
              key={card.href + i}
              type="button"
              className="hs-fan__card"
              data-slot={String(s)}
              tabIndex={Math.abs(s) === 1 ? 0 : -1}
              aria-hidden={Math.abs(s) > 1 || undefined}
              aria-label={`Показать коллекцию ${card.title}`}
              onClick={() => setActive(i)}
            >
              {frame}
            </button>
          );
        })}
      </div>
      <p className="hs-fan__caption" aria-live="polite">
        <span className="hs-fan__dot" aria-hidden />
        {current.title}
      </p>
    </div>
  );
}
