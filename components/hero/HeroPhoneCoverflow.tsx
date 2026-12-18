"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import type { StoredCard } from "@/app/api/cards/route";
import { isAdultAgeGateTarget } from "@/app/components/AdultContentBlurGate";
import { ultraOrHeroBgUrl } from "@/app/lib/cardUltraBg";
import { CardStackVisual } from "@/components/hero/CardStackVisual";

const REST_LEAN = -0.6;

function stereoMix(lean: number): number {
  const ay = lean * 12;
  const s = Math.sin((ay * Math.PI) / 180);
  const t = Math.min(1, Math.max(0, (s - -0.15) / 0.3));
  return t * t * (3 - 2 * t);
}

/** Угол обзора и смена кадра — как у витрины, где карточка едет вместе с лентой. */
function applyStereo(item: HTMLElement, lean: number) {
  const tilt = item.querySelector<HTMLElement>("[data-cover-tilt]");
  if (tilt) {
    const ay = lean * 12;
    tilt.style.transition = "none";
    tilt.style.transform = `rotateX(0deg) rotateY(${ay.toFixed(2)}deg) translateZ(8px)`;
  }
  const mix = stereoMix(lean);
  const front = item.querySelector<HTMLElement>(".card-vario-front");
  const back = item.querySelector<HTMLElement>(".card-vario-back");
  if (front) front.style.opacity = String(1 - mix);
  if (back) back.style.opacity = String(mix);
}

type Props = {
  cards: StoredCard[];
  activeId: string;
  onNavigate?: (nextId: string) => void;
  onCardClick?: (cardId: string) => void;
};

/**
 * Телефонный герой: лента как на витрине — центральная карточка прямо,
 * соседи меньше и развёрнуты к центру, палец листает. Без слоя наискосок.
 */
