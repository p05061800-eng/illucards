"use client";

import {
  Copy,
  Flame,
  Gem,
  Layers2,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import type { StoredCard } from "../api/cards/route";
import {
  bilingualIncludes,
  bilingualTitleEquals,
} from "../lib/bilingualSearch";
import type { CategoryTile } from "../lib/categoriesJson";
import { useCatalogFilter } from "../context/CatalogFilterContext";
import {
  filterCollectionCards,
  sortCardsByPrice,
  sortSectionCardsForDefaultCatalog,
  type TypeFilterState,
} from "../lib/collectionFilter";
import {
  catalogCardAnchorId,
  clearCatalogReturnCardId,
  parseCatalogCardIdFromHash,
  peekCatalogReturnCardId,
  rememberCatalogReturnCardId,
  saveCurrentScrollPosition,
} from "../lib/catalogScrollRestore";
import { categoryFocusToStyle } from "../lib/imageFocus";
import {
  buildCatalogCollectionSections,
  cardBelongsToCatalogSection,
  catalogSectionDomId,
  catalogSectionIdForCard,
  resolveTmntCollections,
  TMNT_PARENT_CATEGORY,
  tmntParentBannerDomId,
  type CatalogCollectionSection,
} from "../lib/tmntCollections";
import { stashProductCard } from "../lib/productCardPreview";
import { BuyWholeCollectionButton } from "./BuyWholeCollectionButton";
import { CardPreview } from "./CardPreview";

type Props = {
  cards: StoredCard[];
  categories: CategoryTile[];
  /** Компактный каталог под главную «в один экран». */
  viewportCompact?: boolean;
  /** Одна коллекция на своей странице: баннер сверху, карточки снизу. */
  lockedCategory?: string;
  /** Страница коллекции: по 30 карточек. */
  catalogPage?: number;
};

const COLLECTION_PAGE_SIZE = 30;

function collectionPageHref(pathname: string, page: number): string {
  return page <= 1 ? pathname : `${pathname}?page=${page}`;
}

function CollectionPager({
  page,
  pageCount,
  total,
  pathname,
}: {
  page: number;
  pageCount: number;
  total: number;
  pathname: string;
}) {
  if (pageCount <= 1) return null;
  const from = (page - 1) * COLLECTION_PAGE_SIZE + 1;
  const to = Math.min(page * COLLECTION_PAGE_SIZE, total);
  return (
    <nav className="hs-pager" aria-label="Страницы коллекции">
      {page > 1 ? (
        <Link href={collectionPageHref(pathname, page - 1)} className="hs-pager__btn">
          Назад
        </Link>
      ) : (
        <span className="hs-pager__btn is-disabled">Назад</span>
      )}
      <div className="hs-pager__pages">
        {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) =>
          n === page ? (
            <span key={n} className="hs-pager__page is-current" aria-current="page">
              {n}
            </span>
          ) : (
            <Link key={n} href={collectionPageHref(pathname, n)} className="hs-pager__page">
              {n}
            </Link>
          ),
        )}
      </div>
      {page < pageCount ? (
        <Link href={collectionPageHref(pathname, page + 1)} className="hs-pager__btn">
          Вперёд
        </Link>
      ) : (
        <span className="hs-pager__btn is-disabled">Вперёд</span>
      )}
      <p className="hs-pager__meta">
        {from}–{to} из {total}
      </p>
    </nav>
  );
}

const filterLabelClass =
  "mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.18em] text-violet-300/75";

/**
 * Число карточек в свёрнутой строке «Смотреть ещё» — по фактической ширине списка
 * (ResizeObserver), в духе плавной сетки `.collection-card-grid`, без скачков по innerWidth.
 */
