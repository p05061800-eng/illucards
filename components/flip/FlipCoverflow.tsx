"use client";

import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { ChevronIcon } from "@/components/site/icons";
import { BoosterPack } from "@/components/site/BoosterPack";
import { diveIntoBooster } from "@/components/site/boosterDive";
import { prefersReducedMotion } from "./flipMotion";
import "./flip-coverflow.css";

export type CoverflowItem = {
  key: string;
  /** Обложка бустера. */
  packArt: string;
  packFit: "cover" | "contain";
  /** Карточка, которая выезжает из открытого бустера. */
  packCard?: string;
  title: string;
  subtitle?: string;
  href: string;
  accent: string;
};

/** Пауза перед открытием первого бустера, чтобы было видно, как он открывается. */
const FIRST_OPEN_MS = 350;
/** Сколько открытый бустер с карточкой стоит в центре, прежде чем лента сама листает дальше. */
const AUTO_MS = 4200;
/** Лента повторена трижды: уходя в крайнюю копию, незаметно переносимся в среднюю. */
const COPIES = 3;

type Props = {
  items: CoverflowItem[];
  startIndex?: number;
  ariaLabel?: string;
  /** Индекс центральной коллекции в `items` (после каждой смены). */
  onCenterChange?: (index: number) => void;
};

/**
 * Бесконечная витрина на нативной прокрутке со scroll-snap. Расстояние каждого
 * бустера до центра задаёт его сдвиг, разворот и масштаб. Центральный бустер открывается.
 */
