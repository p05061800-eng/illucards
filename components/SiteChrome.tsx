"use client";

import type { ReactNode } from "react";
import type { SiteChromeData } from "@/app/lib/loadSiteChrome";
import { SiteFooter } from "@/components/SiteFooter";
import { ScrollToTopButton } from "@/components/ScrollToTopButton";
import { SiteNav } from "@/components/site/SiteNav";
import { CardBacksProvider } from "@/components/flip/CardBacksContext";
import "@/components/site/site.css";

/** Шапка и подвал на всех страницах, включая главную. */
export function SiteChrome({ children, chrome }: { children: ReactNode; chrome: SiteChromeData }) {
  return (
    <>
      <SiteNav
        socials={chrome.socials}
        search={chrome.search}
        customOrderHref={chrome.customOrderHref}
      />
      <div className="wrapper main relative z-0 flex w-full min-w-0 flex-1 flex-col overflow-x-hidden">
        <CardBacksProvider backs={chrome.cardBacks}>{children}</CardBacksProvider>
      </div>
      <SiteFooter socials={chrome.socials} customOrderHref={chrome.customOrderHref} />
      <ScrollToTopButton />
    </>
  );
}
