"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  DEG_PER_WIDTH,
  FLIP_DRAG_SLOP_PX,
  FLIP_EASE,
  FLIP_FRICTION,
  FLIP_HOVER_EASE,
  FLIP_MAX_VELOCITY,
  FLIP_REST,
  FLIP_STILL_MS,
  facingFront,
  prefersReducedMotion,
  rad,
  varioLayers,
} from "./flipMotion";
import { DepthFace } from "./DepthFace";
import "./flip-card.css";

export type FlipSide = "front" | "back";

export type FlipCardHandle = {
  /** true — на задник, false — на лицо, без аргумента — на 180° дальше. */
  turn: (toBack?: boolean) => void;
  /** Покачать карточку, чтобы самой показать эффект. */
  sweep: (durationMs?: number) => void;
  /** Поставить наклон сразу, без анимации (витрина двигает карточки при прокрутке). */
  pose: (x: number, y?: number) => void;
  /** Сразу поставить лицом. */
  reset: () => void;
  readonly element: HTMLDivElement | null;
};

/**
 * grid — сетка каталога: палец по горизонтали крутит, по вертикали прокручивает страницу;
 * free — полноэкранный просмотр: оба направления крутят карточку;
 * static — без жестов, угол задаёт родитель через `pose` (витрина).
 */
export type FlipMode = "grid" | "free" | "static";

type Props = {
  frameA: string;
  /** Второй кадр варио. Без него — обычная 3D-карточка. */
  frameB?: string | null;
  /** Средний кадр тройного варио. Нужны оба кадра A и B. */
  frameM?: string | null;
  /** Задник. Без него — фирменная рубашка. */
  back?: string | null;
  backFit?: "cover" | "contain";
  backLabel?: string;
  alt: string;
  mode?: FlipMode;
  rest?: number;
  /** Задержка (мс) перед однократным показом эффекта после монтирования. */
  sweepOnMount?: number | false;
  sweepDurationMs?: number;
  aspectRatio?: string;
  /** Пропорции задника. Пока карточка повёрнута оборотом, рамка совпадает с ним. */
  backAspectRatio?: string | null;
  fit?: "cover" | "contain";
  frameAStyle?: CSSProperties;
  frameBStyle?: CSSProperties;
  frameMStyle?: CSSProperties;
  /** Карта глубины обычной 3D-карточки: фон и персонаж едут по-разному. */
  depthMap?: string | null;
  priority?: boolean;
  /** Отметка для анимации «полёта в корзину». */
  cartFlySource?: boolean;
  className?: string;
  style?: CSSProperties;
  onSideChange?: (side: FlipSide) => void;
  /** Поверх лица (бейджи), вращается вместе с карточкой. */
  children?: ReactNode;
};

type Drag = {
  x: number;
  y: number;
  lx: number;
  ly: number;
  t: number;
  sx: number;
  sy: number;
  w: number;
  touch: boolean;
  flipY: 1 | -1;
};

