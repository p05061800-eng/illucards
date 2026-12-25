"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { CUSTOM_ORDER_SHOWCASE } from "@/app/lib/customOrderShowcase";
import { CardFlip } from "@/components/flip/CardFlip";
import type { FlipCardHandle } from "@/components/flip/FlipCard";
import { FlipLightbox } from "@/components/flip/FlipLightbox";
import { prefersReducedMotion } from "@/components/flip/flipMotion";
import { ChevronIcon } from "@/components/site/icons";

const CARDS = CUSTOM_ORDER_SHOWCASE;
const N = CARDS.length;
/** Как у карточек в каталоге. */
const REST = -1.1;
/** Покачивание: пауза на кадре A, плавный переход к B и обратно. Значение — наклон, как у FlipCard. */
const SHOW_CYCLE_MS = 5200;
function showPose(t: number): number {
  const p = (t % SHOW_CYCLE_MS) / SHOW_CYCLE_MS;
  const ease = (x: number) => x * x * (3 - 2 * x);
  if (p < 0.35) return REST;
  if (p < 0.5) return REST + ease((p - 0.35) / 0.15) * 1.8;
  if (p < 0.85) return REST + 1.8;
  return REST + 1.8 - ease((p - 0.85) / 0.15) * 1.8;
}

/**
 * Примеры карточек на заказ: центральную карточку можно крутить, как в каталоге, и она сама
 * показывает варио; соседние выглядывают по бокам, стрелки и свайп по ним листают,
 * нажатие открывает полный просмотр с вращением и задником.
 */
export function CustomOrderDeck() {
  const [idx, setIdx] = useState(0);
  const [open, setOpen] = useState(false);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const deckRef = useRef<HTMLDivElement>(null);
  const flipRef = useRef<FlipCardHandle>(null);
  const visible = useRef(false);
  /** Пока карточку держат или крутят — как в каталоге, показ не перебивает жест. */
  const manual = useRef(false);

  // Пока колода на экране, карточка покачивается и показывает оба кадра варио
  useEffect(() => {
    const el = deckRef.current;
    if (!el || prefersReducedMotion()) return;
    const io = new IntersectionObserver(([e]) => (visible.current = e.isIntersecting), {
      threshold: 0.6,
    });
    io.observe(el);
    let raf = 0;
    let start = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (!visible.current || manual.current) {
        start = 0;
        return;
      }
      if (!start) start = now;
      flipRef.current?.pose(showPose(now - start));
    };
    raf = requestAnimationFrame(tick);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);
  const card = CARDS[idx];
  const step = (d: number) => setIdx((i) => (i + d + N) % N);

  const onDown = (e: PointerEvent) => {
    const onCard = e.target instanceof Element && Boolean(e.target.closest(".ic-flip"));
    swipe.current = onCard ? null : { x: e.clientX, y: e.clientY };
    swiped.current = false;
    if (onCard) manual.current = true;
  };
  const onUp = (e: PointerEvent) => {
    const s = swipe.current;
    swipe.current = null;
    if (manual.current) {
      // После жеста карточка возвращается как в каталоге, затем снова идёт показ
      window.setTimeout(() => {
        manual.current = false;
      }, 1600);
    }
    if (!s) return;
    const dx = e.clientX - s.x;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.clientY - s.y)) {
      swiped.current = true;
      step(dx < 0 ? 1 : -1);
    }
  };
  const openIfTap = () => {
    if (!swiped.current) setOpen(true);
  };

  const peek = (d: -1 | 1) => {
    const c = CARDS[(idx + d + N) % N];
    return (
      <button
        type="button"
        className={`hs-deck__peek is-${d < 0 ? "prev" : "next"}`}
        aria-label={d < 0 ? `Предыдущая: ${c.title}` : `Следующая: ${c.title}`}
        onClick={() => step(d)}
      >
        <CardFlip
          card={c}
          mode="static"
          rest={d < 0 ? -0.8 : 0.8}
          thicknessLayers={3}
          className="hs-deck__peek-flip"
        />
      </button>
    );
  };

  return (
    <div
      ref={deckRef}
      className="hs-deck"
      role="group"
      aria-roledescription="карусель"
      aria-label="Примеры карточек на заказ"
      onPointerDown={onDown}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      {peek(-1)}
      {peek(1)}
      <button
        type="button"
        className="hs-deck__center"
        aria-label={`${card.title} — посмотреть эффект`}
        onClick={openIfTap}
      >
        <CardFlip
          key={card.id}
          ref={flipRef}
          card={card}
          mode="grid"
          rest={REST}
          thicknessLayers={4}
        />
      </button>
      <button
        type="button"
        className="hs-deck__nav is-prev"
        aria-label="Предыдущая карточка"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => step(-1)}
      >
        <ChevronIcon className="hs-icon" />
      </button>
      <button
        type="button"
        className="hs-deck__nav is-next"
        aria-label="Следующая карточка"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => step(1)}
      >
        <ChevronIcon className="hs-icon" />
      </button>
      <span className="hs-deck__dots" aria-hidden>
        {CARDS.map((c, i) => (
          <i key={c.id} className={i === idx ? "is-on" : undefined} />
        ))}
      </span>
      {open ? <FlipLightbox card={card} onClose={() => setOpen(false)} /> : null}
    </div>
  );
}
