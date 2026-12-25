"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import type { StoredCard } from "@/app/api/cards/route";
import { useCurrency } from "@/app/context/CurrencyContext";
import { useFavorites } from "@/app/context/FavoritesContext";
import { formatStoredCardPrice } from "@/app/lib/formatPrice";
import { CardFlip } from "@/components/flip/CardFlip";
import { HeartIcon } from "@/components/site/icons";

const SPEED = 0.06;
const PAUSE_MS = 1800;

function NoveltyCard({ card, hidden }: { card: StoredCard; hidden?: boolean }) {
  const { currency } = useCurrency();
  const { isFavorite, toggleFavorite } = useFavorites();
  const fav = isFavorite(card.id);
  return (
    <article className="hs-novelty" aria-hidden={hidden || undefined}>
      <Link
        href={`/card/${card.id}`}
        className="hs-novelty__art"
        tabIndex={hidden ? -1 : undefined}
        aria-hidden="true"
      >
        <CardFlip
          card={card}
          mode="static"
          rest={-1.1}
          thicknessLayers={3}
          className="hs-novelty__flip"
        />
      </Link>
      <button
        type="button"
        className={fav ? "hs-novelty__fav is-on" : "hs-novelty__fav"}
        aria-label={fav ? "Убрать из избранного" : "В избранное"}
        aria-pressed={fav}
        tabIndex={hidden ? -1 : undefined}
        onClick={() => toggleFavorite(card)}
      >
        <HeartIcon className="hs-icon" filled={fav} />
      </button>
      <span className="hs-novelty__body">
        <Link href={`/card/${card.id}`} className="hs-novelty__title" tabIndex={hidden ? -1 : undefined}>
          {card.title}
        </Link>
        <span className="hs-novelty__meta">{card.category}</span>
        <span className="hs-novelty__price">{formatStoredCardPrice(card, currency)}</span>
      </span>
    </article>
  );
}

/** Бесконечная лента: три копии ряда, сама едет и листается в обе стороны. */
export function NoveltyStrip({ cards }: { cards: StoredCard[] }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = boxRef.current;
    const track = trackRef.current;
    if (!box || !track || cards.length === 0) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const speed = reduce ? 0 : SPEED;
    let setW = 1;
    let pos = 0;
    let last = 0;
    let userUntil = 0;
    let raf = 0;
    let mouse: { x: number; left: number } | null = null;
    let moved = false;

    const measure = () => {
      setW = track.scrollWidth / 3 || 1;
    };
    const recenter = () => {
      if (box.scrollLeft < setW * 0.5) box.scrollLeft += setW;
      else if (box.scrollLeft > setW * 1.5) box.scrollLeft -= setW;
      pos = box.scrollLeft;
    };
    const frame = (now: number) => {
      const dt = Math.min(48, now - (last || now));
      last = now;
      if (now > userUntil && !mouse) {
        pos += speed * dt;
        box.scrollLeft = pos;
        if (pos > setW * 1.5) {
          pos -= setW;
          box.scrollLeft = pos;
        }
      }
      raf = requestAnimationFrame(frame);
    };
    const touched = () => {
      userUntil = performance.now() + PAUSE_MS;
    };
    const onScroll = () => {
      if (performance.now() < userUntil || mouse) {
        pos = box.scrollLeft;
        recenter();
      }
    };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.button > 0) return;
      mouse = { x: e.clientX, left: box.scrollLeft };
      moved = false;
    };
    const onMove = (e: PointerEvent) => {
      if (!mouse) return;
      const dx = e.clientX - mouse.x;
      if (Math.abs(dx) > 5) {
        moved = true;
        box.classList.add("is-drag");
      }
      box.scrollLeft = mouse.left - dx;
      pos = box.scrollLeft;
    };
    const onUp = () => {
      if (!mouse) return;
      mouse = null;
      box.classList.remove("is-drag");
      pos = box.scrollLeft;
      touched();
    };
    const onClick = (e: MouseEvent) => {
      if (!moved) return;
      e.preventDefault();
      e.stopPropagation();
      moved = false;
    };
    const onDragStart = (e: Event) => e.preventDefault();

    const start = () => {
      measure();
      box.scrollLeft = setW;
      pos = setW;
    };
    start();

    const ro = new ResizeObserver(() => {
      measure();
      recenter();
    });
    ro.observe(track);
    const onResize = () => {
      measure();
      recenter();
    };
    window.addEventListener("load", start);
    window.addEventListener("resize", onResize);

    const onTouchScroll = () => {
      pos = box.scrollLeft;
      touched();
    };
    box.addEventListener("touchstart", onTouchScroll, { passive: true });
    box.addEventListener("touchmove", onTouchScroll, { passive: true });
    box.addEventListener("wheel", touched, { passive: true });
    box.addEventListener("scroll", onScroll, { passive: true });
    box.addEventListener("pointerdown", onDown);
    box.addEventListener("click", onClick, true);
    box.addEventListener("dragstart", onDragStart);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      box.removeEventListener("touchstart", onTouchScroll);
      box.removeEventListener("touchmove", onTouchScroll);
      box.removeEventListener("wheel", touched);
      box.removeEventListener("scroll", onScroll);
      box.removeEventListener("pointerdown", onDown);
      box.removeEventListener("click", onClick, true);
      box.removeEventListener("dragstart", onDragStart);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("load", start);
      window.removeEventListener("resize", onResize);
    };
  }, [cards]);

  if (cards.length === 0) return null;

  return (
    <div ref={boxRef} className="hs-strip">
      <div ref={trackRef} className="hs-strip__track">
        {[0, 1, 2].map((copy) =>
          cards.map((card) => (
            <NoveltyCard key={`${copy}-${card.id}`} card={card} hidden={copy !== 0} />
          )),
        )}
      </div>
    </div>
  );
}
