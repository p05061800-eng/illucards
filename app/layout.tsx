import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Geist_Mono, Inter } from "next/font/google";
import { RefreshToHome } from "@/components/RefreshToHome";
import { SiteChrome } from "@/components/SiteChrome";
import { YandexMetrika } from "@/components/YandexMetrika";
import { ClientStorageBuildMigration } from "@/app/components/ClientStorageBuildMigration";
import { CatalogNavSync } from "@/app/components/CatalogNavSync";
import { ScrollPositionRestore } from "@/app/components/ScrollPositionRestore";
import { Providers } from "./providers";
import { loadSiteChrome } from "./lib/loadSiteChrome";
import {
  homeBodyFont,
  homeDisplayFont,
  homeEyebrowFont,
  homeLogoFont,
  homeTaglineFont,
} from "@/components/site/fonts";
import "./globals.css";

/** Без этого на телефоне страница может вести себя как «десктоп по ширине» — мелкий текст и сдвиги. */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
};

const inter = Inter({
  subsets: ["latin", "cyrillic"],
  variable: "--font-inter",
  display: "swap",
  adjustFontFallback: true,
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.illucards.by"),
  title: "IlluCards — премиальные коллекционные карточки",
  description:
    "Премиальные 3D и Vario коллекционные карточки с голографическими эффектами.",
  alternates: {
    canonical: "https://www.illucards.by/",
  },
  openGraph: {
    type: "website",
    locale: "ru_BY",
    url: "https://www.illucards.by/",
    siteName: "IlluCards",
    title: "IlluCards — премиальные коллекционные карточки",
    description:
      "Премиальные 3D и Vario коллекционные карточки с голографическими эффектами.",
    images: [{ url: "/icon.png", width: 512, height: 512, alt: "IlluCards" }],
  },
  twitter: {
    card: "summary",
    title: "IlluCards — премиальные коллекционные карточки",
    description:
      "Премиальные 3D и Vario коллекционные карточки с голографическими эффектами.",
    images: ["/icon.png"],
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.png", type: "image/png", sizes: "512x512" },
    ],
    shortcut: "/favicon.ico",
    apple: [
      { url: "/apple-icon.png", type: "image/png", sizes: "180x180" },
    ],
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const telegramOrderBot =
    process.env.NEXT_PUBLIC_TELEGRAM_ORDER_BOT_USERNAME ||
    process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME ||
    "";

  const appBuildId =
    process.env.NEXT_PUBLIC_APP_BUILD_ID?.trim() ||
    process.env.VERCEL_GIT_COMMIT_SHA?.trim() ||
    "dev";

  const chrome = await loadSiteChrome();

  return (
    <html
      lang="ru"
      className={`${inter.variable} ${geistMono.variable} ${homeDisplayFont.variable} ${homeBodyFont.variable} ${homeEyebrowFont.variable} ${homeLogoFont.variable} ${homeTaglineFont.variable} antialiased`}
      data-telegram-order-bot={telegramOrderBot}
    >
      <body className="flex flex-col overflow-x-clip bg-[var(--background)] text-[var(--foreground)] antialiased [color-scheme:dark]">
        {/* Обычный script: телефон уже видит бустеры, пока Next ещё не запустил свой код. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){if(window.__illucardsBoosterBoot)return;window.__illucardsBoosterBoot=1;var waiting=null;document.addEventListener("click",function(e){if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;var a=e.target&&e.target.closest?e.target.closest("a.hs-booster"):null;if(!a||a.getAttribute("data-dive-ready")==="1")return;var href=a.getAttribute("href");if(!href)return;e.preventDefault();if(waiting===a)return;waiting=a;var n=0;var t=setInterval(function(){n+=1;if(a.getAttribute("data-dive-ready")==="1"){clearInterval(t);waiting=null;a.click();}else if(n>75){clearInterval(t);waiting=null;location.href=href;}},40);},true);})();`,
          }}
        />
        <ClientStorageBuildMigration buildId={appBuildId} />
        <Providers>
          <RefreshToHome />
          <Suspense fallback={null}>
            <ScrollPositionRestore />
            <CatalogNavSync />
          </Suspense>
          <SiteChrome chrome={chrome}>{children}</SiteChrome>
        </Providers>
        <Suspense fallback={null}>
          <YandexMetrika />
        </Suspense>
      </body>
    </html>
  );
}