function useCollectionPreviewColumns(
  widthRef: RefObject<HTMLDivElement | null>,
  viewportCompact: boolean
): number {
  const [cols, setCols] = useState(3);

  useLayoutEffect(() => {
    const el = widthRef.current;
    if (!el || typeof window === "undefined") return;

    const compute = () => {
      const w = el.getBoundingClientRect().width;
      const gapPx = 14;
      const compactLg =
        viewportCompact && window.matchMedia("(min-width: 1024px)").matches;
      if (compactLg) {
        setCols((c) => (c !== 3 ? 3 : c));
        return;
      }
      const desktopFive =
        !viewportCompact && window.matchMedia("(min-width: 1280px)").matches;
      if (desktopFive) {
        setCols((c) => (c !== 5 ? 5 : c));
        return;
      }
      /** Совпадает с `.collection-card-grid`: на телефоне три колонки. */
      if (window.matchMedia("(max-width: 639px)").matches) {
        setCols((c) => (c !== 3 ? 3 : c));
        return;
      }
      const minCell = viewportCompact ? 128 : 156;
      const approx = Math.max(
        2,
        Math.min(6, Math.floor((w + gapPx) / (minCell + gapPx)))
      );
      setCols((c) => (c !== approx ? approx : c));
    };

    compute();
    const ro = new ResizeObserver(() => {
      requestAnimationFrame(compute);
    });
    ro.observe(el);

    const mqWide = window.matchMedia("(min-width: 1280px)");
    const mqCompactLg = window.matchMedia("(min-width: 1024px)");
    const mqPhone = window.matchMedia("(max-width: 639px)");
    const onMq = () => compute();
    mqWide.addEventListener("change", onMq);
    mqCompactLg.addEventListener("change", onMq);
    mqPhone.addEventListener("change", onMq);

    return () => {
      ro.disconnect();
      mqWide.removeEventListener("change", onMq);
      mqCompactLg.removeEventListener("change", onMq);
      mqPhone.removeEventListener("change", onMq);
    };
  }, [widthRef, viewportCompact]);

  return cols;
}

/** TMNT-подколлекции: заголовок капсом без баннера категории. */
function CollectionTextHeading({
  heading,
  sectionId,
  compact,
  afterParentBanner,
}: {
  heading: string;
  sectionId: string;
  compact?: boolean;
  afterParentBanner?: boolean;
}) {
  return (
    <header
      className={
        compact
          ? afterParentBanner
            ? "pb-1 pt-3"
            : "pb-1 pt-1"
          : afterParentBanner
            ? "pb-2 pt-5 sm:pt-6"
            : "pb-2 pt-2 sm:pt-4"
      }
    >
      <h2
        id={`${sectionId}-heading`}
        className={`mx-auto max-w-4xl text-balance text-center font-bold uppercase tracking-[0.14em] text-transparent bg-gradient-to-b from-white via-violet-50 to-violet-200/90 bg-clip-text drop-shadow-[0_0_28px_rgba(232,121,249,0.35)] ${
          compact
            ? "text-sm sm:text-base"
            : "text-lg sm:text-xl md:text-[1.65rem] md:tracking-[0.16em]"
        }`}
      >
        {heading}
      </h2>
      <div
        className={`mx-auto bg-gradient-to-r from-transparent via-violet-400/50 to-transparent ${
          compact ? "mt-2 h-px max-w-[9rem]" : "mt-3 h-px max-w-[14rem] sm:mt-4"
        }`}
        aria-hidden
      />
    </header>
  );
}

/** Баннер строки категории: только картинка, без рамки и нижней плашки. */
function CategoryRowBanner({
  banner,
}: {
  banner: CategoryTile;
}) {
  const src = (banner.image?.trim() || banner.plateImage?.trim() || "").trim();
  if (!src) return null;
  return (
    <div className="category-row-banner-card relative w-full">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        className="pointer-events-none"
        style={categoryFocusToStyle(banner.imageFocus)}
        draggable={false}
      />
    </div>
  );
}

