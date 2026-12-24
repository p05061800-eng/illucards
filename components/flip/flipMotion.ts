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

export function facingFront(angleXDeg: number, angleYDeg: number): boolean {
  return Math.cos(rad(angleXDeg)) * Math.cos(rad(angleYDeg)) >= 0;
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}
