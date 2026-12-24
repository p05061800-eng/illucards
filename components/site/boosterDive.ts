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

/** `navigate` вызывается, когда экран уже закрыт. false — эффект не нужен, переходите обычным способом. */
export function diveIntoBooster(
  pack: HTMLElement,
  { accent, href, navigate }: { accent: string; href: string; navigate: () => void },
): boolean {
  if (active) return true;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  active = true;
  void run(pack, accent, href, navigate).finally(() => {
    active = false;
  });
  return true;
}

async function run(pack: HTMLElement, accent: string, href: string, navigate: () => void) {
  const r = pack.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  const root = document.createElement("div");
  root.className = "hs-dive";
  root.setAttribute("aria-hidden", "true");
  root.style.setProperty("--dive", accent);
  const shade = layer("hs-dive__shade");
  const stage = layer("hs-dive__stage");
  Object.assign(stage.style, {
    left: `${r.left}px`,
    top: `${r.top}px`,
    width: `${r.width}px`,
    height: `${r.height}px`,
  });
  const clone = pack.cloneNode(true) as HTMLElement;
  const mouth = layer("hs-dive__mouth");
  clone.prepend(mouth);
  stage.append(clone);
  root.append(shade, stage);
  document.body.append(root);
  pack.style.visibility = "hidden";

  const body = clone.querySelector<HTMLElement>(".hs-pack__body")!;
  const top = clone.querySelector<HTMLElement>(".hs-pack__top")!;

  // Горловина пачки приходит в точку, куда затем летит камера
  const cx = vw / 2;
  const cy = vh * 0.36;
  const dx = cx - (r.left + r.width / 2);
  const dy = cy - (r.top + r.height * TEAR);
  const zoom = Math.max(1, Math.min(vw * 0.62, vh * 0.4, 340) / r.width);
  const near = `translate(${dx}px, ${dy}px) scale(${zoom})`;
  const inside = `translate(${dx}px, ${dy}px) scale(${zoom * DIVE_ZOOM})`;
  const fill = "forwards" as const;

  try {
    shade.animate({ opacity: [0, 1] }, { duration: LIFT_MS, easing: "ease-out", fill });
    stage.animate(
      { transform: ["none", near] },
      { duration: LIFT_MS, easing: "cubic-bezier(0.3, 0.7, 0.2, 1)", fill },
    );
    top.animate(
      [
        { transform: "none", opacity: 1 },
        { transform: "translate(0, -4%) rotate(-7deg)", opacity: 1, offset: 0.4 },
        { transform: "translate(-22%, -260%) rotate(-38deg)", opacity: 0 },
      ],
      { duration: LIFT_MS, delay: 160, easing: "ease-in", fill },
    );
    mouth.animate(
      [
        { transform: "scale(0.9, 0)", opacity: 0 },
        { transform: "scale(1)", opacity: 1 },
      ],
      { duration: 340, delay: 380, easing: "ease-out", fill: "both" },
    );
    await body.animate(
      {
        transform: [
          "perspective(700px) rotateX(0deg)",
          "perspective(700px) rotateX(-24deg)",
        ],
      },
      { duration: 420, delay: 360, easing: "ease-in-out", fill },
    ).finished;

    // Горловина растёт до размеров экрана, передняя стенка уходит вниз под камеру
    const reach = 2.3 * Math.hypot(cx, vh - cy);
    const scale = zoom * DIVE_ZOOM;
    const sx = reach / (mouth.offsetWidth * scale);
    const sy = reach / (mouth.offsetHeight * scale);
    // Стенка держится за нижний край горловины, чтобы та не отрывалась от пачки
    const drop = 0.92 * (mouth.offsetHeight / 2) * (sy - 1);
    const dive = { duration: DIVE_MS, easing: "cubic-bezier(0.6, 0, 0.75, 0.6)", fill };
    stage.animate({ transform: [near, inside] }, dive);
    mouth.animate({ transform: ["scale(1)", `scale(${sx}, ${sy})`] }, dive);
    await body.animate(
      {
        transform: [
          "translateY(0px) perspective(700px) rotateX(-24deg)",
          `translateY(${drop}px) perspective(700px) rotateX(-50deg)`,
        ],
      },
      dive,
    ).finished;

    navigate();
    await waitForPath(href);
    await root.animate(
      { opacity: [1, 0], transform: ["none", "scale(1.25)"] },
      { duration: REVEAL_MS, easing: "ease-out", fill },
    ).finished;
  } finally {
    root.remove();
    pack.style.visibility = "";
  }
}