export function HomeCollection({
  cards,
  categories,
  viewportCompact = false,
  lockedCategory,
  catalogPage = 1,
}: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const collectionMeasureRef = useRef<HTMLDivElement>(null);
  const previewCols = useCollectionPreviewColumns(
    collectionMeasureRef,
    viewportCompact
  );
  const [expandedCategoryRows, setExpandedCategoryRows] = useState<
    Record<string, boolean>
  >({});

  const setCategoryExpanded = useCallback((name: string, value: boolean) => {
    setExpandedCategoryRows((prev) => ({ ...prev, [name]: value }));
  }, []);

  const {
    search,
    setSearch,
    categoryFilter,
    typeFilter,
    toggleType,
    priceSort,
    setPriceSort,
    filtersOpen,
    setFiltersOpen,
    collapseMobileFilters,
    resetFilters,
  } = useCatalogFilter();

  useEffect(() => {
    if (!filtersOpen) return;
    const id = requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
    return () => cancelAnimationFrame(id);
  }, [filtersOpen]);

  useEffect(() => {
    if (!filtersOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFiltersOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [filtersOpen, setFiltersOpen]);

  useEffect(() => {
    const onSubmit = () => {
      const q = search.trim();
      if (q.length < 2) {
        document
          .getElementById("collection")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      const exact = cards.find((c) => bilingualTitleEquals(c.title, q));
      if (exact) {
        setSearch("");
        collapseMobileFilters();
        stashProductCard(exact);
        rememberCatalogReturnCardId(exact.id);
        saveCurrentScrollPosition();
        router.push(`/card/${exact.id}`);
        return;
      }
      const byTitle = cards.filter((c) => bilingualIncludes(c.title, q));
      if (byTitle.length === 1) {
        setSearch("");
        collapseMobileFilters();
        stashProductCard(byTitle[0]);
        rememberCatalogReturnCardId(byTitle[0].id);
        saveCurrentScrollPosition();
        router.push(`/card/${byTitle[0].id}`);
        return;
      }
      document
        .getElementById("collection")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    window.addEventListener("illucards:catalog-search-submit", onSubmit);
    return () => window.removeEventListener("illucards:catalog-search-submit", onSubmit);
  }, [search, cards, router, setSearch, collapseMobileFilters]);

  useEffect(() => {
    let pending = false;
    try {
      pending = sessionStorage.getItem("illucards_pending_catalog_search_submit") === "1";
      if (pending) sessionStorage.removeItem("illucards_pending_catalog_search_submit");
    } catch {
      pending = false;
    }
    if (!pending) return;
    const id = window.setTimeout(() => {
      window.dispatchEvent(new Event("illucards:catalog-search-submit"));
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  const apiOrder = categories
    .map((c) => ({ ...c, name: c.name.trim() }))
    .filter((c) => c.name.length > 0);

  const namesWithCards = new Set(
    cards.map((c) => c.category?.trim()).filter(Boolean) as string[]
  );

  const orphanNames = [...namesWithCards]
    .filter((n) => !apiOrder.some((c) => c.name === n))
    .sort((a, b) => a.localeCompare(b, "ru"));

  const lockedName = lockedCategory?.trim() ?? "";

  /* На странице коллекции панели поиска нет — общий поиск/фильтры каталога не должны прятать карточки. */
  const filteredRaw = useMemo(
    () =>
      lockedName
        ? cards
        : filterCollectionCards(cards, {
            search,
            category: categoryFilter,
            typeFilter,
          }),
    [cards, search, categoryFilter, typeFilter, lockedName]
  );

  const filteredSorted = useMemo(
    () => (lockedName ? filteredRaw : sortCardsByPrice(filteredRaw, priceSort)),
    [filteredRaw, priceSort, lockedName]
  );

  const sections: CatalogCollectionSection[] = useMemo(() => {
    const tmntCollections = resolveTmntCollections(apiOrder);
    const base = buildCatalogCollectionSections(
      apiOrder,
      orphanNames,
      tmntCollections,
    );
    const filter = lockedName || categoryFilter.trim();
    if (!filter) return base;
    if (filter === TMNT_PARENT_CATEGORY) {
      return base.filter((s) => s.parentCategory === TMNT_PARENT_CATEGORY);
    }
    return base.filter((s) => s.parentCategory === filter);
  }, [apiOrder, orphanNames, categoryFilter, lockedName]);

  /** Одна плашка TMNT перед первой видимой подколлекцией. */
  const catalogRows = useMemo(() => {
    let tmntBannerPlaced = false;
    return sections.map((section) => {
      const isTmntSub =
        section.parentCategory === TMNT_PARENT_CATEGORY &&
        section.titleMode === "text";
      const showTmntParentBanner = isTmntSub && !tmntBannerPlaced;
      if (showTmntParentBanner) tmntBannerPlaced = true;
      return { section, showTmntParentBanner };
    });
  }, [sections]);

  const hasActiveFilters =
    !lockedName &&
    (search.trim() !== "" ||
      categoryFilter.trim() !== "" ||
      typeFilter.adult ||
      typeFilter.limited ||
      typeFilter.common ||
      typeFilter.replica ||
      typeFilter.hotPrice ||
      typeFilter.novelties ||
      priceSort !== "default");

  /** На странице одной коллекции карточки идут страницами по 30. */
  const useCategoryRowPreview = !lockedName && !hasActiveFilters;

  const lockedOrderedCards = useMemo(() => {
    if (!lockedName) return [];
    const ordered: StoredCard[] = [];
    for (const { section } of catalogRows) {
      const rawSection = filteredSorted.filter((c) =>
        cardBelongsToCatalogSection(c, section),
      );
      ordered.push(...sortSectionCardsForDefaultCatalog(rawSection, cards));
    }
    return ordered;
  }, [lockedName, catalogRows, filteredSorted, cards]);

  const pageCount = lockedName
    ? Math.max(1, Math.ceil(lockedOrderedCards.length / COLLECTION_PAGE_SIZE))
    : 1;
  const page = Math.min(Math.max(1, catalogPage), pageCount);
  const pageCardIds = useMemo(() => {
    if (!lockedName) return null;
    const start = (page - 1) * COLLECTION_PAGE_SIZE;
    return new Set(
      lockedOrderedCards.slice(start, start + COLLECTION_PAGE_SIZE).map((c) => c.id),
    );
  }, [lockedName, lockedOrderedCards, page]);

  const pendingCatalogScrollIdRef = useRef<string | null>(null);

  useLayoutEffect(() => {
    if (
      (pathname !== "/" && !pathname.startsWith("/collection/")) ||
      typeof window === "undefined"
    )
      return;

    const fromHash = parseCatalogCardIdFromHash(window.location.hash);
    const fromStorage = peekCatalogReturnCardId();
    const targetId =
      pendingCatalogScrollIdRef.current ?? fromHash ?? fromStorage;
    if (!targetId) return;

    const stripCatalogHash = () => {
      if (parseCatalogCardIdFromHash(window.location.hash)) {
        window.history.replaceState(
          null,
          "",
          `${pathname}${window.location.search}`,
        );
      }
    };

    const scrollToAnchor = (id: string) => {
      const el = document.getElementById(catalogCardAnchorId(id));
      if (!el) return false;
      el.scrollIntoView({ block: "center", behavior: "auto" });
      clearCatalogReturnCardId();
      pendingCatalogScrollIdRef.current = null;
      stripCatalogHash();
      return true;
    };

    if (scrollToAnchor(targetId)) return;

    const meta = cards.find((c) => c.id === targetId);
    if (!meta) {
      clearCatalogReturnCardId();
      stripCatalogHash();
      pendingCatalogScrollIdRef.current = null;
      return;
    }

    if (lockedName && pageCardIds && !pageCardIds.has(targetId)) {
      const idx = lockedOrderedCards.findIndex((c) => c.id === targetId);
      if (idx >= 0) {
        const needed = Math.floor(idx / COLLECTION_PAGE_SIZE) + 1;
        if (needed !== page) {
          pendingCatalogScrollIdRef.current = targetId;
          const params = new URLSearchParams(window.location.search);
          if (needed <= 1) params.delete("page");
          else params.set("page", String(needed));
          const query = params.toString();
          router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
          return;
        }
      }
    }

    if (!filteredSorted.some((c) => c.id === targetId)) {
      clearCatalogReturnCardId();
      stripCatalogHash();
      pendingCatalogScrollIdRef.current = null;
      const sec = catalogSectionIdForCard(meta);
      document.getElementById(sec)?.scrollIntoView({
        block: "start",
        behavior: "auto",
      });
      return;
    }

    const metaSection = sections.find((s) =>
      cardBelongsToCatalogSection(meta, s),
    );
    const sectionKey =
      metaSection?.sectionKey ?? meta.category?.trim() ?? "";
    const rawSection = filteredSorted.filter((c) =>
      metaSection
        ? cardBelongsToCatalogSection(c, metaSection)
        : (c.category?.trim() ?? "") === (meta.category?.trim() ?? ""),
    );
    const sectionCards =
      priceSort === "default"
        ? sortSectionCardsForDefaultCatalog(rawSection, cards)
        : rawSection;
    const idx = sectionCards.findIndex((c) => c.id === targetId);
    const canCollapseRow =
      useCategoryRowPreview && sectionCards.length > previewCols;
    const expanded = expandedCategoryRows[sectionKey] ?? false;
    if (canCollapseRow && !expanded && idx >= previewCols) {
      pendingCatalogScrollIdRef.current = targetId;
      setCategoryExpanded(sectionKey, true);
      return;
    }

    pendingCatalogScrollIdRef.current = targetId;
    queueMicrotask(() => {
      if (scrollToAnchor(targetId)) return;
      requestAnimationFrame(() => {
        if (scrollToAnchor(targetId)) return;
        pendingCatalogScrollIdRef.current = null;
        clearCatalogReturnCardId();
        stripCatalogHash();
      });
    });
  }, [
    pathname,
    cards,
    filteredSorted,
    priceSort,
    useCategoryRowPreview,
    previewCols,
    expandedCategoryRows,
    setCategoryExpanded,
    sections,
    lockedName,
    pageCardIds,
    lockedOrderedCards,
    page,
    router,
  ]);

  useEffect(() => {
    if (pathname !== "/" && !pathname.startsWith("/collection/")) {
      pendingCatalogScrollIdRef.current = null;
    }
  }, [pathname]);

  if (sections.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-zinc-500">
        В каталоге пока нет карточек.
      </p>
    );
  }

  const typeChips: {
    key: keyof TypeFilterState;
    label: string;
    Icon: typeof Sparkles;
  }[] = [
    { key: "adult", label: "18+", Icon: ShieldAlert },
    { key: "limited", label: "Лимитированные", Icon: Gem },
    { key: "common", label: "Обычные", Icon: Layers2 },
    { key: "replica", label: "Реплики", Icon: Copy },
    { key: "hotPrice", label: "Горячая цена", Icon: Flame },
    { key: "novelties", label: "Новинки", Icon: Sparkles },
  ];

  const outerStack =
    viewportCompact || lockedName
      ? "space-y-3 sm:space-y-4"
      : "space-y-10 sm:space-y-12";
  const sectionStack = viewportCompact
    ? "space-y-5 sm:space-y-6"
    : "space-y-16 sm:space-y-20";

  return (
    <div className={outerStack}>
      {lockedName ? null : (
      <div className="relative overflow-visible rounded-2xl border border-white/[0.09] bg-gradient-to-br from-violet-950/40 via-zinc-950/90 to-fuchsia-950/25 p-[1px] shadow-[0_0_48px_-8px_rgba(217,70,239,0.4)]">
        <div
          className={`relative overflow-visible rounded-[15px] bg-zinc-950/90 backdrop-blur-md ${
            viewportCompact
              ? filtersOpen
                ? "px-2.5 py-2 sm:px-3 sm:py-2.5"
                : "p-2 sm:p-2.5"
              : filtersOpen
                ? "px-3 py-3 sm:px-4 sm:py-3.5"
                : "p-2.5 sm:p-3"
          }`}
        >
          {filtersOpen ? (
            <>
              <div
                className="pointer-events-none absolute -right-16 -top-16 h-32 w-32 rounded-full bg-fuchsia-500/12 blur-3xl"
                aria-hidden
              />
              <div
                className="pointer-events-none absolute -bottom-12 -left-12 h-28 w-28 rounded-full bg-violet-600/15 blur-3xl"
                aria-hidden
              />
            </>
          ) : null}

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="group relative min-w-0 flex-1">
              <div
                className="pointer-events-none absolute -inset-px rounded-lg bg-gradient-to-r from-violet-500/0 via-fuchsia-500/0 to-violet-500/0 opacity-0 blur-[1px] transition-opacity duration-300 group-focus-within:from-violet-500/35 group-focus-within:via-fuchsia-400/25 group-focus-within:to-violet-500/35 group-focus-within:opacity-100"
                aria-hidden
              />
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-violet-400/80"
                aria-hidden
              />
              <input
                ref={searchInputRef}
                id="collection-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Поиск…"
                autoComplete="off"
                aria-label="Поиск по каталогу"
                className="relative w-full rounded-lg border border-white/10 bg-black/45 py-2 pl-9 pr-3 text-[13px] text-zinc-100 shadow-inner shadow-black/20 placeholder:text-zinc-600 focus:border-violet-400/45 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
              />
            </div>
            <button
              type="button"
              onClick={() => setFiltersOpen((o) => !o)}
              aria-pressed={filtersOpen}
              aria-label={
                filtersOpen
                  ? "Свернуть дополнительные фильтры"
                  : "Открыть фильтры"
              }
              title={filtersOpen ? "Свернуть" : "Фильтры"}
              className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border transition sm:h-11 sm:w-11 ${
                filtersOpen
                  ? "border-violet-400/50 bg-violet-500/15 text-violet-200"
                  : "border-white/10 bg-black/40 text-zinc-300 hover:border-violet-400/35 hover:bg-white/[0.06] hover:text-white"
              }`}
            >
              <SlidersHorizontal
                className="h-[18px] w-[18px]"
                aria-hidden
              />
              {hasActiveFilters ? (
                <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-fuchsia-500 shadow-[0_0_8px_rgba(217,70,239,0.8)]" />
              ) : null}
            </button>
          </div>

          {filtersOpen ? (
            <div className="relative mt-3 border-t border-white/[0.06] pt-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="min-w-0">
                  <span
                    id="collection-sort-label"
                    className={filterLabelClass}
                  >
                    Цена
                  </span>
                  <div
                    className="flex rounded-lg border border-white/10 bg-black/35 p-0.5 shadow-inner shadow-black/25"
                    role="group"
                    aria-labelledby="collection-sort-label"
                  >
                    {(
                      [
                        ["default", "каталог"] as const,
                        ["asc", "↑"] as const,
                        ["desc", "↓"] as const,
                      ] as const
                    ).map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setPriceSort(value)}
                        title={
                          value === "default"
                            ? "Как в каталоге"
                            : value === "asc"
                              ? "По возрастанию цены"
                              : "По убыванию цены"
                        }
                        className={`flex-1 rounded-md px-1 py-1.5 text-center text-[11px] font-medium transition-all ${
                          priceSort === value
                            ? "bg-gradient-to-b from-violet-500/35 to-fuchsia-600/25 text-white shadow-[0_0_16px_rgba(217,70,239,0.2)] ring-1 ring-white/12"
                            : "text-zinc-500 hover:bg-white/[0.04] hover:text-zinc-300"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-3">
                <p className={filterLabelClass}>Тип</p>
                <div className="flex flex-wrap gap-1.5">
                  {typeChips.map(({ key, label, Icon }) => {
                    const on = typeFilter[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => toggleType(key)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11px] font-medium transition-all active:scale-[0.98] ${
                          on
                            ? "border-violet-400/45 bg-gradient-to-r from-violet-600/35 via-fuchsia-600/25 to-violet-600/30 text-white shadow-[0_0_18px_rgba(217,70,239,0.2)]"
                            : "border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:border-white/15 hover:bg-white/[0.06] hover:text-zinc-200"
                        }`}
                      >
                        <Icon
                          className={`h-3 w-3 shrink-0 ${
                            on ? "text-fuchsia-200/95" : "text-zinc-500"
                          }`}
                          aria-hidden
                        />
                        {label}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-[10px] leading-snug text-zinc-600">
                  Несколько тегов — по любому из них. Без выбора — все типы.
                </p>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                {hasActiveFilters ? (
                  <>
                    <p className="text-xs text-zinc-400">
                      Найдено{" "}
                      <span className="bg-gradient-to-r from-violet-200 to-fuchsia-300 bg-clip-text text-base font-semibold tabular-nums text-transparent">
                        {filteredSorted.length}
                      </span>
                      <span className="text-zinc-600"> / </span>
                      <span className="tabular-nums text-zinc-500">
                        {cards.length}
                      </span>
                    </p>
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[11px] font-medium text-zinc-300 transition hover:border-violet-400/35 hover:bg-violet-500/10 hover:text-white"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden />
                      Сбросить
                    </button>
                  </>
                ) : (
                  <p className="text-xs text-zinc-500">
                    В каталоге{" "}
                    <span className="bg-gradient-to-r from-violet-200 to-fuchsia-300 bg-clip-text font-semibold tabular-nums text-transparent">
                      {cards.length}
                    </span>{" "}
                    {cards.length === 1 ? "карточка" : "карточек"}
                  </p>
                )}
              </div>
            </div>
          ) : null}
        </div>
      </div>
      )}

      {lockedName && lockedName !== TMNT_PARENT_CATEGORY ? (
        <BuyWholeCollectionButton
          collectionName={lockedName}
          cards={cards}
        />
      ) : null}

      {filteredSorted.length === 0 && hasActiveFilters ? (
        <p className="py-12 text-center text-sm text-zinc-500">
          Ничего не найдено — измените фильтры или поиск.
        </p>
      ) : (
        <div ref={collectionMeasureRef} className={sectionStack}>
          {catalogRows
            .map(({ section, showTmntParentBanner }) => {
              const rawSection = filteredSorted.filter((c) =>
                cardBelongsToCatalogSection(c, section),
              );
              const sectionCards =
                lockedName || priceSort === "default"
                  ? sortSectionCardsForDefaultCatalog(rawSection, cards)
                  : rawSection;
              return { section, sectionCards, showTmntParentBanner };
            })
            .filter(({ sectionCards }) => {
              if (pageCardIds) {
                return sectionCards.some((c) => pageCardIds.has(c.id));
              }
              return sectionCards.length > 0 || !hasActiveFilters;
            })
            .map(({ section, sectionCards, showTmntParentBanner }) => {
            const sectionId = catalogSectionDomId(section);
            const expanded = expandedCategoryRows[section.sectionKey] ?? false;
            const canCollapseRow =
              useCategoryRowPreview &&
              sectionCards.length > previewCols;
            const pageCards = pageCardIds
              ? sectionCards.filter((c) => pageCardIds.has(c.id))
              : sectionCards;
            const cardsToRender =
              canCollapseRow && !expanded
                ? pageCards.slice(0, previewCols)
                : pageCards;
            const restCount =
              canCollapseRow && !expanded
                ? sectionCards.length - previewCols
                : 0;

            return (
              <section
                key={section.sectionKey}
                id={sectionId}
                className="scroll-mt-24"
                aria-labelledby={`${sectionId}-heading`}
              >
                {showTmntParentBanner && !lockedName ? (
                  <div
                    id={tmntParentBannerDomId()}
                    className="relative z-0 -mx-6 w-[calc(100%+3rem)] max-w-none scroll-mt-24 sm:-mx-10 sm:w-[calc(100%+5rem)]"
                    role="presentation"
                  >
                    <CategoryRowBanner banner={section.banner} />
                  </div>
                ) : null}
                {section.titleMode === "text" ? (
                  <CollectionTextHeading
                    heading={section.heading}
                    sectionId={sectionId}
                    compact={viewportCompact}
                    afterParentBanner={showTmntParentBanner && !lockedName}
                  />
                ) : section.titleMode === "banner" && lockedName ? (
                  /* Страница коллекции: баннер уже в фоне, название — в шапке страницы */
                  <h2 id={`${sectionId}-heading`} className="sr-only">
                    {section.heading}
                  </h2>
                ) : section.titleMode === "banner" ? (
                  <>
                    <div
                      className="relative z-0 -mx-6 w-[calc(100%+3rem)] max-w-none sm:-mx-10 sm:w-[calc(100%+5rem)]"
                      role="presentation"
                    >
                      <CategoryRowBanner banner={section.banner} />
                    </div>
                    <CollectionTextHeading
                      heading={section.heading}
                      sectionId={sectionId}
                      compact={viewportCompact}
                      afterParentBanner
                    />
                  </>
                ) : null}

                {lockedName && section.tmntCollectionId ? (
                  <div className="mt-4 sm:mt-5">
                    <BuyWholeCollectionButton
                      collectionName={section.heading}
                      cards={cards.filter((c) =>
                        cardBelongsToCatalogSection(c, section),
                      )}
                    />
                  </div>
                ) : null}

                {pageCards.length > 0 ? (
                  <>
                    <div
                      className={`collection-card-grid min-w-0 ${
                        viewportCompact
                          ? "collection-card-grid--viewport-compact mt-2"
                          : lockedName
                            ? "collection-card-grid--gallery mt-5"
                          : section.titleMode === "text"
                            ? "mt-6 sm:mt-8"
                            : "mt-8"
                      }`}
                    >
                      {cardsToRender.map((card) => (
                        <div
                          key={card.id}
                          id={catalogCardAnchorId(card.id)}
                          className="scroll-mt-24 flex h-full min-h-0 min-w-0"
                        >
                          <CardPreview
                            card={card}
                            hideUltraLayer
                            hideRating={Boolean(lockedName)}
                          />
                        </div>
                      ))}
                    </div>
                    {canCollapseRow ? (
                      <div className="mt-6 flex w-full justify-center">
                        {expanded ? (
                          <button
                            type="button"
                            onClick={() =>
                              setCategoryExpanded(section.sectionKey, false)
                            }
                            className="rounded-xl border border-white/12 bg-white/[0.04] px-6 py-2 text-sm font-medium text-zinc-200 transition hover:border-violet-400/40 hover:bg-violet-500/10 hover:text-white"
                          >
                            Свернуть
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setCategoryExpanded(section.sectionKey, true)
                            }
                            className="rounded-xl border border-violet-500/35 bg-violet-950/35 px-6 py-2 text-sm font-semibold text-violet-100 shadow-[0_0_24px_rgba(217,70,239,0.15)] transition hover:border-violet-400/55 hover:bg-violet-900/45"
                          >
                            Смотреть ещё
                            {restCount > 0 ? (
                              <span className="ml-1.5 tabular-nums text-violet-200/90">
                                ({restCount})
                              </span>
                            ) : null}
                          </button>
                        )}
                      </div>
                    ) : null}
                  </>
                ) : (
                  <p className="site-text-muted mt-6 text-center text-sm">
                    В этом разделе пока нет карточек.
                  </p>
                )}
              </section>
            );
          })}
        </div>
      )}
      {lockedName ? (
        <CollectionPager
          page={page}
          pageCount={pageCount}
          total={lockedOrderedCards.length}
          pathname={pathname}
        />
      ) : null}
    </div>
  );
}
