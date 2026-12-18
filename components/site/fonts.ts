import { Dela_Gothic_One, Montserrat_Alternates, Onest, Oswald, Unbounded } from "next/font/google";

/** Логотип IlluCards. */
export const homeLogoFont = Dela_Gothic_One({
  subsets: ["latin", "cyrillic"],
  weight: "400",
  variable: "--hs-font-logo",
  display: "swap",
});

/** Подпись «Коллекционные карточки» рядом с логотипом. */
export const homeTaglineFont = Montserrat_Alternates({
  subsets: ["latin", "cyrillic"],
  weight: ["500", "600"],
  variable: "--hs-font-tagline",
  display: "swap",
});

/** Заголовки и логотип: широкий «игровой» гротеск с кириллицей. */
export const homeDisplayFont = Unbounded({
  subsets: ["latin", "cyrillic"],
  weight: ["500", "600", "700", "800"],
  variable: "--hs-font-display",
  display: "swap",
});

/** Основной текст и UI. */
export const homeBodyFont = Onest({
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500", "600", "700"],
  variable: "--hs-font-body",
  display: "swap",
});

/** Узкие надписи-«брови». */
export const homeEyebrowFont = Oswald({
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500", "600"],
  variable: "--hs-font-eyebrow",
  display: "swap",
});
