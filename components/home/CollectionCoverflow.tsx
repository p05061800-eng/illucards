"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { HomeCollection } from "@/app/lib/loadHomeStorefront";
import { cardsCountLabel } from "@/app/lib/cardsWord";
import { BoosterPack } from "@/components/site/BoosterPack";
import { collectionGlowColor } from "@/app/lib/collectionGlow";
import { collectionEnglishName } from "@/app/lib/collectionEnglishName";
import { ArrowIcon } from "@/components/site/icons";

type Props = { collections: HomeCollection[] };

const AUTOPLAY_MS = 3500;

const DRAG_PX = 5;

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Поза как на cards-rwc16u: масштаб, поворот и сдвиг от `d` (в ширинах слота). */
function pose(d: number, cardW: number) {
  const a = Math.min(Math.abs(d), 3);
  const side = Math.sign(d) || 0;
  const scale = a <= 1 ? 1 - 0.28 * a : a <= 2 ? 0.72 - 0.12 * (a - 1) : 0.6 - 0.1 * (a - 2);
  // Сдвиг к центру подобран так, чтобы зазор между соседними пачками был одинаковым.
  const shift = -side * (Math.min(a, 1) * 0.06 + Math.max(0, a - 1) * 0.26) * cardW;
  const turn = -side * Math.min(a, 2) * 4;
  return {
    a,
    transform: `translate3d(${shift.toFixed(1)}px, 0, 0) rotateY(${turn.toFixed(2)}deg) scale(${scale.toFixed(3)})`,
    opacity: String(Math.max(0, Math.min(1, (2.6 - a) / 0.6))),
    visibility: a > 2.6 ? "hidden" : "",
    zIndex: String(10 - Math.round(a)),
  };
}

