"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useCatalogFilter } from "@/app/context/CatalogFilterContext";
import {
  bilingualIncludes,
  bilingualTitleEquals,
} from "@/app/lib/bilingualSearch";
import type { SiteSearchItem } from "@/app/lib/loadSiteChrome";
import {
  rememberCatalogReturnCardId,
  saveCurrentScrollPosition,
} from "@/app/lib/catalogScrollRestore";

const PENDING_SEARCH_KEY = "illucards_pending_catalog_search_submit";

function headerSearchQuery(): string {
  const inputs = document.querySelectorAll<HTMLInputElement>(
    'input[aria-label="Поиск по каталогу"]',
  );
  for (const input of inputs) {
    const value = input.value.trim();
    if (value) return value;
  }
  return "";
}

/** Enter в шапке на списке коллекций: одна карточка — сразу на её страницу. */
export function CatalogIndexSearch({ items }: { items: SiteSearchItem[] }) {
  const router = useRouter();
  const { search, setSearch } = useCatalogFilter();

  useEffect(() => {
    const onSubmit = () => {
      const q = headerSearchQuery() || search.trim();
      if (q.length < 2) return;
      const exact = items.find((item) => bilingualTitleEquals(item.title, q));
      const matches = exact
        ? [exact]
        : items.filter((item) => bilingualIncludes(item.title, q));
      if (matches.length !== 1) return;
      setSearch("");
      rememberCatalogReturnCardId(matches[0].id);
      saveCurrentScrollPosition();
      router.push(`/card/${matches[0].id}`);
    };
    window.addEventListener("illucards:catalog-search-submit", onSubmit);
    return () => window.removeEventListener("illucards:catalog-search-submit", onSubmit);
  }, [items, router, search, setSearch]);

  useEffect(() => {
    let pending = false;
    try {
      pending = sessionStorage.getItem(PENDING_SEARCH_KEY) === "1";
      if (pending) sessionStorage.removeItem(PENDING_SEARCH_KEY);
    } catch {
      pending = false;
    }
    if (!pending) return;
    const id = window.setTimeout(() => {
      window.dispatchEvent(new Event("illucards:catalog-search-submit"));
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  return null;
}