export const FlipCard = forwardRef<FlipCardHandle, Props>(function FlipCard(
  {
    frameA,
    frameB,
    frameM,
    back,
    backFit = "contain",
    backLabel,
    alt,
    mode = "grid",
    rest = FLIP_REST,
    sweepOnMount = false,
    sweepDurationMs = 1500,
    aspectRatio,
    backAspectRatio,
    fit = "cover",
    frameAStyle,
    frameBStyle,
    frameMStyle,
    depthMap,
    priority = false,
    cartFlySource = false,
    className = "",
    style,
    onSideChange,
    children,
  },
  ref,
) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [shownSide, setShownSide] = useState<FlipSide>("front");
  const tiltRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<Omit<FlipCardHandle, "element"> | null>(null);
  const onSideChangeRef = useRef(onSideChange);
  const tripleRef = useRef(false);
  const stereoRef = useRef(false);
  const depthRef = useRef(false);
  useEffect(() => {
    onSideChangeRef.current = onSideChange;
  }, [onSideChange]);

  useImperativeHandle(
    ref,
    () => ({
      turn: (toBack) => apiRef.current?.turn(toBack),
      sweep: (ms) => apiRef.current?.sweep(ms),
      pose: (x, y) => apiRef.current?.pose(x, y),
      reset: () => apiRef.current?.reset(),
      get element() {
        return rootRef.current;
      },
    }),
    [],
  );

  useEffect(() => {
    const el = rootRef.current;
    const tilt = tiltRef.current;
    if (!el || !tilt) return;

    const reduced = prefersReducedMotion();
    const tgt = { x: 0, y: 0 };
    const cur = { x: 0, y: 0 };
    const vel = { x: 0, y: 0 };
    let hx = rest;
    let hy = 0;
    let thx = rest;
    let thy = 0;
    let raf = 0;
    let anim = 0;
    let dragging: Drag | null = null;
    let moved = false;
    let side: FlipSide = "front";

    function render() {
      const ay = cur.y + hx * 12;
      const ax = cur.x - hy * 9;
      tilt!.style.transform = `rotateX(${ax.toFixed(2)}deg) rotateY(${ay.toFixed(2)}deg)`;
      const s = Math.sin(rad(ay));
      const v = Math.sin(rad(ax));
      const nextSide: FlipSide = facingFront(ax, ay) ? "front" : "back";
      if (nextSide !== side) {
        side = nextSide;
        el!.dataset.side = side;
        setShownSide(side);
        onSideChangeRef.current?.(side);
      }
      const st = el!.style;
      const layers = varioLayers(ay, tripleRef.current);
      st.setProperty("--mix-a", layers.a.toFixed(3));
      st.setProperty("--mix-m", layers.m.toFixed(3));
      st.setProperty("--mix", layers.b.toFixed(3));
      st.setProperty("--holo", Math.min(0.75, (Math.abs(s) + Math.abs(v)) * 1.1 + 0.06).toFixed(3));
      st.setProperty("--hpx", `${(50 + s * 60).toFixed(1)}%`);
      st.setProperty("--hpy", `${(50 - v * 60).toFixed(1)}%`);
      st.setProperty("--sheen", `${(s * 160).toFixed(1)}%`);
      /* Стерео и глубина: наклон задаёт, насколько сильно едет картинка. */
      const motionOn =
        (stereoRef.current || depthRef.current) && nextSide === "front" && !reduced;
      const sx = motionOn ? Math.max(-1, Math.min(1, s * 2.4)) : 0;
      const sy = motionOn ? Math.max(-1, Math.min(1, v * 2.4)) : 0;
      st.setProperty("--sx", sx.toFixed(3));
      st.setProperty("--sy", sy.toFixed(3));
      st.setProperty("--stereo", Math.min(1, Math.abs(sx) * 0.85 + Math.abs(sy) * 0.35).toFixed(3));
    }

    function settle() {
      cur.x = tgt.x;
      cur.y = tgt.y;
      hx = thx;
      hy = thy;
      render();
      raf = 0;
      el!.classList.remove("is-live");
    }

    function tick() {
      if (!dragging) {
        tgt.x += vel.x;
        tgt.y += vel.y;
        vel.x *= FLIP_FRICTION;
        vel.y *= FLIP_FRICTION;
        if (Math.abs(vel.x) < 0.01) vel.x = 0;
        if (Math.abs(vel.y) < 0.01) vel.y = 0;
      }
      cur.x += (tgt.x - cur.x) * FLIP_EASE;
      cur.y += (tgt.y - cur.y) * FLIP_EASE;
      hx += (thx - hx) * FLIP_HOVER_EASE;
      hy += (thy - hy) * FLIP_HOVER_EASE;
      render();
      const still =
        !dragging &&
        !vel.x &&
        !vel.y &&
        Math.abs(tgt.x - cur.x) < 0.02 &&
        Math.abs(tgt.y - cur.y) < 0.02 &&
        Math.abs(thx - hx) < 0.002 &&
        Math.abs(thy - hy) < 0.002;
      if (still) settle();
      else raf = requestAnimationFrame(tick);
    }

    function wake() {
      if (raf) return;
      el!.classList.add("is-live");
      raf = requestAnimationFrame(tick);
    }

    function pose(x: number, y = 0) {
      hx = thx = x;
      hy = thy = y;
      render();
    }

    function lean(x: number, y = 0) {
      thx = x;
      thy = y;
      wake();
    }

    function stopAnim() {
      if (anim) cancelAnimationFrame(anim);
      anim = 0;
    }

    function turn(toBack?: boolean) {
      const front = facingFront(tgt.x, tgt.y);
      if (toBack !== undefined && toBack !== front) return;
      tgt.y = Math.round(tgt.y / 180) * 180 + 180;
      tgt.x = Math.round(tgt.x / 360) * 360;
      vel.x = vel.y = 0;
      wake();
    }

    function sweep(duration = sweepDurationMs) {
      if (reduced) return;
      stopAnim();
      el!.classList.add("is-live");
      const t0 = performance.now();
      const stereo = stereoRef.current || depthRef.current;
      const triple = tripleRef.current;
      const swingX = stereo ? 1.9 : triple ? 2.7 : 2.2;
      const swingY = stereo ? 0.85 : 0.28;
      const step = (t: number) => {
        const p = Math.min(1, (t - t0) / duration);
        const wave = Math.sin(p * Math.PI * 2);
        const fade = 1 - p * 0.18;
        pose(rest + wave * swingX * fade, wave * swingY * fade);
        if (p < 1) {
          anim = requestAnimationFrame(step);
        } else {
          anim = 0;
          pose(rest);
          if (!raf) el!.classList.remove("is-live");
        }
      };
      anim = requestAnimationFrame(step);
    }

    function reset() {
      stopAnim();
      tgt.x = tgt.y = cur.x = cur.y = vel.x = vel.y = 0;
      pose(rest);
    }

    apiRef.current = { turn, sweep, pose, reset };
    el.dataset.side = side;
    pose(rest);

    const cleanups: Array<() => void> = [];
    const on = <K extends keyof HTMLElementEventMap>(
      type: K,
      fn: (e: HTMLElementEventMap[K]) => void,
      opts?: AddEventListenerOptions,
    ) => {
      el.addEventListener(type, fn as EventListener, opts);
      cleanups.push(() => el.removeEventListener(type, fn as EventListener, opts));
    };

    if (mode !== "static") {
      const free = mode === "free";

      on("pointerdown", (e) => {
        if (e.button > 0) return;
        // Иначе ссылка-родитель начинает нативный drag и жест обрывается pointercancel
        if (e.pointerType === "mouse") e.preventDefault();
        stopAnim();
        dragging = {
          x: e.clientX,
          y: e.clientY,
          lx: e.clientX,
          ly: e.clientY,
          t: performance.now(),
          sx: tgt.x,
          sy: tgt.y,
          w: el.clientWidth || 1,
          touch: e.pointerType !== "mouse",
          // Вверх ногами горизонталь зеркалится — «вправо» всегда остаётся вправо
          flipY: Math.cos(rad(cur.x)) < 0 ? -1 : 1,
        };
        vel.x = vel.y = 0;
        moved = false;
      });

      on("pointermove", (e) => {
        if (dragging) {
          const dx = e.clientX - dragging.x;
          const dy = e.clientY - dragging.y;
          if (!moved && Math.hypot(dx, dy) > FLIP_DRAG_SLOP_PX) {
            // Палец идёт в основном вертикально — это прокрутка страницы
            if (dragging.touch && !free && Math.abs(dy) > Math.abs(dx)) {
              dragging = null;
              return;
            }
            stopAnim();
            moved = true;
            el.classList.add("is-dragging");
            try {
              el.setPointerCapture(e.pointerId);
            } catch {
              /* указатель уже отпущен */
            }
          }
          if (moved) {
            const vertical = !dragging.touch || free;
            const k = DEG_PER_WIDTH / dragging.w;
            tgt.y = dragging.sy + dx * k * dragging.flipY;
            if (vertical) tgt.x = dragging.sx - dy * k;
            const now = performance.now();
            const dt = Math.max(1, now - dragging.t);
            const cap = (n: number) =>
              Math.max(-FLIP_MAX_VELOCITY, Math.min(FLIP_MAX_VELOCITY, n));
            vel.y = cap(((e.clientX - dragging.lx) * k * 16 * dragging.flipY) / dt);
            vel.x = vertical ? cap(((dragging.ly - e.clientY) * k * 16) / dt) : 0;
            dragging.lx = e.clientX;
            dragging.ly = e.clientY;
            dragging.t = now;
            thx = 0;
            thy = 0;
            wake();
            return;
          }
        }
        if (e.pointerType === "mouse" && !anim) {
          const r = el.getBoundingClientRect();
          lean(
            ((e.clientX - r.left) / (r.width || 1)) * 2 - 1,
            ((e.clientY - r.top) / (r.height || 1)) * 2 - 1,
          );
        }
      });

      const release = () => {
        if (dragging && performance.now() - dragging.t > FLIP_STILL_MS) vel.x = vel.y = 0;
        if (!dragging || !moved || reduced) vel.x = vel.y = 0;
        dragging = null;
        el.classList.remove("is-dragging");
        lean(rest, 0);
      };
      on("pointerup", release);
      on("pointercancel", release);
      on("pointerleave", () => {
        if (!dragging) release();
      });
      // Карточку крутили — это не клик (ссылка-родитель не откроется)
      on(
        "click",
        (e) => {
          if (!moved) return;
          moved = false;
          e.preventDefault();
          e.stopPropagation();
        },
        { capture: true },
      );
      on("dragstart", (e) => e.preventDefault());
    }

    let sweepTimer = 0;
    if (sweepOnMount !== false && !reduced) {
      sweepTimer = window.setTimeout(() => sweep(), sweepOnMount);
    }

    return () => {
      window.clearTimeout(sweepTimer);
      stopAnim();
      if (raf) cancelAnimationFrame(raf);
      cleanups.forEach((fn) => fn());
      apiRef.current = null;
    };
  }, [mode, rest, sweepOnMount, sweepDurationMs]);

  const imgLoading = priority ? "eager" : "lazy";
  const hasB = Boolean(frameB && frameB !== frameA);
  const hasM = Boolean(hasB && frameM && frameM !== frameA && frameM !== frameB);
  tripleRef.current = hasM;
  const depthOn = Boolean(depthMap) && !hasB;
  depthRef.current = depthOn;
  stereoRef.current = !hasB;

  return (
    <div
      ref={rootRef}
      className={`ic-flip ${className}`.trim()}
      data-mode={mode}
      data-stereo={!hasB ? "" : undefined}
      data-depth={depthOn ? "" : undefined}
      data-cart-fly-source={cartFlySource ? "" : undefined}
      style={{
        ...(shownSide === "back" && backAspectRatio
          ? { aspectRatio: backAspectRatio }
          : aspectRatio
            ? { aspectRatio }
            : null),
        ...style,
      }}
    >
      <div ref={tiltRef} className="ic-flip__tilt">
        <div className="ic-flip__face ic-flip__face--front">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className={`ic-flip__img ic-flip__img--a is-${fit}`}
            src={frameA}
            alt={alt}
            style={frameAStyle}
            loading={imgLoading}
            fetchPriority={priority ? "high" : undefined}
            decoding="async"
            draggable={false}
          />
          {depthOn ? <DepthFace src={frameA} depthSrc={depthMap!} /> : null}
          {!hasB ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              className={`ic-flip__img ic-flip__img--stereo is-${fit}`}
              src={frameA}
              alt=""
              style={frameAStyle}
              loading={imgLoading}
              decoding="async"
              draggable={false}
              aria-hidden
            />
          ) : null}
          {hasM ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              className={`ic-flip__img ic-flip__img--m is-${fit}`}
              src={frameM!}
              alt=""
              style={frameMStyle}
              loading={imgLoading}
              decoding="async"
              draggable={false}
              aria-hidden
            />
          ) : null}
          {hasB ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              className={`ic-flip__img ic-flip__img--b is-${fit}`}
              src={frameB!}
              alt=""
              style={frameBStyle}
              loading={imgLoading}
              decoding="async"
              draggable={false}
              aria-hidden
            />
          ) : null}
          <span className="ic-flip__lines" aria-hidden />
          <span className="ic-flip__holo" aria-hidden />
          <span className="ic-flip__sheen" aria-hidden />
          {children}
        </div>
        <div className="ic-flip__face ic-flip__face--back">
          {back ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              className={backFit === "contain" ? "ic-flip__img is-contain" : "ic-flip__img is-cover"}
              src={back}
              alt={backLabel ? `${backLabel} — обратная сторона` : "Обратная сторона карточки"}
              loading={imgLoading}
              decoding="async"
              draggable={false}
            />
          ) : (
            <span className="ic-flip__brand" aria-label="Обратная сторона карточки">
              <span className="ic-flip__brand-logo">
                Illu<span>Cards</span>
              </span>
              {backLabel ? <span className="ic-flip__brand-name">{backLabel}</span> : null}
            </span>
          )}
          <span className="ic-flip__holo" aria-hidden />
        </div>
      </div>
    </div>
  );
});