export function HeroPhoneCoverflow({
  cards,
  activeId,
  onNavigate,
  onCardClick,
}: Props) {
  const trackRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const centersRef = useRef<number[]>([]);
  const slideWRef = useRef(1);
  const cardWRef = useRef(1);
  const lastARef = useRef<number[]>([]);
  const bestRef = useRef(-1);
  const rafRef = useRef(0);
  const selfNavRef = useRef(false);
  const activeIdRef = useRef(activeId);
  const dragRef = useRef<{ x: number; left: number } | null>(null);
  const movedRef = useRef(false);
  const pointerStartLeftRef = useRef(0);

  activeIdRef.current = activeId;

  const layout = useCallback(() => {
    rafRef.current = 0;
    const track = trackRef.current;
    const centers = centersRef.current;
    const slideW = slideWRef.current;
    if (!track || slideW <= 0 || centers.length === 0) return -1;

    const mid = track.scrollLeft + track.clientWidth / 2;
    const cardW = cardWRef.current;
    let best = 0;
    let bestD = Infinity;
    const lastA = lastARef.current;

    for (let i = 0; i < centers.length; i++) {
      const d = (centers[i]! - mid) / slideW;
      const a = Math.min(Math.abs(d), 3);
      if (Math.abs(d) < bestD) {
        bestD = Math.abs(d);
        best = i;
      }
      const item = itemRefs.current[i];
      const slide = slideRefs.current[i];
      if (!item) continue;
      if (a >= 3 && (lastA[i] ?? 0) >= 3) continue;
      lastA[i] = a;
      const side = Math.sign(d) || 0;
      const scale =
        a <= 1 ? 1 - 0.34 * a : a <= 2 ? 0.66 - 0.12 * (a - 1) : 0.54 - 0.1 * (a - 2);
      const shift =
        -side * (Math.min(a, 1) * 0.13 + Math.max(0, a - 1) * 0.4) * cardW;
      const turn = -side * Math.min(a, 2) * 16;
      item.style.transform = `translate3d(${shift.toFixed(1)}px, 0, 0) rotateY(${turn.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      item.style.visibility = a > 2.6 ? "hidden" : "";
      if (slide) slide.style.zIndex = String(10 - Math.round(a));
      if (a < 1.5) {
        const lean = Math.max(-1, Math.min(1, REST_LEAN - d * 1.6));
        applyStereo(item, lean);
      }
    }

    bestRef.current = best;
    return best;
  }, []);

  const queueLayout = useCallback(() => {
    if (rafRef.current !== 0) return;
    rafRef.current = requestAnimationFrame(() => {
      layout();
    });
  }, [layout]);

  const measure = useCallback(() => {
    const slides = slideRefs.current;
    const first = slides[0];
    if (!first) return;
    const w = first.offsetWidth || 1;
    slideWRef.current = w;
    cardWRef.current = itemRefs.current[0]?.offsetWidth || w;
    centersRef.current = slides.map((sl) =>
      sl ? sl.offsetLeft + w / 2 : 0,
    );
  }, []);

  const scrollToIndex = useCallback((index: number, smooth: boolean) => {
    const track = trackRef.current;
    const center = centersRef.current[index];
    if (!track || center == null) return;
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo({
      left: center - track.clientWidth / 2,
      behavior: smooth && !reduce ? "smooth" : "auto",
    });
  }, []);

  useLayoutEffect(() => {
    measure();
    const idx = Math.max(
      0,
      cards.findIndex((c) => c.id === activeId),
    );
    if (selfNavRef.current) {
      selfNavRef.current = false;
      layout();
      return;
    }
    scrollToIndex(idx, false);
    layout();
  }, [activeId, cards, layout, measure, scrollToIndex]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    let idle = 0;
    const onScroll = () => {
      queueLayout();
      window.clearTimeout(idle);
      idle = window.setTimeout(() => {
        const best = bestRef.current;
        const card = cards[best];
        if (!card || card.id === activeIdRef.current) return;
        selfNavRef.current = true;
        onNavigate?.(card.id);
      }, 160);
    };

    const onResize = () => {
      measure();
      const idx = Math.max(
        0,
        cards.findIndex((c) => c.id === activeIdRef.current),
      );
      scrollToIndex(idx, false);
      layout();
    };

    track.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      track.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      window.clearTimeout(idle);
      if (rafRef.current !== 0) cancelAnimationFrame(rafRef.current);
    };
  }, [cards, layout, measure, onNavigate, queueLayout, scrollToIndex]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      const track = trackRef.current;
      if (!drag || !track) return;
      const dx = e.clientX - drag.x;
      if (!movedRef.current && Math.abs(dx) > 5) {
        movedRef.current = true;
        track.classList.add("is-drag");
      }
      if (movedRef.current) track.scrollLeft = drag.left - dx;
    };
    const onUp = () => {
      const track = trackRef.current;
      if (!dragRef.current || !track) return;
      dragRef.current = null;
      if (!movedRef.current) return;
      track.classList.remove("is-drag");
      scrollToIndex(bestRef.current, true);
      window.setTimeout(() => {
        movedRef.current = false;
      }, 40);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [scrollToIndex]);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    pointerStartLeftRef.current = trackRef.current?.scrollLeft ?? 0;
    movedRef.current = false;
    if (e.pointerType !== "mouse" || e.button > 0) return;
    dragRef.current = {
      x: e.clientX,
      left: trackRef.current?.scrollLeft ?? 0,
    };
  };

  const onSlideClick = (event: ReactMouseEvent<HTMLElement>, index: number) => {
    if (isAdultAgeGateTarget(event.target)) return;
    const track = trackRef.current;
    const drifted = track
      ? Math.abs(track.scrollLeft - pointerStartLeftRef.current) > 6
      : false;
    if (movedRef.current || drifted) return;
    if (index !== bestRef.current) {
      scrollToIndex(index, true);
      return;
    }
    const card = cards[index];
    if (card) onCardClick?.(card.id);
  };

  return (
    <div
      ref={trackRef}
      className="hero-phone-coverflow"
      role="region"
      aria-label="Карточки"
      onPointerDown={onPointerDown}
    >
      {cards.map((card, index) => (
        <div
          key={card.id}
          ref={(el) => {
            slideRefs.current[index] = el;
          }}
          className="hero-phone-coverflow__slide"
        >
          <div
            ref={(el) => {
              itemRefs.current[index] = el;
            }}
            className="hero-phone-coverflow__item"
          >
            <div
              className="hero-phone-coverflow__hit"
              role="link"
              tabIndex={0}
              aria-label={card.title}
              onClick={(event) => onSlideClick(event, index)}
              onKeyDown={(event) => {
                if (event.key !== "Enter" && event.key !== " ") return;
                event.preventDefault();
                if (index !== bestRef.current) {
                  scrollToIndex(index, true);
                  return;
                }
                onCardClick?.(card.id);
              }}
            >
              <CardStackVisual
                card={card}
                ultraBgUrl={ultraOrHeroBgUrl(card)}
                hideUltraLayer
                heroDiagonalLayout
                coverflowSlide
                lazyUntilVisible={Math.abs(index - Math.max(0, cards.findIndex((c) => c.id === activeId))) > 1}
                navigationTapSafe
                rootClassName="relative mx-auto w-full max-w-full overflow-visible rounded-2xl"
              />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
