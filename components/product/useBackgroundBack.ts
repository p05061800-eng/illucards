"use client";

import { useRouter } from "next/navigation";
import { useEffect, type RefObject } from "react";
import { leaveCard } from "@/app/lib/cardOrigin";

/** Всё, что не считается фоном: клики сюда работают как обычно. */
const NOT_BACKGROUND =
  "a, button, input, select, textarea, label, .ic-panel, .ic-flip, .ic-flip-ctrl, .ic-pstage__dots, .ic-pstage__count, [data-adult-age-gate]";

const isBackground = (t: EventTarget | null) => t instanceof Element && !t.closest(NOT_BACKGROUND);

/** Клик по пустому фону страницы карточки возвращает назад. */
export function useBackgroundBack(ref: RefObject<HTMLElement | null>, fallback: string): void {
  const router = useRouter();
  useEffect(() => {
    const main = ref.current?.closest("main");
    if (!main) return;
    // Нажали на карточку или текст, а отпустили на фоне — это не клик по фону
    let pressed = false;
    const onDown = (e: PointerEvent) => {
      pressed = isBackground(e.target);
    };
    const onClick = (e: MouseEvent) => {
      if (!pressed || e.defaultPrevented || !isBackground(e.target)) return;
      pressed = false;
      leaveCard(router, fallback);
    };
    main.addEventListener("pointerdown", onDown);
    main.addEventListener("click", onClick);
    return () => {
      main.removeEventListener("pointerdown", onDown);
      main.removeEventListener("click", onClick);
    };
  }, [ref, router, fallback]);
}
