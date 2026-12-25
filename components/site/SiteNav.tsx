"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/app/context/AuthContext";
import { useCart } from "@/app/context/CartContext";
import { useCatalogFilter } from "@/app/context/CatalogFilterContext";
import { useCurrency } from "@/app/context/CurrencyContext";
import { useFavorites } from "@/app/context/FavoritesContext";
import { bilingualFieldsMatch, normalizeSearchText } from "@/app/lib/bilingualSearch";
import { isCatalogCategoryPlatesPath } from "@/app/lib/catalogCategoryPlatesNav";
import { formatCardPrice } from "@/app/lib/formatPrice";
import type { SiteSearchItem, SiteSocial } from "@/app/lib/loadSiteChrome";
import {
  BurgerIcon,
  CartIcon,
  CloseIcon,
  FilterIcon,
  HeartIcon,
  HomeIcon,
  MenuIcon,
  SearchIcon,
  SocialIcon,
  UserIcon,
} from "./icons";

type Props = {
  socials: SiteSocial[];
  search: SiteSearchItem[];
  customOrderHref: string | null;
};

const SEARCH_LIMIT = 8;
const PENDING_SEARCH_KEY = "illucards_pending_catalog_search_submit";

export function SiteNav({ socials, search, customOrderHref }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const { itemCount, hydrated: cartHydrated, cartOpen, openCart } = useCart();
  const { favorites, hydrated: favoritesHydrated } = useFavorites();
  const { hydrated: authHydrated, primaryTelegramUserId } = useAuth();
  const { currency, setCurrency } = useCurrency();
  const {
    setSearch,
    filtersOpen,
    setFiltersOpen,
    openFiltersAndScrollToCollection,
  } = useCatalogFilter();
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileSearch, setMobileSearch] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  const cartCount = cartHydrated ? itemCount : 0;
  const favCount = favoritesHydrated ? favorites.length : 0;
  const loggedIn = Boolean(authHydrated && primaryTelegramUserId != null);
  const catalogPath = isCatalogCategoryPlatesPath(pathname);
  const catalogIndex = pathname === "/shop" || pathname === "/collection";

  useEffect(() => {
    setMenuOpen(false);
    setSearchOpen(false);
    setMobileSearch(false);
  }, [pathname]);

  useEffect(() => {
    if (mobileSearch) searchRef.current?.querySelector("input")?.focus();
  }, [mobileSearch]);

  const results = useMemo(() => {
    const q = normalizeSearchText(query);
    if (q.length < 2) return [];
    return search
      .filter((item) => bilingualFieldsMatch([item.title, item.category], query))
      .slice(0, SEARCH_LIMIT);
  }, [query, search]);

  useEffect(() => {
    if (!searchOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!searchRef.current?.contains(e.target as Node)) setSearchOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [searchOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  /** Enter — полный поиск в каталоге (как раньше в старой шапке). */
  const submitSearch = useCallback(() => {
    setSearch(query);
    setSearchOpen(false);
    if (pathname === "/shop" || pathname === "/collection" || pathname.startsWith("/collection/")) {
      window.dispatchEvent(new Event("illucards:catalog-search-submit"));
      return;
    }
    try {
      sessionStorage.setItem(PENDING_SEARCH_KEY, "1");
    } catch {
      /* ignore */
    }
    router.push("/collection");
  }, [pathname, query, router, setSearch]);

  const toggleFilters = useCallback(() => {
    if (filtersOpen) {
      setFiltersOpen(false);
      return;
    }
    openFiltersAndScrollToCollection();
  }, [filtersOpen, setFiltersOpen, openFiltersAndScrollToCollection]);

  const navLinks = [
    { href: "/shop", label: "Каталог" },
    { href: "/collection", label: "Коллекции" },
    ...(customOrderHref ? [{ href: customOrderHref, label: "На заказ" }] : []),
    { href: "/#promo", label: "Акции" },
    { href: "/reviews", label: "Отзывы" },
    { href: "/contacts", label: "Контакты" },
  ];

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : !href.startsWith("/#") && pathname.startsWith(href);

  const menuLinks = [
    { href: "/", label: "Главная" },
    { href: "/shop", label: "Каталог" },
    { href: "/collection", label: "Все коллекции" },
    ...(customOrderHref ? [{ href: customOrderHref, label: "Своя карточка" }] : []),
    { href: "/#promo", label: "Акции" },
    { href: "/favorites", label: "Избранное" },
    { href: "/cart", label: "Корзина" },
    { href: "/reviews", label: "Отзывы" },
    { href: "/account", label: loggedIn ? "Личный кабинет · вы вошли" : "Личный кабинет" },
    { href: "/contacts", label: "Контакты" },
  ];

  return (
    <>
      <header className={mobileSearch ? "hs-nav is-search" : "hs-nav"}>
        {socials.length > 0 ? (
          <div className="hs-nav__top">
            <div className="hs-wrap hs-nav__topbar">
              <span className="hs-nav__tag">Коллекционные 3D и варио-карточки</span>
              <div className="hs-nav__socials">
                {socials.map((s) => (
                  <a
                    key={s.id}
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`hs-nav__social hs-social--${s.id}`}
                    aria-label={s.label}
                  >
                    <SocialIcon id={s.id} className="hs-icon" />
                  </a>
                ))}
              </div>
            </div>
          </div>
        ) : null}
        <div className="hs-wrap hs-nav__bar">
          <Link href="/" className="hs-brand" aria-label="IlluCards — коллекционные карточки, на главную">
            <span className="hs-logo">
              <span className="hs-logo__text">
                Illu<span className="hs-logo__accent">Cards</span>
              </span>
            </span>
          </Link>

          <nav className="hs-nav__links" aria-label="Разделы">
            {navLinks.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="hs-nav__link"
                aria-current={isActive(l.href) ? "page" : undefined}
              >
                {l.label}
              </Link>
            ))}
          </nav>

          <div className="hs-search" ref={searchRef}>
            <SearchIcon className="hs-search__icon" />
            <input
              type="search"
              className="hs-search__input"
              placeholder="Поиск по карточкам…"
              aria-label="Поиск по каталогу"
              autoComplete="off"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSearchOpen(true);
              }}
              onFocus={() => setSearchOpen(true)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  submitSearch();
                }
              }}
            />
            {searchOpen && normalizeSearchText(query).length >= 2 ? (
              <div className="hs-search__panel" role="listbox">
                {results.length === 0 ? (
                  <p className="hs-search__empty">Ничего не нашлось</p>
                ) : (
                  results.map((item) => (
                    <Link
                      key={item.id}
                      href={`/card/${item.id}`}
                      className="hs-search__item"
                      onClick={() => setSearchOpen(false)}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.image}
                        alt=""
                        className={item.adult ? "hs-search__thumb is-adult" : "hs-search__thumb"}
                        loading="lazy"
                      />
                      <span className="hs-search__meta">
                        <span className="hs-search__title">{item.title}</span>
                        <span className="hs-search__sub">{item.category}</span>
                      </span>
                      <span className="hs-search__price">
                        {formatCardPrice(item.byn, currency, item.rub)}
                      </span>
                    </Link>
                  ))
                )}
                {pathname.startsWith("/collection/") ? (
                  <button type="button" className="hs-search__all" onClick={submitSearch}>
                    Показать в коллекции
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

          {catalogPath && !catalogIndex ? (
            <button
              type="button"
              className={filtersOpen ? "hs-icon-btn hs-icon-btn--filter is-on" : "hs-icon-btn hs-icon-btn--filter"}
              aria-label={filtersOpen ? "Закрыть фильтры" : "Фильтры каталога"}
              aria-pressed={filtersOpen}
              onClick={toggleFilters}
            >
              <FilterIcon className="hs-icon" />
            </button>
          ) : null}

          <button
            type="button"
            className={mobileSearch ? "hs-icon-btn hs-icon-btn--search is-on" : "hs-icon-btn hs-icon-btn--search"}
            aria-label={mobileSearch ? "Закрыть поиск" : "Поиск"}
            aria-pressed={mobileSearch}
            onClick={() => setMobileSearch((v) => !v)}
          >
            {mobileSearch ? <CloseIcon className="hs-icon" /> : <SearchIcon className="hs-icon" />}
          </button>

          <div className="hs-currency hs-nav__currency" role="group" aria-label="Валюта">
            <button type="button" aria-pressed={currency === "BYN"} onClick={() => setCurrency("BYN")}>
              BYN
            </button>
            <span aria-hidden="true">|</span>
            <button type="button" aria-pressed={currency === "RUB"} onClick={() => setCurrency("RUB")}>
              RUB
            </button>
          </div>

          <Link href="/favorites" className="hs-icon-btn hs-icon-btn--fav" aria-label="Избранное">
            <HeartIcon className="hs-icon" />
            {favCount > 0 ? <span className="hs-badge">{favCount > 99 ? "99+" : favCount}</span> : null}
          </Link>
          <button
            type="button"
            className="hs-icon-btn hs-icon-btn--cart"
            aria-label="Корзина"
            aria-expanded={cartOpen}
            aria-controls="cart-drawer-panel"
            data-cart-fly-fab
            onClick={openCart}
          >
            <CartIcon className="hs-icon" />
            {cartCount > 0 ? <span className="hs-badge">{cartCount > 99 ? "99+" : cartCount}</span> : null}
          </button>
          <Link
            href="/account"
            className={loggedIn ? "hs-login is-in" : "hs-login"}
            aria-label={loggedIn ? "Личный кабинет — вы вошли" : "Войти в личный кабинет"}
          >
            <UserIcon className="hs-icon" />
            <span className="hs-login__label">{loggedIn ? "Кабинет" : "Войти"}</span>
            {loggedIn ? <span className="hs-dot" aria-hidden="true" /> : null}
          </Link>
          <button
            type="button"
            className="hs-icon-btn hs-icon-btn--menu"
            aria-label="Меню"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
          >
            <BurgerIcon className="hs-icon" />
          </button>
        </div>
      </header>

      <nav className="hs-tabbar" aria-label="Быстрая навигация">
        <Link href="/" className="hs-tabbar__item" aria-current={pathname === "/" ? "page" : undefined}>
          <HomeIcon className="hs-tabbar__icon" />
          Главная
        </Link>
        <Link
          href="/shop"
          className="hs-tabbar__item"
          aria-current={pathname === "/shop" || pathname.startsWith("/collection") ? "page" : undefined}
        >
          <MenuIcon className="hs-tabbar__icon" />
          Каталог
        </Link>
        <Link
          href="/favorites"
          className="hs-tabbar__item"
          aria-current={pathname === "/favorites" ? "page" : undefined}
        >
          <span className="hs-tabbar__icon-wrap">
            <HeartIcon className="hs-tabbar__icon" />
            {favCount > 0 ? <span className="hs-badge">{favCount > 99 ? "99+" : favCount}</span> : null}
          </span>
          Избранное
        </Link>
        <button
          type="button"
          className="hs-tabbar__item"
          aria-current={pathname === "/cart" ? "page" : undefined}
          aria-controls="cart-drawer-panel"
          onClick={openCart}
        >
          <span className="hs-tabbar__icon-wrap">
            <CartIcon className="hs-tabbar__icon" />
            {cartCount > 0 ? <span className="hs-badge">{cartCount > 99 ? "99+" : cartCount}</span> : null}
          </span>
          Корзина
        </button>
        <Link
          href="/account"
          className="hs-tabbar__item"
          aria-current={pathname.startsWith("/account") ? "page" : undefined}
        >
          <UserIcon className="hs-tabbar__icon" />
          Профиль
        </Link>
      </nav>

      <div
        className={menuOpen ? "hs-menu is-open" : "hs-menu"}
        aria-hidden={!menuOpen}
        onClick={() => setMenuOpen(false)}
      >
        <nav className="hs-menu__panel" aria-label="Меню" onClick={(e) => e.stopPropagation()}>
          <div className="hs-menu__head">
            <span className="hs-menu__title">Меню</span>
            <button
              type="button"
              className="hs-icon-btn"
              aria-label="Закрыть меню"
              onClick={() => setMenuOpen(false)}
            >
              <CloseIcon className="hs-icon" />
            </button>
          </div>
          {menuLinks.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="hs-menu__link"
              aria-current={pathname === l.href ? "page" : undefined}
              tabIndex={menuOpen ? 0 : -1}
              onClick={() => setMenuOpen(false)}
            >
              {l.label}
            </Link>
          ))}
          <div className="hs-menu__currency hs-currency" role="group" aria-label="Валюта">
            <button type="button" aria-pressed={currency === "BYN"} onClick={() => setCurrency("BYN")}>
              BYN
            </button>
            <span aria-hidden="true">|</span>
            <button type="button" aria-pressed={currency === "RUB"} onClick={() => setCurrency("RUB")}>
              RUB
            </button>
          </div>
          {socials.length > 0 ? (
            <div className="hs-menu__socials">
              {socials.map((s) => (
                <a
                  key={s.id}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`hs-icon-btn hs-social hs-social--${s.id}`}
                  aria-label={s.label}
                  tabIndex={menuOpen ? 0 : -1}
                >
                  <SocialIcon id={s.id} className="hs-icon" />
                </a>
              ))}
            </div>
          ) : null}
        </nav>
      </div>
    </>
  );
}
