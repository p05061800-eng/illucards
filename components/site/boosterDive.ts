/**
 * Вход в коллекцию через бустер: пачка выходит в центр, верх отрывается,
 * камера ныряет в открытую горловину, и за светом открывается страница коллекции.
 * Слой живёт в body, а не в React: плитка размонтируется при переходе, а слой должен его пережить.
 */

const LIFT_MS = 620;
const DIVE_MS = 720;
const REVEAL_MS = 480;
/** Если страница так и не открылась, экран не остаётся закрытым. */
const NAV_TIMEOUT_MS = 10_000;
/** Линия отрыва — `--pack-top` у `.hs-pack`. */
const TEAR = 0.1283;
const DIVE_ZOOM = 3.6;

let active = false;

/** Страница уже может показать залёт: до этого ранний клик по бустеру нельзя отпускать в обычный переход. */
export function markBoosterDiveReady() {
  (window as Window & { __illucardsBoosterDive?: boolean }).__illucardsBoosterDive = true;
}

function layer(className: string): HTMLSpanElement {
  const el = document.createElement("span");
  el.className = className;
  return el;
}

function waitForPath(href: string): Promise<void> {
  const target = new URL(href, window.location.href).pathname;
  const until = performance.now() + NAV_TIMEOUT_MS;
  return new Promise((resolve) => {
    const check = () => {
      if (window.location.pathname === target || performance.now() > until) resolve();
      else window.setTimeout(check, 50);
    };
    check();
  });
}

function canAnimate(el: Element): boolean {
  return typeof el.animate === "function";
}

/** Ждём конец анимации, но не дольше её длительности: на части телефонов `finished` не срабатывает. */
function play(
  el: Element,
  keyframes: Keyframe[],
  options: KeyframeAnimationOptions,
): Promise<void> {
  if (!canAnimate(el)) return Promise.resolve();
  let anim: Animation;
  try {
    anim = el.animate(keyframes, options);
  } catch {
    return Promise.resolve();
  }
  const ms = (Number(options.duration) || 0) + (Number(options.delay) || 0) + 120;
  return Promise.race([
    anim.finished.then(
      () => undefined,
      () => undefined,
    ),
    new Promise<void>((resolve) => window.setTimeout(resolve, ms)),
  ]);
}

function viewportSize(): { vw: number; vh: number } {
  const view = window.visualViewport;
  return {
    vw: Math.round(view?.width || window.innerWidth),
    vh: Math.round(view?.height || window.innerHeight),
  };
}

/** `navigate` вызывается, когда экран уже закрыт. false — эффект не нужен, переходите обычным способом. */
export function diveIntoBooster(
  pack: HTMLElement,
  { accent, href, navigate }: { accent: string; href: string; navigate: () => void },
): boolean {
  if (active) return true;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  if (!canAnimate(pack)) return false;
  active = true;
  void run(pack, accent, href, navigate).finally(() => {
    active = false;
  });
  return true;
}