export function CollectionCoverflow({ collections }: Props) {
  const total = collections.length;
  // Коллекций немного — лента повторена трижды, чтобы листать по кругу и видеть соседей с обеих сторон.
  const loops = total > 1 ? 3 : 1;
  const start = total > 1 ? total : 0;
  const show = Array.from({ length: total * loops }, (_, i) => collections[i % total]);

  const [center, setCenter] = useState(start);
  const centerRef = useRef(start);
  const trackRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const itemRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const geo = useRef({ centers: [] as number[], slideW: 1, step: 1, cardW: 1 });
  const lastA = useRef<number[]>([]);
  const raf = useRef<number | null>(null);
  const settleTimer = useRef<number | null>(null);
  const drag = useRef<{ x: number; left: number } | null>(null);
  const moved = useRef(false);
  const touchedAt = useRef(0);

  const measure = useCallback(() => {
    const slides = slideRefs.current;
    if (!slides[0]) return;
    const slideW = slides[0].offsetWidth;
    const cardW = itemRefs.current[0]?.offsetWidth || slideW;
    const centers = slides.map((s) => (s ? s.offsetLeft + slideW / 2 : 0));
    geo.current = {
      centers,
      slideW,
      step: centers.length > 1 ? centers[1] - centers[0] : slideW,
      cardW,
    };
  }, []);

  const layout = useCallback(() => {
    raf.current = null;
    const track = trackRef.current;
    if (!track) return;
    const { centers, slideW, cardW } = geo.current;
    const mid = track.scrollLeft + track.clientWidth / 2;
    let best = 0;
    let bestD = Infinity;
    centers.forEach((c, i) => {
      const d = (c - mid) / slideW;
      const a = Math.min(Math.abs(d), 3);
      if (Math.abs(d) < bestD) {
        bestD = Math.abs(d);
        best = i;
      }
      const item = itemRefs.current[i];
      const slide = slideRefs.current[i];
      if (!item || !slide) return;
      const p = pose(d, cardW);
      item.style.transform = p.transform;
      item.style.visibility = p.visibility;
      item.style.opacity = p.opacity;
      lastA.current[i] = a;
      slide.style.zIndex = p.zIndex;
    });
    if (best !== centerRef.current) {
      centerRef.current = best;
      setCenter(best);
    }
  }, []);

  const queue = useCallback(() => {
    if (raf.current == null) raf.current = requestAnimationFrame(layout);
  }, [layout]);

  const goTo = useCallback((i: number, smooth = true) => {
    const track = trackRef.current;
    const { centers } = geo.current;
    if (!track || !centers.length) return;
    i = Math.max(0, Math.min(centers.length - 1, i));
    const to = centers[i]! - track.clientWidth / 2;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!smooth || reduce) {
      track.scrollLeft = to;
      layout();
      return;
    }
    track.scrollTo({ left: to, behavior: "smooth" });
  }, [layout]);

  // Уехали в крайнюю копию ленты — незаметно переносимся на ту же коллекцию в средней.
  const recenter = useCallback(() => {
    const track = trackRef.current;
    if (!track || loops < 3 || drag.current) return;
    const loop = Math.floor(centerRef.current / total);
    if (loop === 1) return;
    track.scrollLeft += (1 - loop) * total * geo.current.step;
    layout();
  }, [layout, loops, total]);

  const snapToStart = useCallback((): boolean => {
    const track = trackRef.current;
    const slide = slideRefs.current[start];
    if (!track || !slide) return false;
    const slideW = slide.offsetWidth;
    if (slideW < 8) return false;
    measure();
    const { centers, step } = geo.current;
    const cx = centers[start] ?? slide.offsetLeft + slideW / 2;
    const target = Math.max(0, cx - track.clientWidth / 2);
    const minTarget = start > 0 ? step * (start - 0.35) : 0;
    if (start > 0 && target < minTarget) return false;
    if (start === 0 && target < 2) {
      layout();
      track.classList.remove("is-boot");
      return true;
    }
    track.classList.add("is-boot");
    track.scrollLeft = target;
    if (Math.abs(track.scrollLeft - target) > 4) {
      slide.scrollIntoView({ inline: "center", block: "nearest", behavior: "instant" });
      track.scrollLeft = target;
    }
    layout();
    const done = Math.abs(track.scrollLeft - target) < 12 && target >= minTarget;
    if (done) {
      requestAnimationFrame(() => {
        track.scrollLeft = target;
        layout();
        requestAnimationFrame(() => {
          if (Math.abs(track.scrollLeft - target) < 16) track.classList.remove("is-boot");
          layout();
        });
      });
    }
    return done;
  }, [measure, layout, start]);

  useIsoLayoutEffect(() => {
    snapToStart();
    const id = requestAnimationFrame(snapToStart);
    return () => cancelAnimationFrame(id);
  }, [snapToStart]);

  useEffect(() => {
    let n = 0;
    let frame = 0;
    const tick = () => {
      if (snapToStart() || ++n > 48) return;
      frame = requestAnimationFrame(tick);
    };
    tick();
    const t = window.setTimeout(tick, 200);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(t);
    };
  }, [snapToStart]);

  /** Позы вешаем только через layout(); инлайн style из JSX затирал бы их при каждом setCenter. */
  useIsoLayoutEffect(() => {
    measure();
    layout();
  }, [center, measure, layout, total]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const onScroll = () => {
      queue();
      if (settleTimer.current) window.clearTimeout(settleTimer.current);
      settleTimer.current = window.setTimeout(recenter, 220);
    };
    let width = window.innerWidth;
    const onResize = () => {
      if (window.innerWidth === width) return;
      width = window.innerWidth;
      measure();
      goTo(centerRef.current, false);
      queue();
    };
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(onResize) : null;
    ro?.observe(track);
    const onMove = (e: PointerEvent) => {
      if (!drag.current) return;
      const dx = e.clientX - drag.current.x;
      if (!moved.current && Math.abs(dx) > DRAG_PX) {
        moved.current = true;
        track.classList.add("is-drag");
      }
      if (moved.current) track.scrollLeft = drag.current.left - dx;
    };
    const onUp = () => {
      if (!drag.current) return;
      drag.current = null;
      if (!moved.current) return;
      track.classList.remove("is-drag");
      layout();
      goTo(centerRef.current, true);
    };
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      window.scrollBy(0, e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1));
    };
    track.addEventListener("scroll", onScroll, { passive: true });
    track.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      ro?.disconnect();
      track.removeEventListener("scroll", onScroll);
      track.removeEventListener("wheel", onWheel);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      if (raf.current != null) cancelAnimationFrame(raf.current);
      if (settleTimer.current) window.clearTimeout(settleTimer.current);
    };
  }, [queue, recenter, measure, goTo, layout]);

  const totalRef = useRef(total);
  totalRef.current = total;

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      if (totalRef.current < 2) return;
      if (document.hidden || drag.current) return;
      if (Date.now() - touchedAt.current < AUTOPLAY_MS * 0.85) return;
      goTo(centerRef.current + 1);
    }, AUTOPLAY_MS);
    return () => window.clearInterval(id);
    // Таймер один на всё время: goTo читает актуальные refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (total === 0) return null;
  const active = center % total;
  const current = collections[active];
  const signName = collectionEnglishName(current.name);

  function goNearest(i: number) {
    const c = centerRef.current;
    let best = i;
    for (let j = i; j < show.length; j += total) {
      if (Math.abs(j - c) < Math.abs(best - c)) best = j;
    }
    goTo(best);
  }

  const sceneGlow = collectionGlowColor(current.name, active);

  return (
    <div
      className="hs-cf"
      style={{ "--scene-glow": sceneGlow } as React.CSSProperties}
    >
      <div className="hs-cf__lit" aria-hidden>
        <span className="hs-cf__lit-bloom hs-cf__lit-bloom--deep" />
        <span className="hs-cf__lit-bloom hs-cf__lit-bloom--core" />
        <span className="hs-cf__lit-halo" />
        <span className="hs-cf__lit-arc" />
      </div>
      <div className="hs-cf__floor" aria-hidden />
      <div className="hs-cf__smoke" aria-hidden>
        <span className="hs-cf__smoke-puff hs-cf__smoke-puff--center" />
        <span className="hs-cf__smoke-puff hs-cf__smoke-puff--center hs-cf__smoke-puff--b" />
        <span className="hs-cf__smoke-puff hs-cf__smoke-puff--l" />
        <span className="hs-cf__smoke-puff hs-cf__smoke-puff--r" />
        <span className="hs-cf__smoke-haze" />
      </div>
      <div
        className="hs-cf__sign"
        aria-hidden
        style={{ "--name-len": Math.max(signName.length, 7) } as React.CSSProperties}
      >
        <p className="hs-cf__sign-title" key={active}>
          {signName}
        </p>
      </div>

      <div
        ref={trackRef}
        className="hs-cf__track"
        tabIndex={0}
        aria-roledescription="карусель"
        aria-label="Коллекции: листай влево и вправо"
        onPointerDown={(e) => {
          moved.current = false;
          touchedAt.current = Date.now();
          if (e.pointerType !== "mouse" || e.button > 0) return;
          drag.current = { x: e.clientX, left: e.currentTarget.scrollLeft };
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") slideRefs.current[centerRef.current]?.click();
          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
          e.preventDefault();
          touchedAt.current = Date.now();
          goTo(centerRef.current + (e.key === "ArrowLeft" ? -1 : 1));
        }}
      >
        {show.map((c, i) => {
          const isCenter = i === center;
          const collIndex = i % total;
          const inMiddle = loops === 1 || Math.floor(i / total) === 1;
          return (
            <Link
              key={`${c.name}-${i}`}
              ref={(el) => {
                slideRefs.current[i] = el;
              }}
              href={c.href}
              className={isCenter ? "hs-cf__slide is-active" : "hs-cf__slide"}
              style={
                {
                  "--glow": collectionGlowColor(c.name, collIndex),
                } as React.CSSProperties
              }
              aria-label={`${c.name}, ${cardsCountLabel(c.count)}`}
              aria-current={isCenter ? "true" : undefined}
              aria-hidden={inMiddle ? undefined : true}
              tabIndex={-1}
              draggable={false}
              onClick={(e) => {
                if (moved.current) {
                  e.preventDefault();
                  return;
                }
                if (!isCenter) {
                  e.preventDefault();
                  touchedAt.current = Date.now();
                  goTo(i);
                }
              }}
            >
              <span className="hs-cf__vitrine" aria-hidden>
                <span className="hs-cf__vitrine-hotspot" />
                <span className="hs-cf__vitrine-plinth" />
                <span className="hs-cf__vitrine-pool" />
                <span className="hs-cf__vitrine-floor-streak" />
              </span>
              <span
                ref={(el) => {
                  itemRefs.current[i] = el;
                }}
                className="hs-cf__item"
              >
                <span className="hs-cf__card">
                  <BoosterPack
                    art={c.packArt}
                    fit={c.packFit}
                    card={c.packCard}
                    open={isCenter}
                    eager={Math.abs(i - start) <= 2}
                  />
                </span>
              </span>
            </Link>
          );
        })}
      </div>

      <div className="hs-cf__caption" aria-live="polite">
        <span className="hs-cf__count">{cardsCountLabel(current.count)}</span>
        <Link href={current.href} className="hs-cf__more">
          Смотреть коллекцию
          <ArrowIcon className="hs-cf__more-icon" />
        </Link>
      </div>

      <div className="hs-cf__dots" role="tablist" aria-label="Коллекции">
        {collections.map((c, i) => (
          <button
            key={c.name}
            type="button"
            role="tab"
            aria-selected={i === active}
            aria-label={c.name}
            className={i === active ? "hs-cf__dot is-active" : "hs-cf__dot"}
            style={{ "--glow": collectionGlowColor(c.name, i) } as React.CSSProperties}
            onClick={() => {
              touchedAt.current = Date.now();
              goNearest(i);
            }}
          />
        ))}
      </div>
    </div>
  );
}