export function FlipCoverflow({
  items,
  startIndex,
  ariaLabel = "Коллекции",
  onCenterChange,
}: Props) {
  const router = useRouter();
  const n = items.length;
  const loop = n > 2;
  const copies = loop ? COPIES : 1;
  const slides = useMemo(
    () => Array.from({ length: n * copies }, (_, i) => items[i % n]!),
    [items, n, copies],
  );
  const rootRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<(HTMLLIElement | null)[]>([]);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const centerRef = useRef(-1);
  const goRef = useRef<(i: number, smooth?: boolean) => void>(() => {});
  const movedRef = useRef(false);
  const [center, setCenter] = useState(() => {
    const start = Math.min(n - 1, Math.max(0, startIndex ?? Math.floor(n / 2)));
    return (loop ? n : 0) + start;
  });
  const [ready, setReady] = useState(false);
  const [held, setHeld] = useState(false);
  const holdTimer = useRef(0);
  useEffect(() => {
    const t = window.setTimeout(() => setReady(true), FIRST_OPEN_MS);
    return () => window.clearTimeout(t);
  }, []);
  useEffect(() => () => window.clearTimeout(holdTimer.current), []);

  /** Палец или мышь на ленте — автолистание ждёт, пока отпустят. */
  const hold = useCallback(() => {
    window.clearTimeout(holdTimer.current);
    setHeld(true);
  }, []);
  const release = useCallback(() => {
    window.clearTimeout(holdTimer.current);
    holdTimer.current = window.setTimeout(() => setHeld(false), AUTO_MS);
  }, []);

  // Лента сама листает коллекции: в центре бустер открывается и из него выезжает карточка
  useEffect(() => {
    if (!ready || held || n < 2 || prefersReducedMotion()) return;
    const t = window.setTimeout(() => {
      if (!document.hidden) goRef.current(centerRef.current + 1);
    }, AUTO_MS);
    return () => window.clearTimeout(t);
  }, [ready, held, center, n]);

  const onCenterChangeRef = useRef(onCenterChange);
  useEffect(() => {
    onCenterChangeRef.current = onCenterChange;
  }, [onCenterChange]);
  useEffect(() => {
    if (n > 0) onCenterChangeRef.current?.(center % n);
  }, [center, n]);

  useEffect(() => {
    const track = trackRef.current;
    const root = rootRef.current;
    if (!track || !root || slides.length === 0) return;
    const reduced = prefersReducedMotion();
    const scope = root.closest<HTMLElement>("[data-accent-scope]") ?? root;

    let centers: number[] = [];
    let slideW = 1;
    let step = 1;
    let cardW = 1;
    let raf = 0;
    let idle = 0;
    let drag: { x: number; left: number } | null = null;
    const last: number[] = [];

    // Размеры читаем один раз и при смене ширины, а не в каждом кадре
    const measure = () => {
      const els = slideRefs.current;
      if (!els[0]) return;
      slideW = els[0].offsetWidth || 1;
      cardW = itemRefs.current[0]?.offsetWidth || slideW;
      centers = els.map((s) => (s ? s.offsetLeft + slideW / 2 : 0));
      step = centers.length > 1 ? centers[1]! - centers[0]! : slideW;
      last.length = 0;
    };

    const setCenterIndex = (i: number) => {
      centerRef.current = i;
      setCenter(i);
      scope.style.setProperty("--acc", slides[i]!.accent);
      slideRefs.current.forEach((s, j) => s?.classList.toggle("is-center", j === i));
    };

    const layout = () => {
      raf = 0;
      const mid = track.scrollLeft + track.clientWidth / 2;
      let best = 0;
      let bestD = Infinity;
      for (let i = 0; i < centers.length; i++) {
        const d = (centers[i]! - mid) / slideW;
        const a = Math.min(Math.abs(d), 3);
        if (Math.abs(d) < bestD) {
          bestD = Math.abs(d);
          best = i;
        }
        // Карточки далеко за краем не трогаем
        if (a >= 3 && (last[i] ?? 0) >= 3) continue;
        last[i] = a;
        const side = Math.sign(d);
        const scale = a <= 1 ? 1 - 0.34 * a : a <= 2 ? 0.66 - 0.12 * (a - 1) : 0.54 - 0.1 * (a - 2);
        const shift = -side * (Math.min(a, 1) * 0.13 + Math.max(0, a - 1) * 0.4) * cardW;
        const turn = -side * Math.min(a, 2) * 16;
        const item = itemRefs.current[i];
        if (item) {
          item.style.transform = `translate3d(${shift.toFixed(1)}px,0,0) rotateY(${turn.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
          item.style.visibility = a > 2.6 ? "hidden" : "";
        }
        const slide = slideRefs.current[i];
        if (slide) slide.style.zIndex = String(10 - Math.round(a));
      }
      if (best !== centerRef.current) setCenterIndex(best);
    };

    const queue = () => {
      if (!raf) raf = requestAnimationFrame(layout);
    };

    const go = (i: number, smooth = true) => {
      const k = Math.max(0, Math.min(slides.length - 1, i));
      track.scrollTo({
        left: centers[k]! - track.clientWidth / 2,
        behavior: smooth && !reduced ? "smooth" : "auto",
      });
    };
    goRef.current = go;

    // Лента остановилась в крайней копии — переносимся в такую же карточку средней
    const recenter = () => {
      if (!loop || drag) return;
      const copy = Math.floor(centerRef.current / n);
      if (copy === 1) return;
      track.scrollLeft += (1 - copy) * n * step;
      layout();
    };

    const onScroll = () => {
      queue();
      window.clearTimeout(idle);
      idle = window.setTimeout(recenter, 160);
    };

    measure();
    go(center, false);
    layout();

    let width = window.innerWidth;
    const onResize = () => {
      // На телефоне resize приходит и при скрытии адресной строки
      if (window.innerWidth === width) return;
      width = window.innerWidth;
      measure();
      go(centerRef.current, false);
      queue();
    };

    // Мышью — тянуть ленту, как пальцем
    const onDown = (e: PointerEvent) => {
      movedRef.current = false;
      if (e.pointerType !== "mouse" || e.button > 0) return;
      e.preventDefault();
      drag = { x: e.clientX, left: track.scrollLeft };
    };
    const onMove = (e: PointerEvent) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      if (!movedRef.current && Math.abs(dx) > 5) {
        movedRef.current = true;
        track.classList.add("is-drag");
      }
      if (movedRef.current) track.scrollLeft = drag.left - dx;
    };
    const onUp = () => {
      if (!drag) return;
      drag = null;
      if (!movedRef.current) return;
      track.classList.remove("is-drag");
      go(centerRef.current);
    };

    track.addEventListener("scroll", onScroll, { passive: true });
    track.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("resize", onResize);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.clearTimeout(idle);
      track.removeEventListener("scroll", onScroll);
      track.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("resize", onResize);
    };
    // Центр после монтирования живёт в ref; раскладка завязана только на набор карточек
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slides, loop, n]);

  const open = useCallback(
    (i: number) => {
      const item = slides[i]!;
      const pack = slideRefs.current[i]?.querySelector<HTMLElement>(".hs-pack");
      if (
        pack &&
        diveIntoBooster(pack, {
          accent: item.accent,
          href: item.href,
          navigate: () => router.push(item.href),
        })
      ) {
        return;
      }
      router.push(item.href);
    },
    [router, slides],
  );

  const onSlideClick = useCallback(
    (i: number) => {
      if (movedRef.current) {
        movedRef.current = false;
        return;
      }
      if (i === centerRef.current) open(i);
      else goRef.current(i);
    },
    [open],
  );

  const onKeyDown = useCallback(
    (e: ReactKeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        goRef.current(centerRef.current + (e.key === "ArrowLeft" ? -1 : 1));
      } else if (e.key === "Enter") {
        open(centerRef.current);
      }
    },
    [open],
  );

  if (n === 0) return null;
  const current = slides[center]!;
  const dot = center % n;

  return (
    <div ref={rootRef} className="ic-cf" style={{ "--acc": current.accent } as CSSProperties}>
      <div
        ref={trackRef}
        className="ic-cf__track"
        tabIndex={0}
        role="listbox"
        aria-label={ariaLabel}
        aria-activedescendant={`ic-cf-${center}`}
        onKeyDown={onKeyDown}
        onPointerDown={hold}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <ul className="ic-cf__list">
          {slides.map((it, i) => {
            const isCenter = i === center;
            return (
              <li
                key={`${it.key}-${i}`}
                id={`ic-cf-${i}`}
                ref={(el) => {
                  slideRefs.current[i] = el;
                }}
                className="ic-cf__slide"
                role="option"
                aria-selected={isCenter}
                aria-label={it.title}
                style={{ "--c": it.accent } as CSSProperties}
                onClick={() => onSlideClick(i)}
              >
                <div
                  ref={(el) => {
                    itemRefs.current[i] = el;
                  }}
                  className="ic-cf__item"
                >
                  <span className="ic-cf__glow" aria-hidden />
                  <div className="ic-cf__pack">
                    {/* Копии одной коллекции открыты вместе: перенос ленты в середину незаметен */}
                    <BoosterPack
                      art={it.packArt}
                      fit={it.packFit}
                      card={it.packCard}
                      open={ready && i % n === dot && Boolean(it.packCard)}
                      eager={Math.abs(i - center) <= 1}
                    />
                  </div>
                  <span className="ic-cf__floor" aria-hidden />
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      <button
        type="button"
        className="ic-cf__nav is-prev"
        aria-label="Предыдущая коллекция"
        onClick={() => goRef.current(centerRef.current - 1)}
      >
        <ChevronIcon className="hs-icon" />
      </button>
      <button
        type="button"
        className="ic-cf__nav is-next"
        aria-label="Следующая коллекция"
        onClick={() => goRef.current(centerRef.current + 1)}
      >
        <ChevronIcon className="hs-icon" />
      </button>
      <div className="ic-cf__cap" aria-live="polite">
        <b>{current.title}</b>
        {current.subtitle ? <span>{current.subtitle}</span> : null}
      </div>
      <div className="ic-cf__dots" aria-hidden>
        {items.map((it, i) => (
          <i key={it.key} className={i === dot ? "is-on" : undefined} />
        ))}
      </div>
    </div>
  );
}