async function run(pack: HTMLElement, accent: string, href: string, navigate: () => void) {
  let opened = false;
  const open = () => {
    if (opened) return;
    opened = true;
    navigate();
  };

  const root = document.createElement("div");
  root.className = "hs-dive";
  root.setAttribute("aria-hidden", "true");
  root.style.setProperty("--dive", accent);

  try {
    const r = pack.getBoundingClientRect();
    const { vw, vh } = viewportSize();
    if (r.width < 8 || r.height < 8) {
      open();
      await waitForPath(href);
      return;
    }

    const shade = layer("hs-dive__shade");
    const stage = layer("hs-dive__stage");
    Object.assign(stage.style, {
      left: `${r.left}px`,
      top: `${r.top}px`,
      width: `${r.width}px`,
      height: `${r.height}px`,
    });
    const sourceTop = pack.querySelector<HTMLElement>(".hs-pack__top");
    const topFrom = sourceTop ? getComputedStyle(sourceTop) : null;
    const topStart = {
      transform: topFrom && topFrom.transform !== "none" ? topFrom.transform : "none",
      opacity: topFrom ? Number(topFrom.opacity) : 1,
    };

    const clone = pack.cloneNode(true) as HTMLElement;
    const mouth = layer("hs-dive__mouth");
    clone.prepend(mouth);
    stage.append(clone);
    root.append(shade, stage);
    document.body.append(root);
    pack.style.visibility = "hidden";

    const body = clone.querySelector<HTMLElement>(".hs-pack__body");
    const top = clone.querySelector<HTMLElement>(".hs-pack__top");
    if (!body || !top) {
      open();
      await waitForPath(href);
      return;
    }
    top.style.transition = "none";
    top.style.transform = topStart.transform;
    top.style.opacity = String(topStart.opacity);

    // Горловина пачки приходит в точку, куда затем летит камера
    const cx = vw / 2;
    const cy = vh * 0.36;
    const dx = cx - (r.left + r.width / 2);
    const dy = cy - (r.top + r.height * TEAR);
    const zoom = Math.max(1, Math.min(vw * 0.62, vh * 0.4, 340) / r.width);
    const near = `translate(${dx}px, ${dy}px) scale(${zoom})`;
    const inside = `translate(${dx}px, ${dy}px) scale(${zoom * DIVE_ZOOM})`;
    const fill = "forwards" as const;

    void play(shade, [{ opacity: 0 }, { opacity: 1 }], { duration: LIFT_MS, easing: "ease-out", fill });
    void play(stage, [{ transform: "none" }, { transform: near }], {
      duration: LIFT_MS,
      easing: "cubic-bezier(0.3, 0.7, 0.2, 1)",
      fill,
    });
    void play(
      top,
      topStart.opacity < 0.2
        ? [
            { transform: topStart.transform, opacity: topStart.opacity },
            { transform: "translate(-22%, -260%) rotate(-38deg)", opacity: 0 },
          ]
        : [
            { transform: topStart.transform, opacity: topStart.opacity },
            { transform: "translate(0, -4%) rotate(-7deg)", opacity: 1, offset: 0.4 },
            { transform: "translate(-22%, -260%) rotate(-38deg)", opacity: 0 },
          ],
      { duration: LIFT_MS, delay: 160, easing: "ease-in", fill },
    );
    void play(
      mouth,
      [
        { transform: "scale(0.9, 0)", opacity: 0 },
        { transform: "scale(1)", opacity: 1 },
      ],
      { duration: 340, delay: 380, easing: "ease-out", fill: "both" },
    );
    await play(
      body,
      [
        { transform: "perspective(700px) rotateX(0deg)" },
        { transform: "perspective(700px) rotateX(-24deg)" },
      ],
      { duration: 420, delay: 360, easing: "ease-in-out", fill },
    );

    // Горловина растёт до размеров экрана, передняя стенка уходит вниз под камеру
    const mouthW = mouth.offsetWidth || r.width * 0.9;
    const mouthH = mouth.offsetHeight || r.height * 0.1;
    const reach = 2.3 * Math.hypot(cx, vh - cy);
    const scale = zoom * DIVE_ZOOM;
    const sx = reach / (mouthW * scale);
    const sy = reach / (mouthH * scale);
    // Стенка держится за нижний край горловины, чтобы та не отрывалась от пачки
    const drop = 0.92 * (mouthH / 2) * (sy - 1);
    const dive = { duration: DIVE_MS, easing: "cubic-bezier(0.6, 0, 0.75, 0.6)", fill };
    void play(stage, [{ transform: near }, { transform: inside }], dive);
    void play(mouth, [{ transform: "scale(1)" }, { transform: `scale(${sx}, ${sy})` }], dive);
    await play(
      body,
      [
        { transform: "translateY(0px) perspective(700px) rotateX(-24deg)" },
        { transform: `translateY(${drop}px) perspective(700px) rotateX(-50deg)` },
      ],
      dive,
    );

    open();
    await waitForPath(href);
    await play(
      root,
      [
        { opacity: 1, transform: "none" },
        { opacity: 0, transform: "scale(1.25)" },
      ],
      { duration: REVEAL_MS, easing: "ease-out", fill },
    );
  } catch {
    open();
    await waitForPath(href);
  } finally {
    root.remove();
    pack.style.visibility = "";
  }
}
