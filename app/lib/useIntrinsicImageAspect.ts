"use client";

import { useEffect, useState } from "react";
import {
  DEFAULT_CARD_ASPECT_RATIO_CSS,
  aspectRatioCssFromDimensions,
  bucketCardArtFrameAspectCssFromDimensions,
} from "@/app/lib/cardAspectRatio";

export { aspectRatioCssFromDimensions } from "@/app/lib/cardAspectRatio";

/**
 * Рамка витрины по ориентации загруженного лица (16/6 или 2:3; TMNT задаётся в `resolveCardArtBoxAspectCss`).
 * Пока грузится — `DEFAULT_CARD_ASPECT_RATIO_CSS`.
 * Если `src` пустой — не грузим (используйте `resolveCardArtBoxAspectCss` с размерами из API).
 */
export function useIntrinsicImageAspect(src: string | null | undefined): {
  aspectRatioCss: string;
} {
  const [ar, setAr] = useState<string>(DEFAULT_CARD_ASPECT_RATIO_CSS);

  useEffect(() => {
    const s = src?.trim();
    if (!s) {
      setAr(DEFAULT_CARD_ASPECT_RATIO_CSS);
      return;
    }
    const img = new Image();
    let cancelled = false;
    img.onload = () => {
      if (cancelled) return;
      setAr(
        bucketCardArtFrameAspectCssFromDimensions(
          img.naturalWidth,
          img.naturalHeight,
        ),
      );
    };
    img.onerror = () => {
      if (cancelled) return;
      setAr(DEFAULT_CARD_ASPECT_RATIO_CSS);
    };
    img.src = s;
    return () => {
      cancelled = true;
      img.onload = null;
      img.onerror = null;
    };
  }, [src]);

  return { aspectRatioCss: ar };
}

/** Пропорции файла как есть, без округления к рамке 2:3. Пока картинка не загрузилась — `null`. */
export function useRawImageAspect(src: string | null | undefined): string | null {
  const [ar, setAr] = useState<string | null>(null);

  useEffect(() => {
    const s = src?.trim();
    if (!s) {
      setAr(null);
      return;
    }
    const img = new Image();
    let cancelled = false;
    img.onload = () => {
      if (cancelled) return;
      setAr(aspectRatioCssFromDimensions(img.naturalWidth, img.naturalHeight));
    };
    img.onerror = () => {
      if (cancelled) return;
      setAr(null);
    };
    img.src = s;
    return () => {
      cancelled = true;
      img.onload = null;
      img.onerror = null;
    };
  }, [src]);

  return ar;
}
