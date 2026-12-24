import { catalogPathname, isCardPath } from "./catalogHierarchyNav";

/** Откуда открыли карточку. `browsed` — после этого листали соседние, и history.back() вернёт на них. */
let origin: { path: string; browsed: boolean } | null = null;
let last: string | null = null;

/** Вызывается при каждой смене адреса. */
export function trackCardOrigin(path: string): void {
  const prev = last;
  last = path;
  if (!prev || !isCardPath(path) || catalogPathname(prev) === catalogPathname(path)) return;
  if (!isCardPath(prev)) origin = { path: prev, browsed: false };
  else if (origin) origin.browsed = true;
}

/** Назад со страницы карточки; если открыли по прямой ссылке — в `fallback`. */
export function leaveCard(
  router: { back: () => void; push: (href: string) => void },
  fallback: string,
): void {
  if (!origin) router.push(fallback);
  else if (origin.browsed) router.push(origin.path);
  else router.back();
}
