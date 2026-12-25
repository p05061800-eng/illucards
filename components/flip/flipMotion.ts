/** Наклон в покое (доля от ±1): виден кадр A и немного объёма. */
export const FLIP_REST = -0.3;
/** Наклон крупной карточки (страница товара, полный экран): торец хорошо виден. */
export const FLIP_REST_LARGE = -1.7;
/** Протяжка на ширину карточки поворачивает её на этот угол. */
export const DEG_PER_WIDTH = 140;
/** Доля пути до цели за кадр. */
export const FLIP_EASE = 0.12;
/** Наклон за курсором и возврат в покой. */
export const FLIP_HOVER_EASE = 0.07;
/** Затухание инерции за кадр. */
export const FLIP_FRICTION = 0.92;
/** Сдвиг, после которого жест считается вращением, а не кликом. */
export const FLIP_DRAG_SLOP_PX = 6;
/** Палец замер дольше этого перед отпусканием — без инерции. */
export const FLIP_STILL_MS = 80;
/** Максимальная скорость инерции, °/кадр. */
export const FLIP_MAX_VELOCITY = 6;

export const rad = (deg: number) => (deg * Math.PI) / 180;

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Прозрачность кадра B: правее нормали — B, левее — A, переход около ±9°. */
export function varioMix(angleYDeg: number): number {
  return smoothstep(-0.15, 0.15, Math.sin(rad(angleYDeg)));
}

/** Поворот лица к зрителю: 0° — анфас, знак как у rotateY. */
export function frontYaw(angleYDeg: number): number {
  const wrapped = ((angleYDeg % 360) + 360) % 360;
  return wrapped > 180 ? wrapped - 360 : wrapped;
}

/**
 * Кадры варио по наклону.
 * Два кадра: A всегда под B. Три кадра: лицо → середина → оборот,
 * в покое видно лицо, к правому краю — оборот.
 */
export function varioLayers(
  angleYDeg: number,
  triple: boolean,
): { a: number; m: number; b: number } {
  if (!triple) return { a: 1, m: 0, b: varioMix(angleYDeg) };
  const yaw = frontYaw(angleYDeg);
  /* Тот же ход, что у курсора по карточке: слева лицо, по центру середина, справа оборот. */
  const start = -12;
  const end = 12;
  const t = Math.min(1, Math.max(0, (yaw - start) / (end - start)));
  let a = Math.max(0, Math.min(1, 1 - 2 * t));
  let m = Math.max(0, 1 - 2 * Math.abs(t - 0.5));
  let b = Math.max(0, Math.min(1, 2 * t - 1));
  const sum = a + m + b || 1;
  a /= sum;
  m /= sum;
  b /= sum;
  return { a, m, b };
}

export function facingFront(angleXDeg: number, angleYDeg: number): boolean {
  return Math.cos(rad(angleXDeg)) * Math.cos(rad(angleYDeg)) >= 0;
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}
