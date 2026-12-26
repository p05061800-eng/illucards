import type { NextConfig } from "next";

/** Попадает в клиентский бандл и в RSC layout — при каждом новом деплое (новый commit) сброс волатильного LS. */
const nextPublicAppBuildId =
  process.env.NEXT_PUBLIC_APP_BUILD_ID?.trim() ||
  process.env.VERCEL_GIT_COMMIT_SHA?.trim() ||
  process.env.npm_package_version?.trim() ||
  "dev";

/**
 * Статические заголовки на все пути.
 * `proxy.ts` матчит только `/`, `/api` и `/admin`, поэтому заголовки там
 * не покрыли бы каталог, карточки и статику. Nonce не используем:
 * Next.js и сниппет Яндекс.Метрики вставляют inline-скрипты без nonce,
 * поэтому в script-src остаётся 'unsafe-inline' (не пользовательский HTML).
 * HSTS только в production, чтобы не запинить http://localhost.
 */
const securityHeaders: { key: string; value: string }[] = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  /**
   * same-origin изолирует window.opener. Ссылки на Telegram открываются с noopener.
   * Webvisor Метрики может перестать писать сессии — если сломается, ослабить до
   * same-origin-allow-popups.
   */
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  /**
   * Чужие сайты не смогут встроить наши ответы. Картинки и шрифты с нашего
   * origin и с Vercel Blob по-прежнему грузятся страницей (CORP проверяется
   * у ресурса-источника, не у HTML, который их запрашивает).
   */
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "frame-ancestors 'self'",
      "form-action 'self'",
      // unsafe-inline: рантайм Next.js и фиксированный сниппет Метрики (YandexMetrika.tsx).
      // unsafe-eval только в dev: webpack там собирает скрипты через eval, без этого гидрация не стартует.
      `script-src 'self' 'unsafe-inline' ${process.env.NODE_ENV === "production" ? "" : "'unsafe-eval' "}https://mc.yandex.ru https://mc.yandex.com https://yastatic.net`,
      // unsafe-inline: атрибуты style={{}} и CSS-переменные, не пользовательский HTML.
      "style-src 'self' 'unsafe-inline'",
      "font-src 'self' data:",
      "img-src 'self' blob: data: https://mc.yandex.ru https://mc.yandex.com https://*.public.blob.vercel-storage.com",
      "media-src 'self' blob: https://*.public.blob.vercel-storage.com",
      "connect-src 'self' https://mc.yandex.ru https://mc.yandex.com https://mc.webvisor.com https://mc.webvisor.org wss://mc.yandex.ru wss://mc.yandex.com https://vercel.com https://*.blob.vercel-storage.com https://*.public.blob.vercel-storage.com",
      "frame-src 'self' https://mc.yandex.ru https://mc.yandex.com https://mc.webvisor.com",
      "child-src blob: https://mc.yandex.ru https://mc.yandex.com",
      "worker-src 'self' blob:",
      ...(process.env.NODE_ENV === "production"
        ? ["upgrade-insecure-requests"]
        : []),
    ].join("; "),
  },
];

if (process.env.NODE_ENV === "production") {
  securityHeaders.unshift({
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  });
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  allowedDevOrigins: ["127.0.0.1"],
  env: {
    NEXT_PUBLIC_APP_BUILD_ID: nextPublicAppBuildId,
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.public.blob.vercel-storage.com",
      },
    ],
  },
  turbopack: {},
  /**
   * Картинки из `public/uploads` отдаёт CDN, не serverless.
   * Иначе `/api/cards` превышает лимит Vercel (250 MB uncompressed).
   */
  outputFileTracingExcludes: {
    "*": ["./public/uploads/**", "./public/uploads/**/*"],
  },
  /** Меньше модулей в бандле при импорте из barrel-пакетов (легче dev/build). */
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },
  /**
   * Меньше файлов под watch → ниже риск EMFILE на macOS.
   * Без этого Watchpack иногда «роняет» dev и даёт 404 на `/` и `/api/*`.
   */
  webpack: (config, { dev }) => {
    if (dev) {
      const pollMsRaw = process.env.NEXT_DEV_WATCH_POLL_MS?.trim();
      const woBase =
        config.watchOptions &&
        typeof config.watchOptions === "object" &&
        !Array.isArray(config.watchOptions)
          ? (config.watchOptions as Record<string, unknown>)
          : {};
      const extraIgnored = [
        "**/public/uploads/**",
        "**/.next/**",
        "**/.next/cache/**",
        "**/.git/**",
        "**/coverage/**",
        "**/.turbo/**",
        "**/.vercel/**",
        "**/.cache/**",
        "**/*.log",
        "**/dist/**",
        "**/build/**",
        "**/out/**",
      ];
      const prev = woBase.ignored;
      /** Next может задавать `ignored` как RegExp — в общий массив их смешивать нельзя (падает схема Webpack). */
      const stringPrev: string[] = Array.isArray(prev)
        ? prev.filter(
            (x): x is string => typeof x === "string" && x.trim().length > 0,
          )
        : typeof prev === "string" && prev.trim().length > 0
          ? [prev.trim()]
          : [];
      const ignored = [...stringPrev, ...extraIgnored];
      const poll =
        pollMsRaw && /^\d+$/.test(pollMsRaw) ? Number(pollMsRaw) : undefined;
      config.watchOptions = {
        ...woBase,
        ...(poll != null ? { poll } : {}),
        ignored: [...new Set(ignored)],
      };
    }
    return config;
  },
  async headers() {
    const privateCache = [
      { key: "Cache-Control", value: "private, no-store" },
    ];
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      { source: "/account", headers: privateCache },
      { source: "/account/:path*", headers: privateCache },
      { source: "/cart", headers: privateCache },
      { source: "/checkout", headers: privateCache },
      { source: "/favorites", headers: privateCache },
      { source: "/admin", headers: privateCache },
      { source: "/admin/:path*", headers: privateCache },
    ];
  },
  async redirects() {
    return [
      {
        source: "/category/:path*",
        destination: "/",
        permanent: false,
      },
      {
        source: "/:path*",
        has: [{ type: "host", value: "illucards.by" }],
        destination: "https://www.illucards.by/:path*",
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return {
      fallback: [
        {
          source: "/uploads/:path*",
          destination: "/api/media/:path*",
        },
      ],
    };
  },
};

export default nextConfig;
